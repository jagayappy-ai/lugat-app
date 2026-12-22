import { useState } from 'react'
import { streak, today, update, useDB, useMe } from '../lib/store'
import { Header, Icon, Sheet, Stat } from '../components/ui'

const DAYS = ['Ya', 'Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh']

export default function Stats() {
  const me = useMe()!
  const db = useDB((d) => d)
  const [goalOpen, setGoalOpen] = useState(false)
  const ids = new Set(db.decks.filter((d) => d.ownerId === me.id).map((d) => d.id))
  const words = db.words.filter((w) => ids.has(w.deckId))
  const act = db.activity[me.id] ?? {}
  const all = Object.values(act).reduce((s, x) => ({ a: s.a + x.a, c: s.c + x.c }), { a: 0, c: 0 })
  const goal = db.goals[me.id] ?? 20
  const days = [...Array(14)].map((_, k) => { const d = new Date(); d.setDate(d.getDate() - 13 + k); return { d, v: act[today(d)] ?? { a: 0, c: 0 } } })
  const max = Math.max(goal, ...days.map((x) => x.v.a))
  const hard = words.filter((w) => w.wrong > 0).sort((a, b) => b.wrong / (b.wrong + b.correct) - a.wrong / (a.wrong + a.correct) || b.wrong - a.wrong).slice(0, 6)
  const mine = db.battles.filter((b) => b.userId === me.id)

  return (
    <>
      <Header />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight mb-6">Statistika</h1>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Yodlangan" value={words.filter((w) => w.box >= 4).length} sub={`${words.length} so'zdan`} />
        <Stat label="To'g'ri javoblar" value={(all.a ? Math.round((all.c / all.a) * 100) : 0) + '%'} sub={`${all.a} ta javob`} />
        <Stat label="Ketma-ket" value={streak(act)} sub="kun" />
        <Stat label="Battle" value={mine.filter((b) => b.won).length + '/' + mine.length} sub={`reyting ${me.rating}`} />
      </div>

      <div className="card p-5 mt-3">
        <div className="flex items-center justify-between">
          <div><p className="font-bold">Kunlik faollik</p><p className="text-sm text-mute">So'nggi 14 kun · maqsad {goal}</p></div>
          <button className="btn-light !h-10 !px-4 text-sm" onClick={() => setGoalOpen(true)}>Maqsad</button>
        </div>
        <div className="relative h-36 mt-5 flex items-end gap-1.5">
          <div className="absolute inset-x-0 border-t border-dashed border-line" style={{ bottom: (goal / max) * 100 + '%' }} />
          {days.map(({ d, v }) => (
            <div key={d.toISOString()} className="flex-1 h-full flex flex-col justify-end items-center group relative">
              <span className="absolute -top-1 text-[10px] font-semibold opacity-0 group-hover:opacity-100">{v.a}</span>
              <div className={`w-full rounded-md ${v.a >= goal ? 'bg-ink' : v.a ? 'bg-ink/35' : 'bg-soft'}`} style={{ height: Math.max(4, (v.a / max) * 100) + '%' }} />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 mt-2">{days.map(({ d }) => <span key={d.toISOString()} className="flex-1 text-center text-[10px] text-mute">{DAYS[d.getDay()]}</span>)}</div>
      </div>

      <h3 className="text-lg font-bold mt-8 mb-3">Eng qiyin so'zlar</h3>
      {!hard.length ? <p className="card p-5 text-mute text-sm">Hali xato yo'q. O'ynab ko'ring — bu yerda ko'p adashgan so'zlaringiz chiqadi.</p> : (
        <div className="card divide-y divide-line">
          {hard.map((w) => (
            <div key={w.id} className="flex items-center gap-3 px-5 py-3.5">
              <div className="flex-1 min-w-0"><p className="font-semibold truncate">{w.term}</p><p className="text-sm text-mute truncate">{w.meaning}</p></div>
              <span className="text-sm font-semibold">{w.wrong} xato</span>
            </div>
          ))}
        </div>
      )}

      <Sheet open={goalOpen} onClose={() => setGoalOpen(false)} title="Kunlik maqsad">
        <p className="text-sm text-mute mb-4">Kuniga nechta javob berishni xohlaysiz?</p>
        {[10, 20, 30, 50, 100].map((g) => (
          <button key={g} onClick={() => { update((d) => { d.goals[me.id] = g }); setGoalOpen(false) }} className={`w-full flex items-center h-14 px-5 rounded-full mb-2 font-semibold ${g === goal ? 'bg-ink text-white' : 'bg-soft hover:bg-line/60'}`}>
            <span className="flex-1 text-left">{g} ta javob</span>{g === goal && <Icon n="check" s={18} w={2.4} />}
          </button>
        ))}
      </Sheet>
    </>
  )
}
