// Bir Postgres bazasidan boshqasiga ko'chirish (masalan Neon -> Supabase).
// Usage: FROM_DATABASE_URL=... TO_DATABASE_URL=... npm run copy-db
// Eski bazadan faqat o'qiydi. Yangi baza bo'sh bo'lmasa, to'xtaydi.
import { pathToFileURL } from 'node:url'
import pg from 'pg'
import { poolConfig, type Query } from './db.js'
import { SCHEMA } from './schema.js'

// Tashqi kalitlar tufayli tartib muhim
const TABLES = ['users', 'decks', 'words', 'activity', 'battles', 'battle_answers']

/** Ikkala tomon ham tranzaksiya ichida chaqirilishi kerak. */
export async function copyAll(from: Query, to: Query) {
  const [{ n }] = await to('select count(*)::int as n from users')
  if (n) throw new Error(`Yangi baza bo'sh emas: ${n} ta foydalanuvchi bor`)
  const counts: Record<string, number> = {}
  for (const t of TABLES) {
    const rows = (await from(`select to_jsonb(x) as r from ${t} x`)).map((x) => x.r)
    for (let i = 0; i < rows.length; i += 500)
      await to(`insert into ${t} select * from jsonb_populate_recordset(null::${t}, $1::jsonb)`, [JSON.stringify(rows.slice(i, i + 500))])
    const [c] = await to(`select count(*)::int as n from ${t}`)
    if (c.n !== rows.length) throw new Error(`${t}: ${rows.length} o'rniga ${c.n} ta yozildi`)
    counts[t] = c.n
  }
  return counts
}

async function main() {
  const { FROM_DATABASE_URL: a, TO_DATABASE_URL: b } = process.env
  if (!a || !b || a === b) throw new Error('FROM_DATABASE_URL va TO_DATABASE_URL kerak (har xil)')
  const from = new pg.Client(poolConfig(a)), to = new pg.Client(poolConfig(b))
  try {
    await from.connect()
    await to.connect()
    await to.query(SCHEMA)
    await from.query('begin isolation level repeatable read read only')
    await to.query('begin')
    const counts = await copyAll(async (s, p) => (await from.query(s, p)).rows, async (s, p) => (await to.query(s, p)).rows)
    await to.query('commit')
    console.table(counts)
  } finally {
    // commit bo'lmagan bo'lsa, ulanish yopilganda o'zgarishlar bekor bo'ladi
    await from.end().catch(() => {})
    await to.end().catch(() => {})
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  main().catch((e) => { console.error(e.message); process.exit(1) })
