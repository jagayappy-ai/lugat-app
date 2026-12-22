import { Link, useNavigate } from 'react-router-dom'
import { logout, streak, today, useDB, useMe } from '../lib/store'
import { Flag } from '../lib/langs'
import { Empty, Icon } from '../components/ui'
import { GAMES } from './Games'

export const MODES = [
  { id: 'cards', t: 'Kartalar', d: 'Aylantirib eslang', n: 'cards' },
  { id: 'choice', t: '4 variant', d: "To'g'risini tanlang", n: 'grid' },
  { id: 'match', t: 'Juftlar', d: 'Moslab chiqing', n: 'link' },
  { id: 'write', t: 'Yozish', d: 'Tarjimani yozing', n: 'type' },
  { id: 'listen', t: 'Eshitish', d: 'Eshitib yozing', n: 'ear' },
]

export default function Home() {
  const me = useMe()!
  const db = useDB((d) => d)
  const nav = useNavigate()
  const decks = db.decks.filter((d) => d.ownerId === me.id)
  const ids = new Set(decks.map((d) => d.id))
  const words = db.words.filter((w) => ids.has(w.deckId))
  const act = db.activity
  const done = act[today()]?.a ?? 0
  const goal = me.dailyGoal
  const pct = Math.min(100, Math.round((done / goal) * 100))

  return (
    <>
      <div className="flex items-center gap-3 pt-6 pb-2">
        <div className="size-11 rounded-full bg-ink text-white grid place-items-center font-bold uppercase">{me.username[0]}</div>
        <div className="flex-1 min-w-0">
          <p className="label">Xush kelibsiz</p>
          <p className="font-bold truncate">{me.username}</p>
        </div>
        {me.role === 'admin' && <Link to="/admin" className="icon-btn md:hidden" aria-label="Admin"><Icon n="shield" /></Link>}
        <button className="icon-btn" onClick={() => { logout(); nav('/login') }} aria-label="Chiqish"><Icon n="logout" /></button>
      </div>

      <h1 className="text-[34px] leading-[1.08] font-extrabold tracking-tight mt-6">Bugun ham<br />bir qadam oldinga</h1>

      <div className="card p-6 mt-6 bg-ink text-white border-ink">
        <div className="flex items-end justify-between">
          <div>
            <p className="text-white/60 text-sm">Kunlik maqsad</p>
            <p className="text-4xl font-extrabold mt-1">{done}<span className="text-white/40 text-2xl"> / {goal}</span></p>
          </div>
          <div className="text-right">
            <p className="text-white/60 text-sm">Ketma-ket</p>
            <p className="text-2xl font-bold mt-1">{streak(act)} kun</p>
          </div>
        </div>
        <div className="h-2 rounded-full bg-white/15 mt-5 overflow-hidden"><div className="h-full bg-white rounded-full transition-all" style={{ width: pct + '%' }} /></div>
      </div>

      {words.length < 2 ? (
        <div className="mt-6"><Empty title="Birinchi lug'atni yarating" text="So'z qo'shing — keyin o'yinlar va battle ochiladi." action={<Link to="/decks" className="btn-dark">Lug'at yaratish</Link>} /></div>
      ) : (
        <>
          <div className="flex items-center justify-between mt-8 mb-3">
            <h3 className="text-lg font-bold">Mashq qilish</h3>
            <span className="label">{words.length} so'z · barcha lug'atlar</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {MODES.map((m, i) => (
              <Link key={m.id} to={`/play/${m.id}/all`} className={`card p-5 hover:border-ink/30 transition ${i === 0 ? 'col-span-2 flex items-center gap-4' : ''}`}>
                <span className="size-11 rounded-full border border-line grid place-items-center shrink-0"><Icon n={m.n} /></span>
                <div className={i === 0 ? '' : 'mt-6'}>
                  <p className="font-bold">{m.t}</p>
                  <p className="text-sm text-mute">{m.d}</p>
                </div>
              </Link>
            ))}
          </div>
        </>
      )}

      {words.length >= 2 && <>
        <div className="flex items-center justify-between mt-8 mb-3">
          <h3 className="text-lg font-bold">O'yinlar</h3>
          <span className="label">rekordlaringizni yangilang</span>
        </div>
        <div className="space-y-2">
          {GAMES.map((g) => (
            <Link key={g.id} to={`/game/${g.id}/all`} className={`card flex items-center gap-4 p-4 pr-5 hover:border-ink/30 transition ${words.length < g.min ? 'opacity-40 pointer-events-none' : ''}`}>
              <span className="size-12 rounded-2xl bg-ink text-white grid place-items-center shrink-0"><Icon n={g.n} /></span>
              <div className="flex-1 min-w-0"><p className="font-bold">{g.t}</p><p className="text-sm text-mute truncate">{g.d}</p></div>
              <span className="rotate-180 text-mute"><Icon n="back" s={18} /></span>
            </Link>
          ))}
        </div>
      </>}

      {decks.length > 0 && <>
        <div className="flex items-center justify-between mt-8 mb-3">
          <h3 className="text-lg font-bold">Lug'atlarim</h3>
          <Link to="/decks" className="text-sm font-semibold">Hammasi</Link>
        </div>
        <div className="space-y-2">
          {decks.slice(0, 3).map((d) => (
            <Link key={d.id} to={`/decks/${d.id}`} className="card flex items-center gap-3 p-3 pr-5">
              <Flag code={d.src} size={44} />
              <span className="flex-1 font-semibold truncate">{d.name}</span>
              <span className="text-sm text-mute">{db.words.filter((w) => w.deckId === d.id).length}</span>
            </Link>
          ))}
        </div>
      </>}
    </>
  )
}
