import { useState } from 'react'
import { update, useDB, useMe } from '../lib/store'
import { Flag } from '../lib/langs'
import { Header, Icon, Sheet, Stat } from '../components/ui'

export default function Admin() {
  const me = useMe()!
  const db = useDB((d) => d)
  const [q, setQ] = useState('')
  const [view, setView] = useState<string | null>(null)
  const users = db.users.filter((u) => u.username.includes(q.trim().toLowerCase()))
  const vu = db.users.find((u) => u.id === view)
  const vDecks = db.decks.filter((d) => d.ownerId === view)

  return (
    <>
      <Header back="/" />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight">Admin panel</h1>
      <p className="text-mute mt-1 mb-6">1-bosqich: namunaviy ma'lumotlar bilan.</p>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Foydalanuvchi" value={db.users.length} />
        <Stat label="So'zlar" value={db.words.length} />
        <Stat label="Battle" value={db.battles.length} />
      </div>

      <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mt-6 mb-3">
        <Icon n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Login bo'yicha qidirish" className="bg-transparent outline-none flex-1 text-ink" />
      </label>
      <div className="card divide-y divide-line">
        {users.map((u) => {
          const nd = db.decks.filter((d) => d.ownerId === u.id).length
          return (
            <div key={u.id} className="flex items-center gap-3 px-4 py-3">
              <span className={`size-10 rounded-full grid place-items-center font-bold uppercase ${u.blocked ? 'bg-soft text-mute' : 'bg-ink text-white'}`}>{u.username[0]}</span>
              <button className="flex-1 min-w-0 text-left" onClick={() => setView(u.id)}>
                <p className="font-semibold truncate">{u.username} {u.role === 'admin' && <span className="text-[11px] font-bold bg-soft rounded-full px-2 py-0.5 ml-1">admin</span>}{u.blocked && <span className="text-[11px] font-bold bg-red-50 text-red-600 rounded-full px-2 py-0.5 ml-1">bloklangan</span>}</p>
                <p className="text-xs text-mute">{nd} lug'at · {new Date(u.createdAt).toLocaleDateString('uz')}</p>
              </button>
              {u.id !== me.id && u.role !== 'admin' && (
                <button className={`h-9 px-4 rounded-full text-sm font-semibold ${u.blocked ? 'bg-ink text-white' : 'border border-line hover:bg-soft'}`} onClick={() => update((d) => { const x = d.users.find((y) => y.id === u.id)!; x.blocked = !x.blocked })}>
                  {u.blocked ? 'Ochish' : 'Bloklash'}
                </button>
              )}
            </div>
          )
        })}
        {!users.length && <p className="p-5 text-mute text-sm">Topilmadi</p>}
      </div>

      <Sheet open={!!vu} onClose={() => setView(null)} title={vu?.username ?? ''}>
        {!vDecks.length && <p className="text-mute text-center py-6">Lug'atlar yo'q</p>}
        {vDecks.map((d) => {
          const ws = db.words.filter((w) => w.deckId === d.id)
          return (
            <div key={d.id} className="rounded-3xl bg-soft/70 p-4 mb-3">
              <div className="flex items-center gap-3">
                <Flag code={d.src} size={36} />
                <p className="flex-1 font-semibold truncate">{d.name}</p>
                <button className="h-9 px-4 rounded-full text-sm font-semibold bg-white border border-line text-red-600" onClick={() => confirm(`“${d.name}” o'chirilsinmi?`) && update((x) => { x.decks = x.decks.filter((y) => y.id !== d.id); x.words = x.words.filter((w) => w.deckId !== d.id) })}>O'chirish</button>
              </div>
              <div className="mt-3 space-y-1">
                {ws.map((w) => (
                  <div key={w.id} className="flex items-center gap-2 text-sm bg-white rounded-full pl-4 pr-1 py-1">
                    <span className="flex-1 truncate"><b>{w.term}</b> <span className="text-mute">— {w.meaning}</span></span>
                    <button className="size-8 rounded-full grid place-items-center hover:bg-soft" onClick={() => update((x) => { x.words = x.words.filter((y) => y.id !== w.id) })} aria-label="O'chirish"><Icon n="trash" s={15} /></button>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </Sheet>
    </>
  )
}
