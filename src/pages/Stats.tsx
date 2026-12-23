import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { setGoal, streak, today, useDB, useMe } from '../lib/store'
import { Flag, speak } from '../lib/langs'
import { Header, Icon, Sheet } from '../components/ui'

const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']
// Daraja: to'g'ri javoblar soniga qarab (har daraja oldingisidan ko'proq talab qiladi)
const levelOf = (xp: number) => { const l = Math.floor(Math.sqrt(xp / 10)) + 1; const from = (l - 1) ** 2 * 10, to = l ** 2 * 10; return { l, p: (xp - from) / (to - from), left: to - xp } }

function Ring({ v, size = 132 }: { v: number; size?: number }) {
  const r = size / 2 - 9, c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} className="-rotate-90 shrink-0">
      <circle cx={size / 2} cy={size / 2} r={r} stroke="rgba(255,255,255,.15)" strokeWidth="12" fill="none" />
      <circle cx={size / 2} cy={size / 2} r={r} stroke="#fff" strokeWidth="12" fill="none" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - v)} style={{ transition: 'stroke-dashoffset .8s ease' }} />
    </svg>
  )
}

export default function Stats() {
  const me = useMe()!
  const db = useDB((d) => d)
  const [goalOpen, setGoalOpen] = useState(false)
  const decks = db.decks.filter((d) => d.ownerId === me.id)
  const ids = new Set(decks.map((d) => d.id))
  const words = db.words.filter((w) => ids.has(w.deckId))
  const act = db.activity
  const all = Object.values(act).reduce((s, x) => ({ a: s.a + x.a, c: s.c + x.c }), { a: 0, c: 0 })
  const acc = all.a ? all.c / all.a : 0
  const goal = me.dailyGoal
  const lvl = levelOf(all.c)
  const days = [...Array(14)].map((_, k) => { const d = new Date(); d.setDate(d.getDate() - 13 + k); return { d, v: act[today(d)] ?? { a: 0, c: 0 } } })
  const max = Math.max(goal, ...days.map((x) => x.v.a))
  const week = days.slice(7).reduce((s, x) => s + x.v.a, 0), prevWeek = days.slice(0, 7).reduce((s, x) => s + x.v.a, 0)
  // 12 haftalik faollik xaritasi (dushanbadan boshlanadi)
  const start = new Date(); start.setDate(start.getDate() - 83 - ((start.getDay() + 6) % 7))
  const heat = [...Array(84 + ((new Date().getDay() + 6) % 7) + 1)].map((_, k) => { const d = new Date(start); d.setDate(start.getDate() + k); return { d, a: act[today(d)]?.a ?? 0 } })
  const activeDays = Object.values(act).filter((x) => x.a > 0).length
  const fresh = words.filter((w) => w.box === 0).length, learning = words.filter((w) => w.box > 0 && w.box < 4).length, learned = words.filter((w) => w.box >= 4).length
  const hard = words.filter((w) => w.wrong > 0).sort((a, b) => b.wrong / (b.wrong + b.correct) - a.wrong / (a.wrong + a.correct) || b.wrong - a.wrong).slice(0, 6)
  const langOf = Object.fromEntries(decks.map((d) => [d.id, d.src]))
  const bt = db.battles, wins = bt.filter((b) => b.won).length, losses = bt.filter((b) => b.won === false).length

  return (
    <div className="lg:max-w-3xl">
      <Header />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight mb-5">Statistika</h1>

      {/* Daraja va aniqlik */}
      <div className="card bg-ink text-white border-ink p-6 sm:p-7 rise">
        <div className="flex items-center gap-6">
          <div className="relative">
            <Ring v={acc} />
            <div className="absolute inset-0 grid place-items-center text-center"><div><p className="text-3xl font-extrabold">{Math.round(acc * 100)}%</p><p className="text-[11px] text-white/55">aniqlik</p></div></div>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white/55 text-sm">Darajangiz</p>
            <p className="text-5xl font-extrabold tracking-tight">{lvl.l}</p>
            <div className="h-2 rounded-full bg-white/15 mt-3 overflow-hidden"><div className="h-full bg-white rounded-full" style={{ width: lvl.p * 100 + '%' }} /></div>
            <p className="text-white/55 text-xs mt-2">Keyingi darajagacha {lvl.left} ta to'g'ri javob</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-6">
          <Dark l="Jami javob" v={all.a} />
          <Dark l="To'g'ri" v={all.c} />
          <Dark l="Faol kunlar" v={activeDays} />
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-3">
        <Tile l="Ketma-ket" v={streak(act)} s="kun" />
        <Tile l="Bu hafta" v={week} s={prevWeek ? `${week >= prevWeek ? '↑' : '↓'} ${Math.abs(Math.round(((week - prevWeek) / prevWeek) * 100))}% o'tgan haftaga` : 'javob'} />
        <Tile l="Yodlangan" v={learned} s={`${words.length} so'zdan`} />
        <Tile l="Battle" v={`${wins}–${losses}`} s={`reyting ${me.rating}`} />
      </div>

      {/* So'zlar holati */}
      <div className="card p-6 mt-3">
        <p className="font-bold">So'zlar holati</p>
        <p className="text-sm text-mute">Har to'g'ri javob so'zni bir pog'ona yuqoriga ko'taradi</p>
        <div className="flex h-4 rounded-full overflow-hidden mt-5 bg-soft gap-0.5">
          {words.length > 0 && <>
            <div className="bg-ink" style={{ width: (learned / words.length) * 100 + '%' }} />
            <div className="bg-ink/40" style={{ width: (learning / words.length) * 100 + '%' }} />
            <div className="bg-line" style={{ width: (fresh / words.length) * 100 + '%' }} />
          </>}
        </div>
        <div className="grid grid-cols-3 gap-2 mt-4">
          {[['bg-ink', 'Yodlangan', learned], ['bg-ink/40', "O'rganilmoqda", learning], ['bg-line', 'Yangi', fresh]].map(([c, l, v]) => (
            <div key={l as string} className="flex items-start gap-2"><span className={`size-3 rounded-full mt-1 shrink-0 ${c}`} /><div><p className="text-xl font-extrabold leading-tight">{v}</p><p className="text-xs text-mute">{l}</p></div></div>
          ))}
        </div>
      </div>

      {/* Kunlik faollik */}
      <div className="card p-6 mt-3">
        <div className="flex items-center justify-between">
          <div><p className="font-bold">Kunlik faollik</p><p className="text-sm text-mute">So'nggi 14 kun · maqsad {goal} ta javob</p></div>
          <button className="btn-light !h-10 !px-4 text-sm" onClick={() => setGoalOpen(true)}><Icon n="edit" s={14} />Maqsad</button>
        </div>
        <div className="relative h-44 mt-6 flex items-end gap-1.5">
          <div className="absolute inset-x-0 border-t-2 border-dashed border-line" style={{ bottom: (goal / max) * 100 + '%' }}><span className="absolute right-0 -top-5 text-[10px] font-semibold text-mute">maqsad</span></div>
          {days.map(({ d, v }, k) => {
            const isToday = k === 13
            return (
              <div key={d.toISOString()} className="flex-1 h-full flex flex-col justify-end items-center group relative">
                {v.a > 0 && <span className="text-[10px] font-bold mb-1 tabular-nums">{v.a}</span>}
                <div className={`w-full rounded-lg transition-all ${v.a >= goal ? 'bg-ink' : v.a ? 'bg-ink/35' : 'bg-soft'} ${isToday ? 'ring-2 ring-offset-2 ring-ink' : ''}`} style={{ height: Math.max(4, (v.a / max) * 88) + '%' }} title={`${v.a} javob, ${v.c} to'g'ri`} />
              </div>
            )
          })}
        </div>
        <div className="flex gap-1.5 mt-3">{days.map(({ d }, k) => <span key={d.toISOString()} className={`flex-1 text-center text-[10px] ${k === 13 ? 'font-bold' : 'text-mute'}`}>{k === 13 ? 'Bugun' : DAYS[d.getDay()]}</span>)}</div>
      </div>

      {/* 12 haftalik xarita */}
      <div className="card p-6 mt-3">
        <p className="font-bold">12 haftalik xarita</p>
        <p className="text-sm text-mute mb-4">Har katak bir kun. Qanchalik to'q bo'lsa, shuncha ko'p mashq</p>
        <div className="grid grid-flow-col grid-rows-7 gap-1 overflow-x-auto no-scrollbar">
          {heat.map(({ d, a }) => (
            <span key={d.toISOString()} title={`${d.getDate()}.${d.getMonth() + 1}: ${a} javob`} className={`size-full aspect-square min-w-3 rounded-[4px] ${a === 0 ? 'bg-soft' : a < goal / 2 ? 'bg-ink/25' : a < goal ? 'bg-ink/55' : 'bg-ink'}`} />
          ))}
        </div>
        <div className="flex items-center justify-end gap-1.5 mt-3 text-[11px] text-mute">Kam {['bg-soft', 'bg-ink/25', 'bg-ink/55', 'bg-ink'].map((c) => <span key={c} className={`size-3 rounded-[3px] ${c}`} />)} Ko'p</div>
      </div>

      {/* Eng qiyin so'zlar */}
      <div className="flex items-end justify-between mt-8 mb-3">
        <div><h3 className="text-xl font-extrabold">Eng qiyin so'zlar</h3><p className="text-sm text-mute">Ko'p adashgan so'zlaringiz</p></div>
        {hard.length > 0 && <Link to="/play/write/all" className="btn-dark !h-10 !px-4 text-sm">Mashq qilish</Link>}
      </div>
      {!hard.length ? <p className="card p-6 text-mute text-sm">Hali xato yo'q. O'ynab ko'ring, bu yerda ko'p adashgan so'zlaringiz chiqadi.</p> : (
        <div className="card divide-y divide-line">
          {hard.map((w, i) => {
            const rate = w.wrong / (w.wrong + w.correct)
            return (
              <div key={w.id} className="flex items-center gap-3 px-4 py-3.5">
                <span className="size-8 rounded-full bg-soft grid place-items-center text-xs font-bold shrink-0">{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="font-semibold truncate">{w.term} <span className="text-mute font-normal">· {w.meaning}</span></p>
                  <div className="flex items-center gap-2 mt-1.5"><div className="flex-1 h-1.5 rounded-full bg-soft overflow-hidden"><div className="h-full bg-red-500 rounded-full" style={{ width: rate * 100 + '%' }} /></div><span className="text-xs text-mute tabular-nums w-16 text-right">{w.wrong} xato</span></div>
                </div>
                <button className="size-10 rounded-full grid place-items-center hover:bg-soft shrink-0" onClick={() => speak(w.term, langOf[w.deckId])} aria-label="Talaffuz"><Icon n="sound" s={18} /></button>
              </div>
            )
          })}
        </div>
      )}

      {/* Lug'atlar bo'yicha */}
      {decks.length > 0 && <>
        <h3 className="text-xl font-extrabold mt-8 mb-3">Lug'atlar bo'yicha</h3>
        <div className="grid sm:grid-cols-2 gap-3">
          {decks.map((d) => {
            const ws = words.filter((w) => w.deckId === d.id)
            const p = ws.length ? Math.round((ws.filter((w) => w.box >= 4).length / ws.length) * 100) : 0
            return (
              <Link key={d.id} to={`/decks/${d.id}`} className="card p-4 flex items-center gap-3 hover:border-ink/40 transition">
                <Flag code={d.src} size={40} />
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between gap-2"><span className="font-bold truncate">{d.name}</span><span className="text-sm font-bold">{p}%</span></div>
                  <div className="h-1.5 rounded-full bg-soft mt-2 overflow-hidden"><div className="h-full bg-ink rounded-full" style={{ width: p + '%' }} /></div>
                  <p className="text-xs text-mute mt-1">{ws.length} so'z</p>
                </div>
              </Link>
            )
          })}
        </div>
      </>}

      <Sheet open={goalOpen} onClose={() => setGoalOpen(false)} title="Kunlik maqsad">
        <p className="text-sm text-mute mb-4">Bu cheklov emas, kuniga nechta javob berishni maqsad qilishingiz.</p>
        <div className="grid grid-cols-2 gap-2">
          {[10, 20, 50, 100, 200, 500].map((g) => (
            <button key={g} onClick={() => { setGoal(g).catch((x) => alert(x.message)); setGoalOpen(false) }} className={`h-13 rounded-full font-semibold ${g === goal ? 'bg-ink text-white' : 'bg-soft hover:bg-line'}`}>{g} ta javob</button>
          ))}
        </div>
      </Sheet>
    </div>
  )
}

const Dark = ({ l, v }: { l: string; v: ReactNode }) => <div className="rounded-2xl bg-white/10 px-4 py-3"><p className="text-white/55 text-xs">{l}</p><p className="text-xl font-extrabold tabular-nums">{v}</p></div>
const Tile = ({ l, v, s }: { l: string; v: ReactNode; s: string }) => (
  <div className="card p-5">
    <p className="label">{l}</p>
    <p className="text-3xl font-extrabold tracking-tight mt-1 leading-none tabular-nums">{v}</p>
    <p className="text-xs text-mute mt-1.5">{s}</p>
  </div>
)
