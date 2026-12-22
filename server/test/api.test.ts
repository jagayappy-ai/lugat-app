import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { createServer, type Server } from 'node:http'

process.env.BATTLE_TIME_SCALE = '0.1'
const { initDb, q, closeDb } = await import('../src/db.js')
const { createApp } = await import('../src/app.js')

let server: Server, base = ''
before(async () => {
  await initDb({ memory: true })
  server = createServer(createApp()).listen(0)
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`
})
after(async () => { server.close(); await closeDb() })

async function call(token: string | null, method: string, path: string, body?: unknown) {
  const r = await fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined })
  const data = await r.json()
  return { status: r.status, data }
}
const reg = async (u: string) => (await call(null, 'POST', '/auth/register', { username: u, password: 'secret123' })).data.token as string
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

test('auth', async () => {
  assert.equal((await call(null, 'POST', '/auth/register', { username: 'A b', password: 'secret123' })).status, 400)
  assert.equal((await call(null, 'POST', '/auth/register', { username: 'ali', password: '123' })).status, 400)
  await reg('ali')
  assert.equal((await call(null, 'POST', '/auth/register', { username: 'ALI', password: 'secret123' })).status, 409)
  assert.equal((await call(null, 'POST', '/auth/login', { username: 'ali', password: 'wrong' })).status, 401)
  const ok = await call(null, 'POST', '/auth/login', { username: 'Ali', password: 'secret123' })
  assert.equal(ok.status, 200)
  assert.equal(ok.data.user.role, 'user')
  assert.equal(ok.data.user.pass_hash, undefined)
  assert.equal((await call('bad.token', 'GET', '/me')).status, 401)
  const [row] = await q("select pass_hash from users where username = 'ali'")
  assert.ok(!row.pass_hash.includes('secret123'))
})

test('decks, words, duplicates, ownership, practice', async () => {
  const a = await reg('aziz'), b = await reg('bobur')
  const deck = (await call(a, 'POST', '/decks', { name: 'Nemis', src: 'de', tgt: 'uz' })).data
  const w = await call(a, 'POST', `/decks/${deck.id}/words`, { items: [{ term: 'Haus', meaning: 'uy' }, { term: 'Baum', meaning: 'daraxt' }, { term: 'haus', meaning: 'x' }] })
  assert.equal(w.data.length, 2, 'duplicate skipped')
  assert.equal((await call(a, 'POST', `/decks/${deck.id}/words`, { items: [{ term: 'HAUS', meaning: 'y' }] })).status, 409)
  // other user cannot touch
  assert.equal((await call(b, 'POST', `/decks/${deck.id}/words`, { items: [{ term: 'x', meaning: 'y' }] })).status, 404)
  assert.equal((await call(b, 'PATCH', `/words/${w.data[0].id}`, { term: 'x', meaning: 'y' })).status, 404)
  await call(b, 'DELETE', `/decks/${deck.id}`)
  assert.equal((await call(a, 'GET', '/me')).data.decks.length, 1)
  assert.equal((await call(b, 'GET', '/me')).data.words.length, 0, 'b has none before import')
  // practice is judged by the server
  const haus = w.data.find((x: { term: string }) => x.term === 'Haus')
  assert.deepEqual((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'write', answer: ' Uy! ' })).data, { ok: true, answer: 'uy' })
  assert.equal((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'choice', answer: 'daraxt' })).data.ok, false)
  assert.equal((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'listen', answer: 'haus' })).data.ok, true)
  assert.equal((await call(b, 'POST', '/practice', { wordId: haus.id, mode: 'write', answer: 'uy' })).status, 404)
  const me = (await call(a, 'GET', '/me')).data
  assert.equal(me.activity[0].answers, 3)
  assert.equal(me.words.find((x: { id: string }) => x.id === haus.id).box, 1) // +1 +1 -2 +1 floor at 0 → 1
  assert.equal((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'truefalse', answer: 'daraxt', known: false })).data.ok, true)
  assert.equal((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'truefalse', answer: 'uy', known: false })).data.ok, false)
  assert.equal((await call(a, 'POST', '/practice', { wordId: haus.id, mode: 'scramble', answer: 'HAUS' })).data.ok, true)
  // sharing
  const code = (await call(a, 'POST', `/decks/${deck.id}/share`)).data.code
  assert.equal((await call(a, 'POST', `/decks/${deck.id}/share`)).data.code, code, 'stable code')
  assert.equal((await call(b, 'POST', `/decks/${deck.id}/share`)).status, 404)
  assert.equal((await call(b, 'GET', `/shared/${code.toLowerCase()}`)).data.words, 2)
  const imp = (await call(b, 'POST', `/shared/${code}/import`)).data
  assert.equal(imp.words.length, 2)
  assert.equal(imp.words[0].box, 0, 'progress not copied')
  assert.equal((await call(a, 'PATCH', '/me', { daily_goal: 30 })).status, 200)
  assert.equal((await call(a, 'PATCH', '/me', { role: 'admin', daily_goal: 30 })).status, 200)
  assert.equal((await call(a, 'GET', '/me')).data.user.role, 'user')
})

async function deckWith(token: string, words: string[]) {
  const d = (await call(token, 'POST', '/decks', { name: 'D', src: 'en', tgt: 'uz' })).data
  await call(token, 'POST', `/decks/${d.id}/words`, { items: words.map((x) => ({ term: x, meaning: 'm-' + x })) })
  return d.id as string
}

test('battle: rules, scoring on server, result, rating, rematch', async () => {
  const h = await reg('host1'), g = await reg('guest1'), n = await reg('nodeck')
  const hd = await deckWith(h, ['a', 'b', 'c', 'd', 'e', 'f'])
  const gd = await deckWith(g, ['p', 'q', 'r', 's'])
  const small = await deckWith(n, ['x', 'y'])
  assert.equal((await call(n, 'POST', '/battles', { deckId: small })).status, 400, 'needs 4 words')
  assert.equal((await call(g, 'POST', '/battles', { deckId: hd })).status, 400, 'not own deck')
  const created = (await call(h, 'POST', '/battles', { deckId: hd })).data
  assert.equal(created.status, 'waiting')
  assert.equal((await call(h, 'POST', '/battles/join', { code: created.code, deckId: hd })).status, 400)
  assert.equal((await call(n, 'POST', '/battles/join', { code: created.code, deckId: small })).status, 400)
  const st = (await call(g, 'POST', '/battles/join', { code: created.code.toLowerCase(), deckId: gd })).data
  assert.equal(st.status, 'playing')
  assert.equal(st.total, 8, 'equal share: 4 + 4')
  assert.equal(JSON.stringify(st).includes('"answer"'), false, 'answer not leaked')
  assert.equal((await call(n, 'GET', `/battles/${st.id}`)).status, 404, 'outsider')
  await sleep(320) // countdown
  for (let i = 0; i < st.total; i++) {
    const s = (await call(h, 'GET', `/battles/${st.id}`)).data
    assert.equal(s.idx, i)
    const term: string = s.term
    const right = 'm-' + term
    const r1 = (await call(h, 'POST', `/battles/${st.id}/answer`, { idx: i, choice: right })).data
    assert.equal(r1.ok, true)
    assert.equal((await call(h, 'POST', `/battles/${st.id}/answer`, { idx: i, choice: right })).data.late, true, 'no double answer')
    if (i === 0) await sleep(1100) // guest times out: server advances on its own
    else await call(g, 'POST', `/battles/${st.id}/answer`, { idx: i, choice: 'wrong' })
    await sleep(170)
  }
  const end = (await call(h, 'GET', `/battles/${st.id}`)).data
  assert.equal(end.status, 'done')
  assert.equal(end.won, true)
  assert.ok(end.my > 800 && end.opp === 0)
  assert.equal((await call(g, 'GET', `/battles/${st.id}`)).data.review.filter((r: { correct: boolean }) => !r.correct).length, 8)
  const ranks = Object.fromEntries((await call(h, 'GET', '/leaderboard')).data.map((r: { username: string; rating: number }) => [r.username, r.rating]))
  assert.equal(ranks.host1, 1016); assert.equal(ranks.guest1, 988)
  const r1 = (await call(g, 'POST', `/battles/${st.id}/rematch`)).data
  assert.equal(r1.status, 'waiting')
  const r2 = (await call(h, 'POST', `/battles/${st.id}/rematch`)).data
  assert.equal(r2.id, r1.id); assert.equal(r2.status, 'playing')
  assert.equal((await call(g, 'GET', '/me')).data.battles.length, 1)
  // guest copies the host's words they missed into their own deck
  const imported = (await call(g, 'POST', `/battles/${st.id}/import`, { deckId: gd })).data
  assert.equal(imported.length, 4)
  assert.ok(imported.every((w: { term: string }) => 'abcdef'.includes(w.term)))
  assert.equal((await call(n, 'POST', `/battles/${st.id}/import`, { deckId: small })).status, 404)
})

test('admin & blocking', async () => {
  const boss = await reg('yursunboyev'), u = await reg('spammer')
  assert.equal((await call(boss, 'GET', '/me')).data.user.role, 'admin', 'owner login becomes admin on first sign-up')
  assert.equal((await call(u, 'GET', '/me')).data.user.role, 'user')
  const users = (await call(boss, 'GET', '/admin/users')).data
  const sp = users.find((x: { username: string }) => x.username === 'spammer')
  const deck = await deckWith(u, ['buy', 'now'])
  assert.equal((await call(boss, 'GET', `/admin/users/${sp.id}/decks`)).data.words.length, 2)
  assert.equal((await call(u, 'GET', '/admin/users')).status, 403)
  await call(boss, 'POST', `/admin/users/${sp.id}/block`, { blocked: true })
  assert.equal((await call(u, 'GET', '/me')).status, 403, 'blocked token rejected')
  assert.equal((await call(null, 'POST', '/auth/login', { username: 'spammer', password: 'secret123' })).status, 403)
  const me = users.find((x: { username: string }) => x.username === 'yursunboyev')
  assert.equal((await call(boss, 'POST', `/admin/users/${me.id}/block`, { blocked: true })).status, 400, 'admin cannot be blocked')
  assert.equal((await call(boss, 'DELETE', `/admin/decks/${deck}`)).status, 200)
  await call(boss, 'POST', `/admin/users/${sp.id}/block`, { blocked: false })
  assert.equal((await call(u, 'GET', '/me')).data.decks.length, 0)
  const stats = (await call(boss, 'GET', '/admin/stats')).data
  assert.ok(stats.users >= 2)
  assert.equal(stats.days.length, 14)
  assert.ok(Array.isArray((await call(boss, 'GET', '/admin/battles')).data))
  const found = (await call(boss, 'GET', '/admin/decks?q=buy')).data
  assert.equal(found.length, 0, 'deleted deck gone')
  await call(boss, 'POST', `/admin/users/${sp.id}/role`, { role: 'admin' })
  assert.equal((await call(u, 'GET', '/admin/stats')).status, 200)
  await call(boss, 'POST', `/admin/users/${sp.id}/role`, { role: 'user' })
  assert.equal((await call(boss, 'DELETE', `/admin/users/${sp.id}`)).status, 200)
  assert.equal((await call(u, 'GET', '/me')).status, 401, 'deleted user')
  // admin is a normal player too
  assert.equal((await call(boss, 'POST', '/decks', { name: 'Admin', src: 'de', tgt: 'uz' })).status, 200)
})
