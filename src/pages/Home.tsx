import { useState, type ReactNode } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addWords, createDeck, logout, setGoal, streak, today, useDB, useMe } from '../lib/store'
import { Flag } from '../lib/langs'
import { STARTER } from '../lib/starter'
import { Icon, Sheet } from '../components/ui'
import { GAMES } from './Games'

export const MODES = [
  { id: 'cards', t: 'Kartalar', d: 'Aylantirib eslang', n: 'cards' },
  { id: 'choice', t: '4 variant', d: "To'g'risini tanlang", n: 'grid' },
  { id: 'match', t: 'Juftlar', d: 'Moslab chiqing', n: 'link' },
  { id: 'write', t: 'Yozish', d: 'Tarjimani yozing', n: 'type' },
  { id: 'listen', t: 'Eshitish', d: 'Eshitib yozing', n: 'ear' },
]
const best = (uid: string, g: string) => { try { return Number(localStorage.getItem(`lugat:best:${uid}:${g}`)) || 0 } catch { return 0 } }

export default function Home() {
  const me = useMe()!
  const db = useDB((d) => d)
  const nav = useNavigate()
  const [goalOpen, setGoalOpen] = useState(false)
  const [busy, setBusy] = useState('')
  const [err, setErr] = useState('')
  const decks = db.decks.filter((d) => d.ownerId === me.id)
  const ids = new Set(decks.map((d) => d.id))
  const words = db.words.filter((w) => ids.has(w.deckId))
  const learned = words.filter((w) => w.box >= 4).length
  const act = db.activity
  const done = act[today()]?.a ?? 0
  const goal = me.dailyGoal
  const pct = Math.min(100, Math.round((done / goal) * 100))
  const ready = words.length >= 4
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Xayrli tong' : hour < 18 ? 'Xayrli kun' : 'Xayrli kech'

  async function addStarter(s: (typeof STARTER)[number]) {
    setBusy(s.id); setErr('')
    try {
      const id = await createDeck(s.name, s.src, 'uz')
      await addWords(id, s.words)
    } catch (e) { setErr((e as Error).message) }
    setBusy('')
  }

  return (
    <div className="lg:max-w-3xl">
      <div className="flex items-center gap-3 pt-6">
        <div className="size-12 rounded-2xl bg-ink text-white grid place-items-center text-lg font-extrabold uppercase">{me.username[0]}</div>
        <div className="flex-1 min-w-0">
          <p className="label">{hello}</p>
          <p className="font-bold text-lg truncate leading-tight">{me.username}</p>
        </div>
        <div className="hidden sm:flex items-center gap-2 h-11 px-4 rounded-full bg-white border border-line text-sm font-semibold" title="Battle reytingi"><Icon n="bolt" s={16} /> {me.rating}</div>
        {me.role === 'admin' && <Link to="/admin" className="icon-btn md:hidden" aria-label="Admin"><Icon n="shield" /></Link>}
        <button className="icon-btn" onClick={() => { logout(); nav('/login') }} aria-label="Chiqish" title="Chiqish"><Icon n="logout" /></button>
      </div>

      <div className="grid lg:grid-cols-5 gap-3 mt-6">
        <div className="lg:col-span-3 card bg-ink text-white border-ink p-6 sm:p-7 flex flex-col">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-white/55 text-sm font-medium">Bugungi mashq</p>
              <p className="text-5xl font-extrabold tracking-tight mt-2">{done}<span className="text-white/35 text-3xl"> / {goal}</span></p>
              <p className="text-white/55 text-sm mt-2">{done >= goal ? 'Maqsad bajarildi! Xohlagancha davom eting.' : `Maqsadgacha yana ${goal - done} ta javob`}</p>
            </div>
            <button onClick={() => setGoalOpen(true)} className="h-9 px-3.5 rounded-full bg-white/10 hover:bg-white/20 text-sm font-semibold flex items-center gap-1.5 shrink-0"><Icon n="edit" s={14} /> Maqsad</button>
          </div>
          <div className="h-2.5 rounded-full bg-white/15 mt-6 overflow-hidden"><div className="h-full bg-white rounded-full transition-all" style={{ width: pct + '%' }} /></div>
          {ready && <Link to="/play/choice/all" className="mt-6 h-13 rounded-full bg-white text-ink font-bold grid place-items-center hover:bg-white/90">Mashqni boshlash</Link>}
        </div>
        <div className="lg:col-span-2 grid grid-cols-3 lg:grid-cols-1 gap-3">
          <Tile label="Ketma-ket" value={`${streak(act)} kun`} />
          <Tile label="So'zlar" value={words.length} />
          <Tile label="Yodlangan" value={learned} />
        </div>
      </div>

      {!ready && (
        <section className="mt-8">
          <h3 className="text-xl font-extrabold">Boshlash uchun lug'at tanlang</h3>
          <p className="text-mute text-sm mt-1">Bir bosishda qo'shiladi va barcha o'yinlar darhol ochiladi. Keyin o'z so'zlaringizni ham qo'shasiz.</p>
          <div className="grid sm:grid-cols-2 gap-3 mt-4">
            {STARTER.map((s) => (
              <button key={s.id} disabled={!!busy} onClick={() => addStarter(s)} className="card p-4 flex items-center gap-3 text-left hover:border-ink/40 transition disabled:opacity-60">
                <Flag code={s.src} size={48} />
                <div className="flex-1 min-w-0"><p className="font-bold leading-tight">{s.name}</p><p className="text-sm text-mute mt-0.5 truncate">{s.words.slice(0, 4).map((w) => w.term).join(', ')}…</p></div>
                {busy === s.id ? <span className="size-5 rounded-full border-2 border-ink border-t-transparent animate-spin" /> : <span className="size-9 rounded-full bg-ink text-white grid place-items-center shrink-0"><Icon n="plus" s={16} /></span>}
              </button>
            ))}
          </div>
          {err && <p className="text-sm text-red-600 mt-3">{err}</p>}
          <Link to="/decks" className="btn-light w-full mt-3">O'zim lug'at yarataman</Link>
        </section>
      )}

      <section className="mt-9">
        <h3 className="text-xl font-extrabold">O'yinlar</h3>
        <p className="text-mute text-sm mb-3">Rekord qo'ying, so'zlar o'z-o'zidan yodlanadi</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <Link to="/battle" className="col-span-2 sm:col-span-3 card bg-ink text-white border-ink p-5 flex items-center gap-4 hover:bg-black">
            <span className="size-14 rounded-2xl bg-white text-ink grid place-items-center shrink-0"><Icon n="bolt" s={26} w={2.2} /></span>
            <div className="flex-1 min-w-0"><p className="font-extrabold text-lg">Battle: do'st bilan bellashuv</p><p className="text-white/60 text-sm">Kod yuboring, bir xil savollar, kim tezroq. Reyting: {me.rating}</p></div>
            <Icon n="arrow" />
          </Link>
          {GAMES.map((g) => {
            const lock = words.length < g.min
            const b = best(me.id, g.id)
            return (
              <Link key={g.id} to={lock ? '#' : `/game/${g.id}/all`} onClick={(e) => lock && e.preventDefault()} className={`card p-5 flex flex-col hover:border-ink/40 transition ${lock ? 'opacity-45 cursor-not-allowed' : ''}`}>
                <span className="size-12 rounded-2xl bg-soft grid place-items-center"><Icon n={g.n} s={22} /></span>
                <p className="font-bold mt-5">{g.t}</p>
                <p className="text-sm text-mute leading-snug">{g.d}</p>
                <p className="text-xs font-semibold mt-3">{lock ? `Avval lug'at qo'shing` : b ? `Rekord: ${b}` : "Hali o'ynalmagan"}</p>
              </Link>
            )
          })}
        </div>
      </section>

      <section className="mt-9">
        <h3 className="text-xl font-extrabold">Mashq turlari</h3>
        <p className="text-mute text-sm mb-3">Barcha lug'atlaringizdan, qiyin so'zlar ko'proq chiqadi</p>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {MODES.map((m) => (
            <Link key={m.id} to={ready ? `/play/${m.id}/all` : '#'} onClick={(e) => !ready && e.preventDefault()} className={`card p-4 hover:border-ink/40 transition ${!ready ? 'opacity-45 cursor-not-allowed' : ''}`}>
              <span className="size-10 rounded-full border border-line grid place-items-center"><Icon n={m.n} s={18} /></span>
              <p className="font-bold mt-4 text-[15px]">{m.t}</p>
              <p className="text-xs text-mute">{m.d}</p>
            </Link>
          ))}
        </div>
      </section>

      {decks.length > 0 && (
        <section className="mt-9">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-xl font-extrabold">Lug'atlarim</h3>
            <Link to="/decks" className="text-sm font-semibold">Hammasi →</Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            {decks.slice(0, 4).map((d) => {
              const ws = db.words.filter((w) => w.deckId === d.id)
              const p = ws.length ? Math.round((ws.filter((w) => w.box >= 4).length / ws.length) * 100) : 0
              return (
                <Link key={d.id} to={`/decks/${d.id}`} className="card p-4 hover:border-ink/40 transition">
                  <div className="flex items-center gap-3">
                    <Flag code={d.src} size={40} />
                    <span className="flex-1 font-bold truncate">{d.name}</span>
                    <span className="text-sm text-mute shrink-0">{ws.length} so'z</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-soft mt-4 overflow-hidden"><div className="h-full bg-ink rounded-full" style={{ width: p + '%' }} /></div>
                  <p className="text-xs text-mute mt-1.5">{p}% yodlangan</p>
                </Link>
              )
            })}
          </div>
        </section>
      )}

      <Sheet open={goalOpen} onClose={() => setGoalOpen(false)} title="Kunlik maqsad">
        <p className="text-sm text-mute mb-4">Bu cheklov emas, kuniga nechta javob berishni maqsad qilishingiz. Maqsaddan keyin ham xohlagancha mashq qilish mumkin.</p>
        <div className="grid grid-cols-2 gap-2">
          {[10, 20, 50, 100, 200, 500].map((g) => (
            <button key={g} onClick={async () => { await setGoal(g); setGoalOpen(false) }} className={`h-13 rounded-full font-semibold ${g === goal ? 'bg-ink text-white' : 'bg-soft hover:bg-line'}`}>{g} ta javob</button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

function Tile({ label, value }: { label: string; value: ReactNode }) {
  return (
    <div className="card p-4 sm:p-5 flex flex-col justify-between">
      <p className="label">{label}</p>
      <p className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-2">{value}</p>
    </div>
  )
}
