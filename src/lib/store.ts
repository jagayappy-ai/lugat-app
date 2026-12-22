import { useSyncExternalStore } from 'react'

export const API = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const TOKEN_KEY = 'lugat:token'
let token: string | null = null
try { token = localStorage.getItem(TOKEN_KEY) } catch { /* empty */ }
function setToken(t: string | null) {
  token = t
  try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY) } catch { /* empty */ }
}
export const getToken = () => token

export type Role = 'user' | 'admin'
export interface User { id: string; username: string; role: Role; blocked: boolean; rating: number; dailyGoal: number; createdAt: number }
export interface Deck { id: string; ownerId: string; name: string; src: string; tgt: string; createdAt: number }
export interface Word { id: string; deckId: string; term: string; meaning: string; box: number; correct: number; wrong: number; lastSeen: number }
export interface DB {
  ready: boolean
  me: User | null
  decks: Deck[]
  words: Word[]
  activity: Record<string, { a: number; c: number }>
  battles: { won: boolean | null }[]
}

export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

let db: DB = { ready: false, me: null, decks: [], words: [], activity: {}, battles: [] }
const subs = new Set<() => void>()
function set(patch: Partial<DB>) { db = { ...db, ...patch }; subs.forEach((f) => f()) }
export const getDB = () => db
export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => sel(db))
}
export const useMe = () => useDB((d) => d.me)

/* ---------- http ---------- */
export async function api<T = unknown>(path: string, method = 'GET', body?: unknown): Promise<T> {
  let r: Response
  try {
    r = await fetch(API + '/api' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch { throw new Error("Serverga ulanib bo'lmadi. Internetni tekshiring") }
  const data = await r.json().catch(() => ({}))
  if (!r.ok) {
    if ((r.status === 401 || (r.status === 403 && /blok/i.test(data.error))) && !path.startsWith('/auth')) { setToken(null); set({ me: null }) }
    throw new Error(data.error ?? 'Xatolik')
  }
  return data as T
}

/* ---------- mapping ---------- */
type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const t = (s: string | null) => (s ? new Date(s).getTime() : 0)
export const mapUser = (r: Row): User => ({ id: r.id, username: r.username, role: r.role, blocked: r.blocked, rating: r.rating, dailyGoal: r.daily_goal, createdAt: t(r.created_at) })
export const mapDeck = (r: Row): Deck => ({ id: r.id, ownerId: r.owner_id, name: r.name, src: r.src, tgt: r.tgt, createdAt: t(r.created_at) })
export const mapWord = (r: Row): Word => ({ id: r.id, deckId: r.deck_id, term: r.term, meaning: r.meaning, box: r.box, correct: r.correct, wrong: r.wrong, lastSeen: t(r.last_seen) })

/* ---------- load ---------- */
export async function loadAll() {
  if (!token) return set({ ready: true, me: null })
  try {
    const r = await api<Row>('/me')
    set({
      ready: true,
      me: mapUser(r.user),
      decks: r.decks.map(mapDeck),
      words: r.words.map(mapWord),
      activity: Object.fromEntries(r.activity.map((x: Row) => [x.day, { a: x.answers, c: x.correct }])),
      battles: r.battles,
    })
  } catch {
    set({ ready: true })
  }
}

/* ---------- auth ---------- */
async function enter(path: string, username: string, pw: string) {
  const r = await api<{ token: string }>(path, 'POST', { username, password: pw })
  setToken(r.token)
  await loadAll()
}
export async function register(username: string, pw: string) {
  username = username.trim().toLowerCase()
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error('Login 3–20 belgi: lotin harflari, raqam, _ yoki .')
  if (pw.length < 6) throw new Error("Parol kamida 6 belgi bo'lsin")
  await enter('/auth/register', username, pw)
}
export const login = (username: string, pw: string) => enter('/auth/login', username, pw)
export function logout() { setToken(null); set({ me: null, decks: [], words: [], activity: {}, battles: [] }) }

/* ---------- decks & words ---------- */
export const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ')
export function findDup(deckId: string, term: string, exceptId?: string) {
  return db.words.find((w) => w.deckId === deckId && w.id !== exceptId && norm(w.term) === norm(term))
}
export function parseBulk(text: string) {
  return text.split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.+?)\s*(?:\t|\s-\s|[–—=:])\s*(.+)$/) || l.match(/^(.+?)-(.+)$/)
    return m && m[1].trim() && m[2].trim() ? { term: m[1].trim(), meaning: m[2].trim() } : null
  })
}

