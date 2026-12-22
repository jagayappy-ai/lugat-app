import { useSyncExternalStore } from 'react'

export type Role = 'user' | 'admin'
export interface User { id: string; username: string; passHash: string; salt: string; role: Role; blocked: boolean; createdAt: number; demo?: boolean; rating: number }
export interface Deck { id: string; ownerId: string; name: string; src: string; tgt: string; createdAt: number }
export interface Word { id: string; deckId: string; term: string; meaning: string; box: number; correct: number; wrong: number; lastSeen: number }
export interface Battle { id: string; userId: string; opponent: string; my: number; opp: number; won: boolean | null; at: number }
export interface DB {
  users: User[]
  session: string | null
  decks: Deck[]
  words: Word[]
  activity: Record<string, Record<string, { a: number; c: number }>>
  goals: Record<string, number>
  battles: Battle[]
}

const KEY = 'lugat:v1'
export const ADMIN_LOGIN = 'yursunboyev'
export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4)
export const today = (d = new Date()) => d.toISOString().slice(0, 10)

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* empty */ }
  return seed()
}

let db: DB = load()
const subs = new Set<() => void>()
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(db)) } catch { /* empty */ }
  subs.forEach((f) => f())
}
export function update(fn: (d: DB) => void) {
  db = structuredClone(db)
  fn(db)
  save()
}
export const getDB = () => db
export function useDB<T>(sel: (d: DB) => T): T {
  return useSyncExternalStore((cb) => { subs.add(cb); return () => subs.delete(cb) }, () => sel(db))
}
// memo-safe selectors: return stable refs from db itself
export const useMe = () => useDB((d) => d.users.find((u) => u.id === d.session) ?? null)

/* ---------- auth ---------- */
async function hash(pw: string, salt: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + pw))
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('')
}
export async function register(username: string, pw: string) {
  username = username.trim().toLowerCase()
  if (!/^[a-z0-9_.]{3,20}$/.test(username)) throw new Error("Login 3–20 belgi: lotin harflari, raqam, _ yoki .")
  if (pw.length < 6) throw new Error("Parol kamida 6 belgi bo'lsin")
  if (db.users.some((u) => u.username === username)) throw new Error('Bu login band')
  const salt = uid()
  const user: User = { id: uid(), username, salt, passHash: await hash(pw, salt), role: username === ADMIN_LOGIN ? 'admin' : 'user', blocked: false, createdAt: Date.now(), rating: 1000 }
  update((d) => { d.users.push(user); d.session = user.id })
}
export async function login(username: string, pw: string) {
  const u = db.users.find((x) => x.username === username.trim().toLowerCase())
  if (!u || u.demo || u.passHash !== (await hash(pw, u.salt))) throw new Error("Login yoki parol noto'g'ri")
  if (u.blocked) throw new Error('Akkauntingiz bloklangan')
  update((d) => { d.session = u.id })
}
export const logout = () => update((d) => { d.session = null })

/* ---------- words ---------- */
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
export function newWord(deckId: string, term: string, meaning: string): Word {
  return { id: uid(), deckId, term: term.trim(), meaning: meaning.trim(), box: 0, correct: 0, wrong: 0, lastSeen: 0 }
}

export function record(wordId: string | null, ok: boolean) {
  update((d) => {
    const me = d.session!
    if (wordId) {
      const w = d.words.find((x) => x.id === wordId)
      if (w) {
        w.lastSeen = Date.now()
        if (ok) { w.correct++; w.box = Math.min(5, w.box + 1) } else { w.wrong++; w.box = Math.max(0, w.box - 2) }
      }
    }
    const day = (d.activity[me] ??= {})
    const t = (day[today()] ??= { a: 0, c: 0 })
    t.a++
    if (ok) t.c++
  })
}

/* ---------- smart repetition: weak words weigh more ---------- */
export function pickWeighted(words: Word[], n: number): Word[] {
  const pool = [...words]
  const out: Word[] = []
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

/* ---------- stats ---------- */
export function streak(act: Record<string, { a: number }> = {}) {
  let n = 0
  const d = new Date()
  if (!act[today(d)]?.a) d.setDate(d.getDate() - 1)
  while (act[today(d)]?.a) { n++; d.setDate(d.getDate() - 1) }
  return n
}

/* ---------- seed: demo users for admin panel & leaderboard ---------- */
function seed(): DB {
  const d: DB = { users: [], session: null, decks: [], words: [], activity: {}, goals: {}, battles: [] }
  const demo: [string, number, string, string, string, [string, string][]][] = [
    ['dilnoza_a', 1240, 'Nemis A1', 'de', 'uz', [['Haus', 'uy'], ['Baum', 'daraxt'], ['Wasser', 'suv'], ['Buch', 'kitob'], ['Stadt', 'shahar']]],
    ['jasur.t', 1185, 'IELTS so‘zlar', 'en', 'uz', [['abundant', "mo'l"], ['reluctant', 'istamaydigan'], ['thrive', 'gullab-yashnamoq'], ['scarce', 'kam']]],
    ['madina99', 1120, 'Rus tili', 'ru', 'uz', [['дом', 'uy'], ['окно', 'deraza'], ['друг', "do'st"], ['работа', 'ish']]],
    ['bekzod_k', 1060, 'Spam to‘plam', 'en', 'uz', [['buy now', 'reklama havola'], ['click here', 'reklama']]],
    ['sardor.m', 980, 'Turk tili', 'tr', 'uz', [['ev', 'uy'], ['su', 'suv'], ['kitap', 'kitob']]],
  ]
  demo.forEach(([username, rating, deckName, src, tgt, ws], i) => {
    const id = 'demo' + i
    d.users.push({ id, username, passHash: '', salt: '', role: 'user', blocked: i === 3, createdAt: Date.now() - (i + 2) * 864e5 * 3, demo: true, rating })
    const deckId = 'dd' + i
    d.decks.push({ id: deckId, ownerId: id, name: deckName, src, tgt, createdAt: Date.now() - i * 864e5 })
    ws.forEach(([t, m]) => d.words.push({ ...newWord(deckId, t, m), box: Math.floor(Math.random() * 5) }))
    for (let k = 0; k < 3 + i; k++) d.battles.push({ id: uid(), userId: id, opponent: 'bot', my: 60, opp: 40, won: k % 2 === 0, at: Date.now() - k * 864e5 })
  })
  return d
}

export function resetAll() { localStorage.removeItem(KEY); db = seed(); save() }
