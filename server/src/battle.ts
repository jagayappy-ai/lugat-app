import { randomBytes } from 'node:crypto'
import { q, tx, type Query, type Row } from './db.js'
import { HttpError } from './auth.js'
import { bumpWord, norm } from './logic.js'

const T = Number(process.env.BATTLE_TIME_SCALE ?? 1) // tests speed the clock up
const ROUND_MS = 10_000 * T, COUNTDOWN_MS = 3000 * T, REVEAL_MS = 1500 * T, PER_DECK = 5

type Question = { wordId: string; owner: string; term: string; options: string[]; answer: string }

const shuffle = <T,>(a: T[]) => { const r = [...a]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]] } return r }
const ms = (d: Date | string | null) => (d ? new Date(d).getTime() : 0)

async function checkDeck(t: Query, uid: string, deckId: string) {
  const [d] = await t('select d.id, (select count(*)::int from words w where w.deck_id = d.id) n from decks d where d.id = $1 and d.owner_id = $2', [deckId, uid])
  if (!d || d.n < 4) throw new HttpError(400, "Battle uchun kamida 4 so'zli lug'at kerak")
  return d.n as number
}
async function pickQuestions(t: Query, deckId: string, n: number): Promise<Question[]> {
  const words = await t('select id, owner_id, term, meaning, box, wrong from words where deck_id = $1', [deckId])
  const chosen = words.map((w) => ({ w, k: (6 - w.box) ** 2 + w.wrong * 2 + Math.random() * 12 })).sort((a, b) => b.k - a.k).slice(0, n).map((x) => x.w)
  return chosen.map((w) => {
    const others = shuffle([...new Set(words.filter((x) => norm(x.meaning) !== norm(w.meaning)).map((x) => x.meaning as string))]).slice(0, 3)
    return { wordId: w.id, owner: w.owner_id, term: w.term, answer: w.meaning, options: shuffle([w.meaning, ...others]) }
  })
}

/** bring a playing battle up to date with the clock: expired rounds advance on the server */
async function sync(t: Query, b: Row) {
  while (b.status === 'playing' && Date.now() >= ms(b.round_start) + ROUND_MS) {
    await advance(t, b, ms(b.round_start) + ROUND_MS + REVEAL_MS)
  }
  return b
}
async function advance(t: Query, b: Row, nextStart: number) {
  if (b.idx + 1 < b.questions.length) {
    b.idx++
    b.round_start = new Date(nextStart)
    await t('update battles set idx = $2, round_start = $3 where id = $1', [b.id, b.idx, b.round_start])
    return
  }
  const [h, g] = [b.host_score, b.guest_score]
  b.winner = h > g ? b.host : g > h ? b.guest : null
  b.status = 'done'
  b.idx = b.questions.length
  await t("update battles set status = 'done', idx = $2, winner = $3 where id = $1", [b.id, b.idx, b.winner])
  if (b.winner) {
    await t('update users set rating = rating + 16 where id = $1', [b.winner])
    await t('update users set rating = greatest(0, rating - 12) where id = $1', [b.winner === b.host ? b.guest : b.host])
  }
}

async function load(t: Query, id: string, uid: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, "O'yin topilmadi")
  const [b] = await t('select * from battles where id = $1 for update', [id])
  if (!b || (b.host !== uid && b.guest !== uid)) throw new HttpError(404, "O'yin topilmadi")
  return b
}

/** what a player sees: the open question never carries its answer */
async function stateFor(t: Query, b: Row, uid: string) {
  const opp = uid === b.host ? b.guest : b.host
  const [names, answers] = await Promise.all([
    opp ? t('select username from users where id = $1', [opp]) : Promise.resolve([]),
    t('select idx, user_id, choice, ok from battle_answers where battle_id = $1', [b.id]),
  ])
  const qs: Question[] = b.questions
  const cur = qs[b.idx]
  const now = Date.now()
  const playing = b.status === 'playing'
  const mine = (i: number) => answers.find((a) => a.idx === i && a.user_id === uid)
  return {
    id: b.id, code: b.code, status: b.status, idx: b.idx, total: qs.length, rematch: b.rematch,
    my: uid === b.host ? b.host_score : b.guest_score, opp: uid === b.host ? b.guest_score : b.host_score,
    opponent: names[0]?.username ?? null,
    won: b.status !== 'done' || !b.winner ? null : b.winner === uid,
    remaining_ms: playing ? Math.max(0, ms(b.round_start) + ROUND_MS - now) : null,
    starts_in_ms: playing ? Math.max(0, ms(b.round_start) - now) : 0,
    term: playing ? cur?.term ?? null : null,
    options: playing ? cur?.options ?? null : null,
    mine: cur?.owner === uid,
    answered: playing && !!mine(b.idx),
    opp_answered: playing && answers.some((a) => a.idx === b.idx && a.user_id !== uid),
    review: b.status === 'done' ? qs.map((x, i) => {
      const a = mine(i)
      return { idx: i, term: x.term, answer: x.answer, choice: a?.choice ?? null, correct: !!a?.ok, theirs: x.owner !== uid }
    }) : [],
  }
}

export const getState = (uid: string, id: string) => tx(async (t) => stateFor(t, await sync(t, await load(t, id, uid)), uid))

