import { useSyncExternalStore } from 'react'
import { createClient } from '@supabase/supabase-js'

export const supa = createClient(import.meta.env.VITE_SUPABASE_URL ?? 'http://localhost', import.meta.env.VITE_SUPABASE_ANON_KEY ?? 'missing')
export const configured = !!import.meta.env.VITE_SUPABASE_URL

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

const EMAIL_DOMAIN = 'lugat.local'
export const today = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

let db: DB = { ready: false, me: null, decks: [], words: [], activity: {}, battles: [] }
const subs = new Set<() => void>()
function set(patch: Partial<DB>) { db = { ...db, ...patch }; subs.forEach((f) => f()) }
export const getDB = () => db
export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => sel(db))
}
export const useMe = () => useDB((d) => d.me)

/* ---------- mapping ---------- */
type Row = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
const t = (s: string | null) => (s ? new Date(s).getTime() : 0)
export const mapUser = (r: Row): User => ({ id: r.id, username: r.username, role: r.role, blocked: r.blocked, rating: r.rating, dailyGoal: r.daily_goal, createdAt: t(r.created_at) })
export const mapDeck = (r: Row): Deck => ({ id: r.id, ownerId: r.owner_id, name: r.name, src: r.src, tgt: r.tgt, createdAt: t(r.created_at) })
export const mapWord = (r: Row): Word => ({ id: r.id, deckId: r.deck_id, term: r.term, meaning: r.meaning, box: r.box, correct: r.correct, wrong: r.wrong, lastSeen: t(r.last_seen) })
function check<T>(r: { data: T | null; error: { message: string } | null }): NonNullable<T> {
  if (r.error) throw new Error(humanize(r.error.message))
  return r.data as NonNullable<T>
}
function humanize(m: string) {
  if (/invalid login credentials/i.test(m)) return "Login yoki parol noto'g'ri"
  if (/banned/i.test(m)) return 'Akkauntingiz bloklangan'
  if (/already registered|already exists/i.test(m)) return 'Bu login band'
  if (/words_unique_term|duplicate key/i.test(m)) return "Bu so'z lug'atda allaqachon bor"
  if (/blocked|forbidden|row-level/i.test(m)) return "Ruxsat yo'q"
  return m
}

/* ---------- load ---------- */
export async function loadAll() {
  const { data: { session } } = await supa.auth.getSession()
  if (!session) return set({ ready: true, me: null, decks: [], words: [], activity: {}, battles: [] })
  const uid = session.user.id
  const [p, d, w, a, b] = await Promise.all([
    supa.from('profiles').select('*').eq('id', uid).single(),
    supa.from('decks').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supa.from('words').select('*').eq('owner_id', uid).order('created_at', { ascending: false }),
    supa.from('activity').select('*').eq('user_id', uid),
    supa.from('battles').select('winner').eq('status', 'done').or(`host.eq.${uid},guest.eq.${uid}`),
  ])
  if (!p.data || p.data.blocked) {
    await supa.auth.signOut()
    return set({ ready: true, me: null })
  }
  set({
    ready: true,
    me: mapUser(p.data),
    decks: (d.data ?? []).map(mapDeck),
    words: (w.data ?? []).map(mapWord),
    activity: Object.fromEntries((a.data ?? []).map((x) => [x.day, { a: x.answers, c: x.correct }])),
    battles: (b.data ?? []).map((x) => ({ won: x.winner == null ? null : x.winner === uid })),
  })
}
supa.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') set({ me: null, decks: [], words: [], activity: {}, battles: [] }) })

/* ---------- auth ---------- */
export async function register(username: string, pw: string) {
  username = username.trim().toLowerCase()
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error('Login 3–20 belgi: lotin harflari, raqam, _ yoki .')
  if (pw.length < 6) throw new Error("Parol kamida 6 belgi bo'lsin")
  const { data: taken } = await supa.rpc('username_taken', { p_username: username })
  if (taken) throw new Error('Bu login band')
  const r = await supa.auth.signUp({ email: `${username}@${EMAIL_DOMAIN}`, password: pw, options: { data: { username } } })
  check(r)
  if (!r.data.session) throw new Error("Supabase'da email tasdiqlashni o'chiring (README)")
  await loadAll()
}
export async function login(username: string, pw: string) {
  const { error } = await supa.auth.signInWithPassword({ email: `${username.trim().toLowerCase()}@${EMAIL_DOMAIN}`, password: pw })
  if (error) throw new Error(humanize(error.message))
  await loadAll()
  if (!db.me) throw new Error('Akkauntingiz bloklangan')
}
export const logout = () => supa.auth.signOut()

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
  const r = mapDeck(check(await supa.from('decks').insert({ name, src, tgt }).select().single()))
  set({ decks: [r, ...db.decks] })
  return r.id
}
export async function updateDeck(id: string, patch: { name: string; src: string; tgt: string }) {
  const r = mapDeck(check(await supa.from('decks').update(patch).eq('id', id).select().single()))
  set({ decks: db.decks.map((d) => (d.id === id ? r : d)) })
}
export async function deleteDeck(id: string) {
  check(await supa.from('decks').delete().eq('id', id))
  set({ decks: db.decks.filter((d) => d.id !== id), words: db.words.filter((w) => w.deckId !== id) })
}
export async function addWords(deckId: string, items: { term: string; meaning: string }[]) {
  const rows = check(await supa.from('words').insert(items.map((i) => ({ deck_id: deckId, term: i.term.trim(), meaning: i.meaning.trim() }))).select())
  set({ words: [...rows.map(mapWord), ...db.words] })
}
export async function editWord(id: string, term: string, meaning: string) {
  const r = mapWord(check(await supa.from('words').update({ term: term.trim(), meaning: meaning.trim() }).eq('id', id).select().single()))
  set({ words: db.words.map((w) => (w.id === id ? r : w)) })
}
export async function deleteWord(id: string) {
  check(await supa.from('words').delete().eq('id', id))
  set({ words: db.words.filter((w) => w.id !== id) })
}
export async function setGoal(g: number) {
  check(await supa.from('profiles').update({ daily_goal: g }).eq('id', db.me!.id))
  set({ me: { ...db.me!, dailyGoal: g } })
}

/* ---------- practice: server decides correctness ---------- */
export async function record(wordId: string, mode: string, answer?: string, known?: boolean) {
  const r = await supa.rpc('practice_answer', { p_word: wordId, p_mode: mode, p_answer: answer ?? null, p_known: known ?? null })
  if (r.error) return
  const ok = (r.data as { ok: boolean }).ok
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
