import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { login, register } from '../lib/store'
import { Flag } from '../lib/langs'
import { Icon } from '../components/ui'

const FEATURES = [
  ['bolt', "Battle: do'st bilan jonli bellashuv"],
  ['grid', "10 xil mashq va o'yin"],
  ['chart', 'Aqlli takrorlash va statistika'],
]

export default function Auth({ mode }: { mode: 'login' | 'register' }) {
  const [u, setU] = useState('')
  const [p, setP] = useState('')
  const [show, setShow] = useState(false)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/'
  const isLogin = mode === 'login'

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setErr(''); setBusy(true)
    try {
      await (isLogin ? login(u.trim().toLowerCase(), p) : register(u.trim().toLowerCase(), p))
      nav(from.startsWith('/login') || from.startsWith('/register') ? '/' : from, { replace: true })
    } catch (x) { setErr((x as Error).message) } finally { setBusy(false) }
  }

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-2">
      {/* Chap tomon: tanishtiruv (kompyuterda to'liq, telefonda ixcham) */}
      <div className="bg-ink text-white relative overflow-hidden px-6 pt-10 pb-14 lg:p-14 flex flex-col rounded-b-[36px] lg:rounded-none">
        <div className="flex items-center gap-2.5">
          <span className="size-10 rounded-2xl bg-white text-ink grid place-items-center font-black text-lg">L</span>
          <span className="text-xl font-extrabold">Lug'at</span>
        </div>
        <div className="relative h-36 lg:h-72 my-6 lg:my-auto">
          {[['de', 'left-[4%] top-[8%]', 56], ['en', 'right-[10%] top-0', 48], ['ru', 'left-[16%] bottom-[4%]', 44], ['tr', 'right-[4%] bottom-[10%]', 52], ['fr', 'hidden lg:inline left-[46%] top-[30%]', 40]].map(([c, cls, s], i) => (
            <span key={c as string} className={`absolute ${cls} rise`} style={{ animationDelay: i * 0.07 + 's' }}><Flag code={c as string} size={s as number} /></span>
          ))}
          <span className="absolute left-[40%] lg:left-[24%] top-[52%] bg-white text-ink rounded-full px-4 py-2 text-sm font-semibold rise" style={{ animationDelay: '.4s' }}>Haus — uy</span>
          <span className="hidden lg:inline absolute right-[18%] top-[22%] bg-white/10 border border-white/15 rounded-full px-4 py-2 text-sm font-semibold rise" style={{ animationDelay: '.5s' }}>Привет — salom</span>
          <span className="hidden lg:inline absolute left-[2%] top-[38%] bg-emerald-600 rounded-full px-3 py-1.5 text-xs font-bold rise" style={{ animationDelay: '.6s' }}>+20 ochko</span>
        </div>
        <div className="hidden lg:block">
          <h2 className="text-4xl font-extrabold tracking-tight leading-tight">So'zlarni o'yin orqali<br />oson yodlang</h2>
          <ul className="mt-6 space-y-3">
            {FEATURES.map(([n, t]) => <li key={t} className="flex items-center gap-3 text-white/80"><span className="size-9 rounded-xl bg-white/10 grid place-items-center"><Icon n={n} s={17} /></span>{t}</li>)}
          </ul>
        </div>
      </div>

      {/* O'ng tomon: forma */}
      <div className="flex items-center justify-center px-5 -mt-6 lg:mt-0 pb-10">
        <div className="w-full max-w-sm card lg:border-0 lg:bg-transparent p-6 lg:p-0 rise">
          <div className="grid grid-cols-2 p-1 rounded-full bg-soft mb-6">
            {(['login', 'register'] as const).map((m) => (
              <Link key={m} to={'/' + m} replace state={{ from }} className={`h-10 rounded-full grid place-items-center text-sm font-semibold transition ${mode === m ? 'bg-white shadow-sm' : 'text-mute'}`}>{m === 'login' ? 'Kirish' : "Ro'yxatdan o'tish"}</Link>
            ))}
          </div>
          <h1 className="text-[28px] leading-tight font-extrabold tracking-tight">{isLogin ? 'Xush kelibsiz!' : 'Akkaunt yarating'}</h1>
          <p className="text-mute mt-1.5 mb-6 text-[15px]">{isLogin ? 'Login va parolingizni kiriting.' : 'Faqat login va parol kerak, boshqa hech narsa.'}</p>
          <form onSubmit={submit} className="space-y-3">
            <label className="block">
              <span className="label block mb-1.5 px-1">Login</span>
              <span className="relative block">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-mute"><Icon n="user" s={18} /></span>
                <input className="input !pl-11" placeholder="masalan: aziz_01" autoComplete="username" autoCapitalize="none" spellCheck={false} value={u} onChange={(e) => setU(e.target.value)} required />
              </span>
              {!isLogin && <span className="block text-xs text-mute mt-1.5 px-1">3–20 belgi: kichik lotin harflar, raqam, “_” yoki “.”</span>}
            </label>
            <label className="block">
              <span className="label block mb-1.5 px-1">Parol</span>
              <span className="relative block">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-mute"><Icon n="shield" s={18} /></span>
                <input className="input !pl-11 !pr-20" type={show ? 'text' : 'password'} placeholder={isLogin ? 'Parolingiz' : 'Kamida 6 belgi'} autoComplete={isLogin ? 'current-password' : 'new-password'} value={p} onChange={(e) => setP(e.target.value)} required />
                <button type="button" onClick={() => setShow(!show)} className="absolute right-2 top-1/2 -translate-y-1/2 h-9 px-3 rounded-full text-xs font-semibold text-mute hover:bg-white hover:text-ink">{show ? 'Yashirish' : "Ko'rsatish"}</button>
              </span>
            </label>
            {err && <p className="text-sm text-red-600 bg-red-50 rounded-2xl px-4 py-3 shake">{err}</p>}
            <button className="btn-dark w-full !mt-5" disabled={busy}>
              {busy ? <span className="size-5 rounded-full border-2 border-white border-t-transparent animate-spin" /> : <>{isLogin ? 'Kirish' : "Ro'yxatdan o'tish"}<Icon n="arrow" s={18} /></>}
            </button>
          </form>
          <p className="text-center text-sm text-mute mt-6">
            {isLogin ? "Akkauntingiz yo'qmi? " : 'Akkauntingiz bormi? '}
            <Link to={isLogin ? '/register' : '/login'} replace state={{ from }} className="text-ink font-semibold underline underline-offset-4">{isLogin ? "Ro'yxatdan o'tish" : 'Kirish'}</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
