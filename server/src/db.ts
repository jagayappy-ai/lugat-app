import pg from 'pg'
import { SCHEMA } from './schema.js'

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Row = Record<string, any>
export type Query = (sql: string, params?: unknown[]) => Promise<Row[]>

let pool: pg.Pool | null = null
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let lite: any = null
let ready: Promise<void> | null = null

/** Supabase o'z CA sertifikatini ishlatadi, shuning uchun URL'dagi sslmode olib tashlanadi (aks holda pg ssl sozlamasini bekor qiladi). */
export function poolConfig(url: string): pg.ClientConfig {
  const supabase = /\.supabase\.(com|co)\b/.test(url)
  const ssl = supabase || /sslmode=require|neon\.tech/.test(url) || process.env.DATABASE_SSL === 'true'
  if (supabase) {
    const u = new URL(url)
    u.searchParams.delete('sslmode')
    url = u.toString()
  }
  return { connectionString: url, ssl: ssl ? { rejectUnauthorized: false } : undefined }
}

/**
 * Postgres when a database URL is set. APP_DATABASE_URL (Supabase) wins over the DATABASE_URL that the Neon integration injects.
 * Without it, local dev/tests use an embedded PGlite. Safe to call many times.
 */
export function initDb(opts: { memory?: boolean } = {}) {
  ready ??= (async () => {
    const url = process.env.APP_DATABASE_URL ?? process.env.DATABASE_URL ?? process.env.POSTGRES_URL
    if (url && !opts.memory) {
      pool = new pg.Pool({ ...poolConfig(url), max: process.env.VERCEL ? 3 : 10 })
    } else {
      if (process.env.VERCEL) throw Object.assign(new Error("Ma'lumotlar bazasi ulanmagan (DATABASE_URL yo'q)"), { status: 503 })
      const { PGlite } = await import('@electric-sql/pglite')
      lite = new PGlite(opts.memory ? undefined : (process.env.PGLITE_DIR ?? './.data'))
    }
    if (pool) await pool.query(SCHEMA)
    else await lite.exec(SCHEMA)
  })()
  ready.catch(() => { ready = null })
  return ready
}

export const q: Query = async (sql, params = []) => {
  await initDb()
  return pool ? (await pool.query(sql, params)).rows : (await lite.query(sql, params)).rows
}

export async function tx<T>(fn: (q: Query) => Promise<T>): Promise<T> {
  await initDb()
  if (lite) return lite.transaction((t: { query: (s: string, p: unknown[]) => Promise<{ rows: Row[] }> }) => fn(async (s, p = []) => (await t.query(s, p)).rows))
  const c = await pool!.connect()
  try {
    await c.query('begin')
    const r = await fn(async (s, p = []) => (await c.query(s, p)).rows)
    await c.query('commit')
    return r
  } catch (e) {
    await c.query('rollback')
    throw e
  } finally {
    c.release()
  }
}

export async function closeDb() { await pool?.end(); await lite?.close(); pool = lite = ready = null }
