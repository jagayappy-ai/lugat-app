import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login, register } from '../lib/store'
import { Flag } from '../lib/langs'

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const isLogin = mode === 'login'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      await (isLogin ? login(u, p) : register(u, p))
      nav(from.startsWith('/login') || from.startsWith('/register') ? '/' : from, { replace: true })
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-5 py-10">
      <div className="w-full max-w-sm">
        <div className="relative h-44 mb-6">
          {[['de', 'left-6 top-4', 52], ['en', 'right-8 top-0', 44], ['ru', 'left-0 bottom-6', 40], ['tr', 'right-2 bottom-2', 48], ['fr', 'left-1/2 top-16 -translate-x-1/2', 36]].map(([c, cls, s]) => (
            <span key={c as string} className={`absolute ${cls}`}><Flag code={c as string} size={s as number} /></span>
          ))}
          <span className="absolute left-[22%] top-[52%] bg-white border border-line rounded-full px-4 py-2 text-sm font-medium shadow-sm">Haus — uy</span>
          <span className="absolute right-[14%] top-[34%] bg-ink text-white rounded-full px-4 py-2 text-sm font-medium">Привет!</span>
        </div>
        <h1 className="text-[32px] leading-[1.1] font-extrabold tracking-tight text-center">{isLogin ? "So'zlarni oson yodlang" : 'Akkaunt yarating'}</h1>
        <p className="text-mute text-center mt-3 mb-8">{isLogin ? "O'yinlar, aqlli takrorlash va do'stlar bilan battle." : "Login va parol tanlang — boshqa hech narsa kerak emas."}</p>
        <form onSubmit={submit} className="space-y-3">
          <input className="input" placeholder="Login" autoComplete="username" autoCapitalize="none" value={u} onChange={(e) => setU(e.target.value)} required />
          <input className="input" type="password" placeholder="Parol" autoComplete={isLogin ? 'current-password' : 'new-password'} value={p} onChange={(e) => setP(e.target.value)} required />
          {err && <p className="text-sm text-red-600 px-1">{err}</p>}
          <button className="btn-dark w-full !mt-5" disabled={busy}>{isLogin ? 'Kirish' : "Ro'yxatdan o'tish"}</button>
        </form>
        <p className="text-center text-sm text-mute mt-6">
          {isLogin ? "Akkauntingiz yo'qmi? " : 'Akkauntingiz bormi? '}
          <Link to={isLogin ? '/register' : '/login'} state={{ from }} className="text-ink font-semibold underline underline-offset-4">{isLogin ? "Ro'yxatdan o'tish" : 'Kirish'}</Link>
        </p>
      </div>
    </div>
  )
}
