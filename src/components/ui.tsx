import { useEffect, useState, type ReactNode } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import { Flag, LANGS } from '../lib/langs'

const P: Record<string, string> = {
  back: 'M15 18l-6-6 6-6',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.5-3.5',
  sound: 'M4 9v6h4l5 4V5L8 9H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  edit: 'M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13',
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4v-9z',
  book: 'M5 4h10a4 4 0 0 1 4 4v12H9a4 4 0 0 1-4-4V4zM5 16a4 4 0 0 1 4-4h10',
  bolt: 'M13 3L5 14h6l-1 7 8-11h-6l1-7z',
  chart: 'M5 20V10M12 20V4M19 20v-7',
  swap: 'M7 7h12l-3-3M17 17H5l3 3',
  chevron: 'M6 9l6 6 6-6',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  logout: 'M15 4h4v16h-4M10 8l-4 4 4 4M6 12h10',
  shield: 'M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z',
  copy: 'M8 8h11v11H8zM5 15V5h10',
  cards: 'M7 4h10a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM9 12h6',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  type: 'M4 7V5h16v2M9 19h6M12 5v14',
  ear: 'M7 10a5 5 0 1 1 10 0c0 3-3 4-3 7a3 3 0 0 1-6 0M10 10a2 2 0 1 1 4 0',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 20a8 8 0 0 1 16 0',
}
export function Icon({ n, s = 20, w = 1.8 }: { n: keyof typeof P | string; s?: number; w?: number }) {
  return <svg width={s} height={s} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"><path d={P[n]} /></svg>
}

export function Header({ title, back, right }: { title?: string; back?: boolean | string; right?: ReactNode }) {
  const nav = useNavigate()
  return (
    <div className="flex items-center gap-3 pt-5 pb-3 min-h-16">
      {back && <button className="icon-btn" onClick={() => (typeof back === 'string' ? nav(back) : nav(-1))} aria-label="Orqaga"><Icon n="back" /></button>}
      {title && <h2 className="text-lg font-bold flex-1 truncate">{title}</h2>}
      {!title && <div className="flex-1" />}
      {right}
    </div>
  )
}

export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative w-full sm:max-w-md bg-white rounded-t-[32px] sm:rounded-[32px] max-h-[88dvh] flex flex-col pb-[env(safe-area-inset-bottom)] animate-[up_.22s_ease-out]">
        <div className="mx-auto mt-2.5 h-1.5 w-11 rounded-full bg-line sm:hidden" />
        <div className="flex items-center px-6 pt-4 pb-3">
          <div className="size-11" />
          <h3 className="flex-1 text-center text-base font-bold">{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Yopish"><Icon n="close" s={18} /></button>
        </div>
        <div className="overflow-y-auto px-6 pb-6">{children}</div>
      </div>
      <style>{'@keyframes up{from{transform:translateY(40px);opacity:0}}'}</style>
    </div>
  )
}

export function Check({ on }: { on: boolean }) {
  return on
    ? <span className="size-6 rounded-full bg-white text-ink grid place-items-center"><Icon n="check" s={14} w={2.6} /></span>
    : <span className="size-6 rounded-full border-[1.5px] border-line text-line grid place-items-center"><Icon n="check" s={12} w={2.4} /></span>
}

export function LangSheet({ open, onClose, value, onPick, title, recent = [] }: { open: boolean; onClose: () => void; value: string; onPick: (c: string) => void; title: string; recent?: string[] }) {
  const [q, setQ] = useState('')
  const list = LANGS.filter((l) => l.name.toLowerCase().includes(q.toLowerCase()))
  const Row = ({ code, name }: { code: string; name: string }) => {
    const on = code === value
    return (
      <button onClick={() => { onPick(code); onClose() }} className={`w-full flex items-center gap-3 rounded-full pr-3 mb-2 transition ${on ? 'bg-ink text-white' : 'bg-soft/70 hover:bg-soft'}`}>
        <Flag code={code} size={44} />
        <span className="flex-1 text-left text-[15px] font-medium">{name}</span>
        <Check on={on} />
      </button>
    )
  }
  return (
    <Sheet open={open} onClose={onClose} title={title}>
      <label className="flex items-center gap-2 h-12 rounded-full bg-soft px-4 text-mute mb-5">
        <Icon n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tilni qidirish" className="bg-transparent outline-none flex-1 text-ink text-[15px]" />
      </label>
      {!q && recent.length > 0 && <>
        <p className="label mb-2">Yaqinda ishlatilgan</p>
        {recent.map((c) => <Row key={c} code={c} name={LANGS.find((l) => l.code === c)?.name ?? c} />)}
        <p className="label mt-4 mb-2">Barcha tillar</p>
      </>}
      {list.map((l) => <Row key={l.code} code={l.code} name={l.name} />)}
      {!list.length && <p className="text-mute text-center py-6">Topilmadi</p>}
    </Sheet>
  )
}

export function Empty({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="card p-8 text-center">
      <p className="text-lg font-bold">{title}</p>
      <p className="text-mute text-sm mt-1.5 mb-5">{text}</p>
      {action}
    </div>
  )
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <div className="card p-5">
      <p className="label">{label}</p>
      <p className="text-[28px] font-extrabold tracking-tight mt-1 leading-none">{value}</p>
      {sub && <p className="text-xs text-mute mt-1.5">{sub}</p>}
    </div>
  )
}

const TABS = [
  { to: '/', n: 'home', t: 'Bosh' },
  { to: '/decks', n: 'book', t: "Lug'atlar" },
  { to: '/battle', n: 'bolt', t: 'Battle' },
  { to: '/stats', n: 'chart', t: 'Statistika' },
]
export function Shell({ children, admin }: { children: ReactNode; admin?: boolean }) {
  return (
    <div className="min-h-dvh md:flex md:justify-center">
      <aside className="hidden md:flex flex-col gap-1 w-60 shrink-0 p-6 sticky top-0 h-dvh">
        <p className="text-xl font-extrabold px-3 mb-6">Lug'at</p>
        {TABS.map((t) => (
          <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `flex items-center gap-3 h-12 px-4 rounded-full font-medium ${isActive ? 'bg-ink text-white' : 'hover:bg-soft'}`}>
            <Icon n={t.n} /> {t.t}
          </NavLink>
        ))}
        {admin && <NavLink to="/admin" className={({ isActive }) => `flex items-center gap-3 h-12 px-4 rounded-full font-medium ${isActive ? 'bg-ink text-white' : 'hover:bg-soft'}`}><Icon n="shield" /> Admin</NavLink>}
      </aside>
      <main className="w-full md:max-w-xl lg:max-w-3xl px-4 sm:px-6 pb-28 md:pb-10">{children}</main>
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur border-t border-line pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-4 max-w-xl mx-auto">
          {TABS.map((t) => (
            <NavLink key={t.to} to={t.to} end={t.to === '/'} className={({ isActive }) => `flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${isActive ? 'text-ink' : 'text-mute'}`}>
              {({ isActive }) => <><span className={`px-4 py-1 rounded-full ${isActive ? 'bg-ink text-white' : ''}`}><Icon n={t.n} s={19} /></span>{t.t}</>}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  )
}
