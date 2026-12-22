import { createHmac, randomBytes, scrypt as _scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
import type { NextFunction, Request, Response } from 'express'
import { q, type Row } from './db.js'

const scrypt = promisify(_scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>
const TOKEN_TTL = 30 * 24 * 3600 * 1000

let secret = process.env.AUTH_SECRET ?? ''
if (secret.length < 32) {
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET kamida 32 belgi bo\'lishi kerak')
  secret = randomBytes(32).toString('hex')
  console.warn('AUTH_SECRET yo\'q — vaqtinchalik kalit (server qayta ishga tushsa, hamma chiqib ketadi)')
}

export class HttpError extends Error {
  status: number
  constructor(status: number, message: string) { super(message); this.status = status }
}

export async function hashPassword(pw: string) {
  const salt = randomBytes(16)
  return `${salt.toString('hex')}:${(await scrypt(pw, salt, 64)).toString('hex')}`
}
export async function verifyPassword(pw: string, stored: string) {
  const [s, h] = stored.split(':')
  if (!s || !h) return false
  const got = await scrypt(pw, Buffer.from(s, 'hex'), 64)
  return timingSafeEqual(got, Buffer.from(h, 'hex'))
}

const b64 = (s: string) => Buffer.from(s).toString('base64url')
const sign = (data: string) => createHmac('sha256', secret).update(data).digest('base64url')
export function makeToken(uid: string) {
  const body = b64(JSON.stringify({ uid, exp: Date.now() + TOKEN_TTL }))
  return `${body}.${sign(body)}`
}
export function readToken(token: string | undefined): string | null {
  if (!token) return null
  const [body, sig] = token.split('.')
  if (!body || !sig) return null
  const want = Buffer.from(sign(body)), got = Buffer.from(sig)
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString())
    return typeof p.uid === 'string' && p.exp > Date.now() ? p.uid : null
  } catch { return null }
}

export const publicUser = (u: Row) => ({ id: u.id, username: u.username, role: u.role, blocked: u.blocked, rating: u.rating, daily_goal: u.daily_goal, created_at: u.created_at })

declare module 'express-serve-static-core' { interface Request { user: Row } }

/** Every request re-reads the user, so blocking takes effect immediately. */
export async function requireUser(req: Request, _res: Response, next: NextFunction) {
  try {
    const uid = readToken(req.headers.authorization?.replace(/^Bearer /, ''))
    if (!uid) throw new HttpError(401, 'Qayta kiring')
    const [u] = await q('select * from users where id = $1', [uid])
    if (!u) throw new HttpError(401, 'Qayta kiring')
    if (u.blocked) throw new HttpError(403, 'Akkauntingiz bloklangan')
    req.user = u
    next()
  } catch (e) { next(e) }
}
export function requireAdmin(req: Request, _res: Response, next: NextFunction) {
  next(req.user.role === 'admin' ? undefined : new HttpError(403, "Ruxsat yo'q"))
}

/** naive in-memory limiter for login/register */
const hits = new Map<string, { n: number; until: number }>()
export function rateLimit(max: number, windowMs: number) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const k = req.ip + req.path
    const now = Date.now()
    const h = hits.get(k)
    if (!h || h.until < now) hits.set(k, { n: 1, until: now + windowMs })
    else if (++h.n > max) return next(new HttpError(429, "Juda ko'p urinish. Birozdan keyin qayta urinib ko'ring"))
    next()
  }
}
