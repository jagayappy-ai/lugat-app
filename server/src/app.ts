import { randomBytes } from 'node:crypto'
import express, { type NextFunction, type Request, type Response } from 'express'
import { q, tx } from './db.js'
import { HttpError, hashPassword, makeToken, publicUser, rateLimit, requireAdmin, requireUser, verifyPassword } from './auth.js'
import { bumpWord, checkPractice } from './logic.js'
import * as battle from './battle.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const str = (v: unknown, name: string, max = 300) => {
  if (typeof v !== 'string' || !v.trim() || v.length > max) throw new HttpError(400, `${name} noto'g'ri`)
  return v.trim()
}
const id = (v: unknown) => { if (typeof v !== 'string' || !UUID.test(v)) throw new HttpError(404, 'Topilmadi'); return v }
type H = (req: Request, res: Response) => Promise<unknown>
const h = (fn: H) => (req: Request, res: Response, next: NextFunction) => fn(req, res).then((r) => res.json(r ?? { ok: true }), next)

export function createApp() {
  const app = express()
  app.set('trust proxy', 1)
  app.use(express.json({ limit: '300kb' }))

  const origins = (process.env.CORS_ORIGIN ?? '*').split(',').map((s) => s.trim())
  app.use((req, res, next) => {
    const o = req.headers.origin
    if (o && (origins.includes('*') || origins.includes(o))) {
      res.setHeader('Access-Control-Allow-Origin', o)
      res.setHeader('Vary', 'Origin')
      res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type')
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PATCH, DELETE')
    }
    if (req.method === 'OPTIONS') return res.sendStatus(204)
    next()
  })

  app.get('/api/health', (_req, res) => res.json({ ok: true }))

  /* ---------- auth ---------- */
  const auth = rateLimit(20, 10 * 60_000)
  app.post('/api/auth/register', auth, h(async (req) => {
    const username = String(req.body?.username ?? '').trim().toLowerCase()
    const password = String(req.body?.password ?? '')
    if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new HttpError(400, 'Login 3–20 belgi: lotin harflari, raqam, _ yoki .')
    if (password.length < 6 || password.length > 200) throw new HttpError(400, "Parol kamida 6 belgi bo'lsin")
    const [u] = await q('insert into users (username, pass_hash) values ($1, $2) on conflict (username) do nothing returning *', [username, await hashPassword(password)])
    if (!u) throw new HttpError(409, 'Bu login band')
    // the owner's login (ADMIN_USERNAMES) becomes admin on first sign-up, only while no admin exists
    const owners = (process.env.ADMIN_USERNAMES ?? 'yursunboyev').split(',').map((s) => s.trim().toLowerCase())
    if (owners.includes(username)) {
      const [a] = await q("update users set role = 'admin' where id = $1 and not exists (select 1 from users where role = 'admin') returning *", [u.id])
      if (a) return { token: makeToken(a.id), user: publicUser(a) }
    }
    return { token: makeToken(u.id), user: publicUser(u) }
  }))
  app.post('/api/auth/login', auth, h(async (req) => {
    const [u] = await q('select * from users where username = $1', [String(req.body?.username ?? '').trim().toLowerCase()])
    if (!u || !(await verifyPassword(String(req.body?.password ?? ''), u.pass_hash))) throw new HttpError(401, "Login yoki parol noto'g'ri")
    if (u.blocked) throw new HttpError(403, 'Akkauntingiz bloklangan')
    return { token: makeToken(u.id), user: publicUser(u) }
  }))

  const api = express.Router()
  api.use(requireUser)
  app.use('/api', api)

  /* ---------- me ---------- */
  api.get('/me', h(async (req) => {
    const uid = req.user.id
    const [decks, words, activity, battles] = await Promise.all([
      q('select * from decks where owner_id = $1 order by created_at desc', [uid]),
      q('select * from words where owner_id = $1 order by created_at desc', [uid]),
      q("select to_char(day, 'YYYY-MM-DD') as day, answers, correct from activity where user_id = $1 and day > current_date - 60", [uid]),
      q("select winner from battles where status = 'done' and (host = $1 or guest = $1)", [uid]),
    ])
    return { user: publicUser(req.user), decks, words, activity, battles: battles.map((b) => ({ won: b.winner == null ? null : b.winner === uid })) }
  }))
  api.patch('/me', h(async (req) => {
    const g = Number(req.body?.daily_goal)
    if (!Number.isInteger(g) || g < 1 || g > 500) throw new HttpError(400, "Maqsad noto'g'ri")
    await q('update users set daily_goal = $2 where id = $1', [req.user.id, g])
  }))

  /* ---------- decks & words (always scoped to owner) ---------- */
  const deckBody = (b: Record<string, unknown>) => [str(b?.name, 'Nom', 80), str(b?.src, 'Til', 8), str(b?.tgt, 'Til', 8)]
  api.post('/decks', h(async (req) => (await q('insert into decks (owner_id, name, src, tgt) values ($1, $2, $3, $4) returning *', [req.user.id, ...deckBody(req.body)]))[0]))
  api.patch('/decks/:id', h(async (req) => {
    const [d] = await q('update decks set name = $3, src = $4, tgt = $5 where id = $1 and owner_id = $2 returning *', [id(req.params.id), req.user.id, ...deckBody(req.body)])
    if (!d) throw new HttpError(404, 'Topilmadi')
    return d
  }))
  api.delete('/decks/:id', h(async (req) => { await q('delete from decks where id = $1 and owner_id = $2', [id(req.params.id), req.user.id]) }))

  api.post('/decks/:id/words', h(async (req) => {
    const items = req.body?.items
    if (!Array.isArray(items) || !items.length || items.length > 1000) throw new HttpError(400, "So'zlar ro'yxati noto'g'ri")
    const clean = items.map((i) => ({ term: str(i?.term, "So'z", 200), meaning: str(i?.meaning, 'Tarjima', 300) }))
    return tx(async (t) => {
      const [d] = await t('select id from decks where id = $1 and owner_id = $2', [id(req.params.id), req.user.id])
      if (!d) throw new HttpError(404, "Lug'at topilmadi")
      const out = []
      for (const i of clean) {
        const [w] = await t('insert into words (deck_id, owner_id, term, meaning) values ($1, $2, $3, $4) on conflict do nothing returning *', [d.id, req.user.id, i.term, i.meaning])
        if (w) out.push(w)
      }
      if (!out.length) throw new HttpError(409, "Bu so'z lug'atda allaqachon bor")
      return out
    })
  }))
  api.patch('/words/:id', h(async (req) => {
    try {
      const [w] = await q('update words set term = $3, meaning = $4 where id = $1 and owner_id = $2 returning *', [id(req.params.id), req.user.id, str(req.body?.term, "So'z", 200), str(req.body?.meaning, 'Tarjima')])
      if (!w) throw new HttpError(404, 'Topilmadi')
      return w
    } catch (e) {
      if ((e as { code?: string }).code === '23505') throw new HttpError(409, "Bu so'z lug'atda allaqachon bor")
      throw e
    }
  }))
  api.delete('/words/:id', h(async (req) => { await q('delete from words where id = $1 and owner_id = $2', [id(req.params.id), req.user.id]) }))

  /* ---------- sharing: a friend copies your deck by code ---------- */
  api.post('/decks/:id/share', h(async (req) => {
    const deckId = id(req.params.id)
    for (let i = 0; i < 5; i++) {
      const code = randomBytes(4).toString('hex').toUpperCase()
      try {
        const [d] = await q('update decks set share_code = coalesce(share_code, $3) where id = $1 and owner_id = $2 returning share_code', [deckId, req.user.id, code])
        if (!d) throw new HttpError(404, 'Topilmadi')
        return { code: d.share_code }
      } catch (e) { if ((e as { code?: string }).code !== '23505') throw e }
    }
    throw new HttpError(500, 'Kod yaratilmadi')
  }))
  const shared = async (code: unknown) => {
    const [d] = await q(`select d.*, u.username, (select count(*)::int from words w where w.deck_id = d.id) words
      from decks d join users u on u.id = d.owner_id where d.share_code = $1 and not u.blocked`, [String(code ?? '').trim().toUpperCase()])
    if (!d) throw new HttpError(404, "Bunday kodli lug'at topilmadi")
    return d
  }
  api.get('/shared/:code', h(async (req) => {
    const d = await shared(req.params.code)
    const sample = await q('select term, meaning from words where deck_id = $1 order by created_at limit 5', [d.id])
    return { name: d.name, src: d.src, tgt: d.tgt, owner: d.username, words: d.words, sample }
  }))
  api.post('/shared/:code/import', h(async (req) => {
    const d = await shared(req.params.code)
    return tx(async (t) => {
      const [nd] = await t('insert into decks (owner_id, name, src, tgt) values ($1, $2, $3, $4) returning *', [req.user.id, d.name.slice(0, 80), d.src, d.tgt])
      const words = await t(`insert into words (deck_id, owner_id, term, meaning)
        select $1, $2, term, meaning from words where deck_id = $3 on conflict do nothing returning *`, [nd.id, req.user.id, d.id])
      return { deck: nd, words }
    })
  }))

  /* ---------- practice: the server decides ---------- */
  api.post('/practice', h(async (req) => {
    const mode = String(req.body?.mode)
    if (!['cards', 'choice', 'match', 'write', 'listen', 'speed', 'scramble', 'truefalse', 'hangman', 'memory'].includes(mode)) throw new HttpError(400, "Rejim noto'g'ri")
    return tx(async (t) => {
      const [w] = await t('select * from words where id = $1 and owner_id = $2', [id(req.body?.wordId), req.user.id])
      if (!w) throw new HttpError(404, 'Topilmadi')
      const r = checkPractice(mode, w as { term: string; meaning: string }, req.body?.answer, req.body?.known)
      await bumpWord(t, req.user.id, w.id, r.ok)
      return r
    })
  }))

  api.get('/leaderboard', h(async () => q(`
    select u.id, u.username, u.rating,
      (select count(*)::int from battles b where b.status = 'done' and b.winner = u.id) wins,
      (select count(*)::int from battles b where b.status = 'done' and u.id in (b.host, b.guest)) games
    from users u where not u.blocked order by u.rating desc, u.created_at limit 100`)))

  /* ---------- battle ---------- */
  api.post('/battles', h(async (req) => { await battle.cleanup(); return battle.createBattle(req.user, id(req.body?.deckId)) }))
  api.post('/battles/:id/import', h(async (req) => battle.importMistakes(req.user.id, String(req.params.id), id(req.body?.deckId))))
  api.post('/battles/join', h(async (req) => battle.joinBattle(req.user, String(req.body?.code ?? ''), id(req.body?.deckId))))
  api.get('/battles/:id', h(async (req) => battle.getState(req.user.id, String(req.params.id))))
  api.post('/battles/:id/answer', h(async (req) => battle.answerBattle(req.user.id, String(req.params.id), Number(req.body?.idx), typeof req.body?.choice === 'string' ? req.body.choice : null)))
  api.post('/battles/:id/rematch', h(async (req) => battle.rematch(req.user, String(req.params.id))))
  api.delete('/battles/:id', h(async (req) => battle.cancelBattle(req.user.id, String(req.params.id))))

  /* ---------- admin ---------- */
  const admin = express.Router()
  admin.use(requireAdmin)
  api.use('/admin', admin)
  admin.get('/stats', h(async () => {
    const [[totals], days] = await Promise.all([
      q(`select (select count(*)::int from users) users, (select count(*)::int from words) words,
        (select count(*)::int from decks) decks, (select count(*)::int from battles where status = 'done') battles,
        (select count(*)::int from users where blocked) blocked,
        (select count(*)::int from users where created_at > now() - interval '7 days') new_users,
        (select count(distinct user_id)::int from activity where day = current_date) active_today,
        (select coalesce(sum(answers), 0)::int from activity) answers,
        (select coalesce(round(100.0 * sum(correct) / nullif(sum(answers), 0)), 0)::int from activity) accuracy`),
      q(`select to_char(d, 'YYYY-MM-DD') as day, coalesce(sum(a.answers), 0)::int answers, count(distinct a.user_id)::int users
         from generate_series(current_date - 13, current_date, interval '1 day') d
         left join activity a on a.day = d::date group by d order by d`),
    ])
    return { ...totals, days }
  }))
  admin.get('/users', h(async () => q(`select u.id, u.username, u.role, u.blocked, u.rating, u.daily_goal, u.created_at,
    (select count(*)::int from decks d where d.owner_id = u.id) decks,
    (select count(*)::int from words w where w.owner_id = u.id) words,
    (select coalesce(sum(answers), 0)::int from activity a where a.user_id = u.id) answers,
    (select coalesce(round(100.0 * sum(correct) / nullif(sum(answers), 0)), 0)::int from activity a where a.user_id = u.id) accuracy,
    (select to_char(max(day), 'YYYY-MM-DD') from activity a where a.user_id = u.id) last_active,
    (select count(*)::int from battles b where b.status = 'done' and u.id in (b.host, b.guest)) battles
    from users u order by u.created_at desc`)))
  admin.post('/users/:id/role', h(async (req) => {
    const target = id(req.params.id)
    if (target === req.user.id) throw new HttpError(400, "O'z rolingizni o'zgartira olmaysiz")
    await q('update users set role = $2 where id = $1', [target, req.body?.role === 'admin' ? 'admin' : 'user'])
  }))
  admin.delete('/users/:id', h(async (req) => {
    const [u] = await q("delete from users where id = $1 and role <> 'admin' returning id", [id(req.params.id)])
    if (!u) throw new HttpError(400, "Adminni o'chirib bo'lmaydi")
  }))
  admin.get('/decks', h(async (req) => q(`select d.*, u.username, (select count(*)::int from words w where w.deck_id = d.id) words
    from decks d join users u on u.id = d.owner_id
    where $1 = '' or d.name ilike '%' || $1 || '%' or exists (select 1 from words w where w.deck_id = d.id and (w.term ilike '%' || $1 || '%' or w.meaning ilike '%' || $1 || '%'))
    order by d.created_at desc limit 200`, [String(req.query.q ?? '').trim().slice(0, 60)])))
  admin.get('/decks/:id/words', h(async (req) => q('select * from words where deck_id = $1 order by created_at', [id(req.params.id)])))
  admin.get('/battles', h(async () => q(`select b.id, b.status, b.host_score, b.guest_score, b.created_at, h.username host, g.username guest, w.username winner
    from battles b join users h on h.id = b.host left join users g on g.id = b.guest left join users w on w.id = b.winner
    order by b.created_at desc limit 100`)))
  admin.get('/users/:id/decks', h(async (req) => {
    const uid = id(req.params.id)
    const [decks, words] = await Promise.all([q('select * from decks where owner_id = $1 order by created_at desc', [uid]), q('select * from words where owner_id = $1 order by created_at', [uid])])
    return { decks, words }
  }))
  admin.post('/users/:id/block', h(async (req) => {
    const [u] = await q("update users set blocked = $2 where id = $1 and role <> 'admin' returning id", [id(req.params.id), req.body?.blocked === true])
    if (!u) throw new HttpError(400, "Adminni bloklab bo'lmaydi")
  }))
  admin.delete('/decks/:id', h(async (req) => { await q('delete from decks where id = $1', [id(req.params.id)]) }))
  admin.delete('/words/:id', h(async (req) => { await q('delete from words where id = $1', [id(req.params.id)]) }))

  app.use('/api', (_req, _res, next) => next(new HttpError(404, 'Topilmadi')))
  app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    if (!err.status) console.error(err)
    res.status(err.status ?? 500).json({ error: err.status ? err.message : 'Server xatosi' })
  })
  return app
}