export async function createDeck(name: string, src: string, tgt: string) {
  const r = mapDeck(await api('/decks', 'POST', { name, src, tgt }))
  set({ decks: [r, ...db.decks] })
  return r.id
}
export async function updateDeck(id: string, patch: { name: string; src: string; tgt: string }) {
  const r = mapDeck(await api(`/decks/${id}`, 'PATCH', patch))
  set({ decks: db.decks.map((d) => (d.id === id ? r : d)) })
}
export async function deleteDeck(id: string) {
  await api(`/decks/${id}`, 'DELETE')
  set({ decks: db.decks.filter((d) => d.id !== id), words: db.words.filter((w) => w.deckId !== id) })
}
export async function addWords(deckId: string, items: { term: string; meaning: string }[]) {
  const rows = await api<Row[]>(`/decks/${deckId}/words`, 'POST', { items })
  set({ words: [...rows.map(mapWord), ...db.words] })
}
export async function editWord(id: string, term: string, meaning: string) {
  const r = mapWord(await api(`/words/${id}`, 'PATCH', { term, meaning }))
  set({ words: db.words.map((w) => (w.id === id ? r : w)) })
}
export async function deleteWord(id: string) {
  await api(`/words/${id}`, 'DELETE')
  set({ words: db.words.filter((w) => w.id !== id) })
}
export async function setGoal(g: number) {
  await api('/me', 'PATCH', { daily_goal: g })
  set({ me: { ...db.me!, dailyGoal: g } })
}

/* ---------- sharing ---------- */
export const shareDeck = (id: string) => api<{ code: string }>(`/decks/${id}/share`, 'POST')
export type SharedDeck = { name: string; src: string; tgt: string; owner: string; words: number; sample: { term: string; meaning: string }[] }
export const peekShared = (code: string) => api<SharedDeck>(`/shared/${encodeURIComponent(code.trim())}`)
export async function importShared(code: string) {
  const r = await api<{ deck: Row; words: Row[] }>(`/shared/${encodeURIComponent(code.trim())}/import`, 'POST')
  set({ decks: [mapDeck(r.deck), ...db.decks], words: [...r.words.map(mapWord), ...db.words] })
  return r.deck.id as string
}
export async function importBattleMistakes(battleId: string, deckId: string) {
  const rows = await api<Row[]>(`/battles/${battleId}/import`, 'POST', { deckId })
  set({ words: [...rows.map(mapWord), ...db.words] })
  return rows.length
}

/* ---------- practice: the server decides correctness ---------- */
export async function record(wordId: string, mode: string, answer?: string, known?: boolean) {
  let ok: boolean
  try { ok = (await api<{ ok: boolean }>('/practice', 'POST', { wordId, mode, answer, known })).ok } catch { return }
  const day = today()
  const cur = db.activity[day] ?? { a: 0, c: 0 }
  set({
    activity: { ...db.activity, [day]: { a: cur.a + 1, c: cur.c + (ok ? 1 : 0) } },
    words: db.words.map((w) => (w.id !== wordId ? w : { ...w, lastSeen: Date.now(), correct: w.correct + (ok ? 1 : 0), wrong: w.wrong + (ok ? 0 : 1), box: ok ? Math.min(5, w.box + 1) : Math.max(0, w.box - 2) })),
  })
}

/* ---------- smart repetition: weak words weigh more ---------- */
export function pickWeighted<T extends Word>(words: T[], n: number): T[] {
  const pool = [...words]
  const out: T[] = []
  const now = Date.now()
  while (out.length < n && pool.length) {
    const ws = pool.map((w) => (6 - w.box) ** 2 + w.wrong * 2 + (now - w.lastSeen > 864e5 ? 3 : 0) + 1)
    let r = Math.random() * ws.reduce((a, b) => a + b, 0)
    let i = 0
    while ((r -= ws[i]) > 0) i++
    out.push(pool.splice(i, 1)[0])
  }
  return out
}
export const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]] } return b }

export function streak(act: Record<string, { a: number }> = {}) {
  let n = 0
  const d = new Date()
  if (!act[today(d)]?.a) d.setDate(d.getDate() - 1)
  while (act[today(d)]?.a) { n++; d.setDate(d.getDate() - 1) }
  return n
}
