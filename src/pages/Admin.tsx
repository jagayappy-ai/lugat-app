import { useCallback, useEffect, useState } from 'react'
import { mapDeck, mapUser, mapWord, supa, useMe, type Deck, type User, type Word } from '../lib/store'
import { Flag } from '../lib/langs'
import { Header, Icon, Sheet, Stat } from '../components/ui'

export default function Admin() {
  const me = useMe()!
  const [users, setUsers] = useState<User[]>([])
  const [counts, setCounts] = useState<Record<string, number>>({})
  const [deckCount, setDeckCount] = useState<Record<string, number>>({})
  const [q, setQ] = useState('')
  const [view, setView] = useState<User | null>(null)
  const [vDecks, setVDecks] = useState<Deck[]>([])
  const [vWords, setVWords] = useState<Word[]>([])

  const load = useCallback(async () => {
    const [u, s, d] = await Promise.all([
      supa.from('profiles').select('*').order('created_at', { ascending: false }),
      supa.rpc('admin_stats'),
      supa.from('decks').select('owner_id'),
    ])
    setUsers((u.data ?? []).map(mapUser))
    setCounts(s.data ?? {})
    const dc: Record<string, number> = {}
    ;(d.data ?? []).forEach((x) => { dc[x.owner_id] = (dc[x.owner_id] ?? 0) + 1 })
    setDeckCount(dc)
  }, [])
  useEffect(() => { load() }, [load])

  async function open(u: User) {
    setView(u)
    const [d, w] = await Promise.all([supa.from('decks').select('*').eq('owner_id', u.id), supa.from('words').select('*').eq('owner_id', u.id)])
    setVDecks((d.data ?? []).map(mapDeck)); setVWords((w.data ?? []).map(mapWord))
  }
  async function toggle(u: User) {
    const r = await supa.rpc('admin_set_blocked', { p_user: u.id, p_blocked: !u.blocked })
    if (r.error) return alert(r.error.message)
    load()
  }
  async function delDeck(d: Deck) {
    if (!confirm(`“${d.name}” o'chirilsinmi?`)) return
    const r = await supa.from('decks').delete().eq('id', d.id)
    if (r.error) return alert(r.error.message)
    setVDecks((x) => x.filter((y) => y.id !== d.id)); load()
  }
  async function delWord(w: Word) {
    const r = await supa.from('words').delete().eq('id', w.id)
    if (r.error) return alert(r.error.message)
    setVWords((x) => x.filter((y) => y.id !== w.id)); load()
  }

  const shown = users.filter((u) => u.username.includes(q.trim().toLowerCase()))
  return (
    <>
      <Header back="/" />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight mb-6">Admin panel</h1>
      <div className="grid grid-cols-3 gap-2.5">
        <Stat label="Foydalanuvchi" value={counts.users ?? '…'} />
        <Stat label="So'zlar" value={counts.words ?? '…'} />
        <Stat label="Battle" value={counts.battles ?? '…'} />
      </div>

      <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mt-6 mb-3">
        <Icon n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Login bo'yicha qidirish" className="bg-transparent outline-none flex-1 text-ink" />
      </label>
      <div className="card divide-y divide-line">
        {shown.map((u) => (
          <div key={u.id} className="flex items-center gap-3 px-4 py-3">
            <span className={`size-10 rounded-full grid place-items-center font-bold uppercase ${u.blocked ? 'bg-soft text-mute' : 'bg-ink text-white'}`}>{u.username[0]}</span>
            <button className="flex-1 min-w-0 text-left" onClick={() => open(u)}>
              <p className="font-semibold truncate">{u.username} {u.role === 'admin' && <span className="text-[11px] font-bold bg-soft rounded-full px-2 py-0.5 ml-1">admin</span>}{u.blocked && <span className="text-[11px] font-bold bg-red-50 text-red-600 rounded-full px-2 py-0.5 ml-1">bloklangan</span>}</p>
              <p className="text-xs text-mute">{deckCount[u.id] ?? 0} lug'at · {new Date(u.createdAt).toLocaleDateString('uz')}</p>
            </button>
            {u.id !== me.id && u.role !== 'admin' && (
              <button className={`h-9 px-4 rounded-full text-sm font-semibold ${u.blocked ? 'bg-ink text-white' : 'border border-line hover:bg-soft'}`} onClick={() => toggle(u)}>{u.blocked ? 'Ochish' : 'Bloklash'}</button>
            )}
          </div>
        ))}
        {!shown.length && <p className="p-5 text-mute text-sm">Topilmadi</p>}
      </div>

      <Sheet open={!!view} onClose={() => setView(null)} title={view?.username ?? ''}>
        {!vDecks.length && <p className="text-mute text-center py-6">Lug'atlar yo'q</p>}
        {vDecks.map((d) => (
          <div key={d.id} className="rounded-3xl bg-soft/70 p-4 mb-3">
            <div className="flex items-center gap-3">
              <Flag code={d.src} size={36} />
              <p className="flex-1 font-semibold truncate">{d.name}</p>
              <button className="h-9 px-4 rounded-full text-sm font-semibold bg-white border border-line text-red-600" onClick={() => delDeck(d)}>O'chirish</button>
            </div>
            <div className="mt-3 space-y-1">
              {vWords.filter((w) => w.deckId === d.id).map((w) => (
                <div key={w.id} className="flex items-center gap-2 text-sm bg-white rounded-full pl-4 pr-1 py-1">
                  <span className="flex-1 truncate"><b>{w.term}</b> <span className="text-mute">— {w.meaning}</span></span>
                  <button className="size-8 rounded-full grid place-items-center hover:bg-soft" onClick={() => delWord(w)} aria-label="O'chirish"><Icon n="trash" s={15} /></button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </Sheet>
    </>
  )
}