async function create(t: Query, uid: string, deckId: string) {
  await checkDeck(t, uid, deckId)
  await t("delete from battles where host = $1 and status = 'waiting'", [uid])
  let code = ''
  for (let i = 0; i < 5 && !code; i++) {
    const c = randomBytes(3).toString('hex').toUpperCase()
    if (!(await t("select 1 from battles where code = $1 and status = 'waiting'", [c])).length) code = c
  }
  const [b] = await t('insert into battles (code, host, host_deck) values ($1, $2, $3) returning *', [code, uid, deckId])
  return b
}
export const createBattle = (user: Row, deckId: string) => tx(async (t) => stateFor(t, await create(t, user.id, deckId), user.id))

async function join(t: Query, uid: string, code: string, deckId: string) {
  const [b] = await t("select * from battles where code = $1 and status = 'waiting' for update", [String(code).trim().toUpperCase()])
  if (!b) throw new HttpError(404, "O'yin topilmadi yoki allaqachon boshlangan")
  if (b.host === uid) throw new HttpError(400, "O'z o'yiningizga qo'shila olmaysiz")
  const mineN = await checkDeck(t, uid, deckId)
  const [hc] = await t('select count(*)::int n from words where deck_id = $1', [b.host_deck])
  const n = Math.min(PER_DECK, hc?.n ?? 0, mineN) // equal share from each player's deck
  if (n < 1) throw new HttpError(400, "Raqib lug'ati o'chirilgan")
  const questions = shuffle([...(await pickQuestions(t, b.host_deck, n)), ...(await pickQuestions(t, deckId, n))])
  const [nb] = await t(`update battles set guest = $2, guest_deck = $3, questions = $4, status = 'playing', idx = 0, round_start = $5
                        where id = $1 returning *`, [b.id, uid, deckId, JSON.stringify(questions), new Date(Date.now() + COUNTDOWN_MS)])
  return nb
}
export const joinBattle = (user: Row, code: string, deckId: string) => tx(async (t) => stateFor(t, await join(t, user.id, code, deckId), user.id))

export const answerBattle = (uid: string, id: string, idx: number, choice: string | null) => tx(async (t) => {
  const b = await sync(t, await load(t, id, uid))
  if (b.status !== 'playing') return { ok: false, answer: null, late: true }
  const qn: Question = b.questions[idx]
  if (idx !== b.idx || (await t('select 1 from battle_answers where battle_id = $1 and idx = $2 and user_id = $3', [id, idx, uid])).length) {
    return { ok: false, answer: qn?.answer ?? null, late: true }
  }
  const left = ms(b.round_start) + ROUND_MS - Date.now()
  const ok = Date.now() >= ms(b.round_start) && choice != null && norm(choice) === norm(qn.answer)
  const pts = ok ? 100 + Math.max(0, Math.floor(left / 100)) : 0
  await t('insert into battle_answers (battle_id, idx, user_id, choice, ok, pts) values ($1, $2, $3, $4, $5, $6)', [id, idx, uid, choice, ok, pts])
  const col = uid === b.host ? 'host_score' : 'guest_score'
  b[col] += pts
  await t(`update battles set ${col} = $2 where id = $1`, [id, b[col]])
  if (qn.owner === uid) await bumpWord(t, uid, qn.wordId, ok)
  const [{ n }] = await t('select count(*)::int n from battle_answers where battle_id = $1 and idx = $2', [id, idx])
  if (n >= 2) await advance(t, b, Date.now() + REVEAL_MS)
  return { ok, answer: qn.answer }
})

export const cancelBattle = (uid: string, id: string) => q("delete from battles where id = $1 and host = $2 and status = 'waiting'", [id, uid])

export const rematch = (user: Row, id: string) => tx(async (t) => {
  const b = await sync(t, await load(t, id, user.id))
  if (b.status !== 'done') throw new HttpError(400, "O'yin hali tugamagan")
  const myDeck = user.id === b.host ? b.host_deck : b.guest_deck
  if (b.rematch) {
    const [next] = await t("select * from battles where code = $1 and status = 'waiting' and (host = $2 or host = $3)", [b.rematch, b.host, b.guest])
    if (next && next.host !== user.id) return stateFor(t, await join(t, user.id, next.code, myDeck), user.id)
    if (next) return stateFor(t, next, user.id)
  }
  const nb = await create(t, user.id, myDeck)
  await t('update battles set rematch = $2 where id = $1', [b.id, nb.code])
  return stateFor(t, nb, user.id)
})

/** after a battle: copy the opponent's words you got wrong into one of your decks */
export const importMistakes = (uid: string, id: string, deckId: string) => tx(async (t) => {
  const b = await load(t, id, uid)
  if (b.status !== 'done') throw new HttpError(400, "O'yin hali tugamagan")
  const [d] = await t('select id from decks where id = $1 and owner_id = $2', [deckId, uid])
  if (!d) throw new HttpError(404, "Lug'at topilmadi")
  const right = new Set((await t('select idx from battle_answers where battle_id = $1 and user_id = $2 and ok', [id, uid])).map((r) => r.idx))
  const added = []
  for (const [i, x] of (b.questions as Question[]).entries()) {
    if (x.owner === uid || right.has(i)) continue
    const [w] = await t('insert into words (deck_id, owner_id, term, meaning) values ($1, $2, $3, $4) on conflict do nothing returning *', [deckId, uid, x.term, x.answer])
    if (w) added.push(w)
  }
  return added
})

// waiting rooms older than 30 minutes are dropped lazily
export const cleanup = () => q("delete from battles where status = 'waiting' and created_at < now() - interval '30 minutes'")
