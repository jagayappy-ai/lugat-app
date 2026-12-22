import { useCallback, useEffect, useState } from 'react'
import { api, mapDeck, mapWord, useMe, type Deck, type Word } from '../lib/store'
import { Flag, langName } from '../lib/langs'
import { Header, Icon, Sheet, Stat } from '../components/ui'

type R = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any
type AUser = { id: string; username: string; role: string; blocked: boolean; rating: number; created_at: string; decks: number; words: number; answers: number; accuracy: number; last_active: string | null; battles: number }
const fail = (e: unknown) => alert((e as Error).message)
const date = (s: string) => { const d = new Date(s); return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}` }
const TABS = [['overview', 'Umumiy'], ['users', 'Foydalanuvchilar'], ['content', 'Kontent'], ['battles', "Battle'lar"]] as const

export default function Admin() {
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('overview')
  return (
    <>
      <Header back="/" />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight mb-5">Admin panel</h1>
      <div className="flex gap-1 p-1 rounded-full bg-soft mb-6 overflow-x-auto no-scrollbar">
        {TABS.map(([k, t]) => <button key={k} onClick={() => setTab(k)} className={`shrink-0 flex-1 h-10 px-4 rounded-full text-sm font-semibold ${tab === k ? 'bg-white shadow-sm' : 'text-mute'}`}>{t}</button>)}
      </div>
      {tab === 'overview' && <Overview />}
      {tab === 'users' && <Users />}
      {tab === 'content' && <Content />}
      {tab === 'battles' && <Battles />}
    </>
  )
}

function Overview() {
  const [s, setS] = useState<R | null>(null)
  useEffect(() => { api<R>('/admin/stats').then(setS, fail) }, [])
  if (!s) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>
  const max = Math.max(1, ...s.days.map((d: R) => d.answers))
  return (
    <>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <Stat label="Foydalanuvchilar" value={s.users} sub={`+${s.new_users} shu hafta`} />
        <Stat label="Bugun faol" value={s.active_today} sub="foydalanuvchi" />
        <Stat label="So'zlar" value={s.words} sub={`${s.decks} lug'atda`} />
        <Stat label="Battle'lar" value={s.battles} sub="yakunlangan" />
        <Stat label="Javoblar" value={s.answers} sub={`${s.accuracy}% to'g'ri`} />
        <Stat label="Bloklangan" value={s.blocked} sub="akkaunt" />
      </div>
      <div className="card p-5 mt-3">
        <p className="font-bold">Faollik</p>
        <p className="text-sm text-mute">So'nggi 14 kun · javoblar soni</p>
        <div className="h-36 mt-5 flex items-end gap-1.5">
          {s.days.map((d: R) => (
            <div key={d.day} className="flex-1 h-full flex flex-col justify-end items-center group relative" title={`${d.day}: ${d.answers} javob, ${d.users} kishi`}>
              <span className="absolute -top-1 text-[10px] font-semibold opacity-0 group-hover:opacity-100">{d.answers}</span>
              <div className={`w-full rounded-md ${d.answers ? 'bg-ink' : 'bg-soft'}`} style={{ height: Math.max(4, (d.answers / max) * 100) + '%' }} />
            </div>
          ))}
        </div>
        <div className="flex gap-1.5 mt-2">{s.days.map((d: R) => <span key={d.day} className="flex-1 text-center text-[10px] text-mute">{Number(d.day.slice(8))}</span>)}</div>
      </div>
    </>
  )
}

function Users() {
  const me = useMe()!
  const [users, setUsers] = useState<AUser[] | null>(null)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'active' | 'blocked' | 'admin'>('all')
  const [sort, setSort] = useState<'new' | 'rating' | 'words'>('new')
  const [view, setView] = useState<AUser | null>(null)
  const [vDecks, setVDecks] = useState<Deck[]>([])
  const [vWords, setVWords] = useState<Word[]>([])
  const load = useCallback(() => api<AUser[]>('/admin/users').then(setUsers, fail), [])
  useEffect(() => { load() }, [load])

  async function open(u: AUser) {
    setView(u); setVDecks([]); setVWords([])
    try {
      const r = await api<{ decks: R[]; words: R[] }>(`/admin/users/${u.id}/decks`)
      setVDecks(r.decks.map(mapDeck)); setVWords(r.words.map(mapWord))
    } catch (e) { fail(e) }
  }
  async function act(fn: () => Promise<unknown>) {
    try { await fn(); await load() } catch (e) { fail(e) }
    setView((v) => v && (users?.find((x) => x.id === v.id) ?? v))
  }

  if (!users) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>
  const shown = users
    .filter((u) => u.username.includes(q.trim().toLowerCase()))
    .filter((u) => filter === 'all' || (filter === 'blocked' ? u.blocked : filter === 'admin' ? u.role === 'admin' : !u.blocked))
    .sort((a, b) => sort === 'rating' ? b.rating - a.rating : sort === 'words' ? b.words - a.words : b.created_at.localeCompare(a.created_at))
  const fresh = view && users.find((x) => x.id === view.id)

  return (
    <>
      <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mb-3">
        <Icon n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Login bo'yicha qidirish" className="bg-transparent outline-none flex-1 text-ink" />
      </label>
      <div className="flex gap-2 mb-3 overflow-x-auto no-scrollbar">
        {([['all', 'Hammasi'], ['active', 'Faol'], ['blocked', 'Bloklangan'], ['admin', 'Adminlar']] as const).map(([k, t]) => (
          <button key={k} onClick={() => setFilter(k)} className={`shrink-0 h-9 px-4 rounded-full text-sm font-semibold ${filter === k ? 'bg-ink text-white' : 'bg-white border border-line'}`}>{t}</button>
        ))}
        <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="shrink-0 h-9 px-3 rounded-full text-sm font-semibold bg-white border border-line ml-auto">
          <option value="new">Yangilari</option><option value="rating">Reyting</option><option value="words">So'zlar</option>
        </select>
      </div>
      <p className="label mb-2">{shown.length} ta foydalanuvchi</p>
      <div className="card divide-y divide-line">
        {shown.map((u) => (
          <button key={u.id} className="w-full flex items-center gap-3 px-4 py-3 text-left hover:bg-soft/50" onClick={() => open(u)}>
            <span className={`size-10 rounded-full grid place-items-center font-bold uppercase shrink-0 ${u.blocked ? 'bg-soft text-mute' : 'bg-ink text-white'}`}>{u.username[0]}</span>
            <span className="flex-1 min-w-0">
              <span className="flex items-center gap-1.5 font-semibold truncate">{u.username}
                {u.role === 'admin' && <span className="text-[11px] font-bold bg-soft rounded-full px-2 py-0.5">admin</span>}
                {u.blocked && <span className="text-[11px] font-bold bg-red-50 text-red-600 rounded-full px-2 py-0.5">bloklangan</span>}
              </span>
              <span className="block text-xs text-mute truncate">{u.words} so'z · {u.accuracy}% · {u.last_active ? `oxirgi: ${u.last_active}` : 'hali mashq qilmagan'}</span>
            </span>
            <span className="text-sm font-bold">{u.rating}</span>
          </button>
        ))}
        {!shown.length && <p className="p-5 text-mute text-sm">Topilmadi</p>}
      </div>

      <Sheet open={!!view} onClose={() => setView(null)} title={view?.username ?? ''}>
        {fresh && <>
          <div className="grid grid-cols-3 gap-2 mb-4 text-center">
            {[['Reyting', fresh.rating], ["So'z", fresh.words], ["To'g'ri", fresh.accuracy + '%'], ['Javob', fresh.answers], ['Battle', fresh.battles], ["Lug'at", fresh.decks]].map(([l, v]) => (
              <div key={l} className="rounded-2xl bg-soft/70 py-3"><p className="text-[11px] text-mute">{l}</p><p className="font-extrabold">{v}</p></div>
            ))}
          </div>
          <p className="text-xs text-mute text-center mb-4">Ro'yxatdan o'tgan: {date(fresh.created_at)}</p>
          {fresh.id !== me.id && (
            <div className="grid grid-cols-2 gap-2 mb-5">
              {fresh.role !== 'admin' && <button className={fresh.blocked ? 'btn-dark !h-11 text-sm' : 'btn-light !h-11 text-sm'} onClick={() => act(() => api(`/admin/users/${fresh.id}/block`, 'POST', { blocked: !fresh.blocked }))}>{fresh.blocked ? 'Blokdan chiqarish' : 'Bloklash'}</button>}
              <button className="btn-light !h-11 text-sm" onClick={() => confirm(fresh.role === 'admin' ? 'Admin huquqi olib tashlansinmi?' : 'Admin qilinsinmi?') && act(() => api(`/admin/users/${fresh.id}/role`, 'POST', { role: fresh.role === 'admin' ? 'user' : 'admin' }))}>{fresh.role === 'admin' ? 'Adminlikdan olish' : 'Admin qilish'}</button>
              {fresh.role !== 'admin' && <button className="btn-light !h-11 text-sm !text-red-600 col-span-2" onClick={() => confirm(`${fresh.username} va uning barcha ma'lumotlari butunlay o'chirilsinmi?`) && act(async () => { await api(`/admin/users/${fresh.id}`, 'DELETE'); setView(null) })}>Akkauntni o'chirish</button>}
            </div>
          )}
        </>}
        {!vDecks.length && <p className="text-mute text-center py-4">Lug'atlar yo'q</p>}
        {vDecks.map((d) => (
          <DeckBlock key={d.id} d={d} words={vWords.filter((w) => w.deckId === d.id)}
            onDeleteDeck={() => confirm(`“${d.name}” o'chirilsinmi?`) && api(`/admin/decks/${d.id}`, 'DELETE').then(() => { setVDecks((x) => x.filter((y) => y.id !== d.id)); load() }, fail)}
            onDeleteWord={(w) => api(`/admin/words/${w.id}`, 'DELETE').then(() => setVWords((x) => x.filter((y) => y.id !== w.id)), fail)} />
        ))}
      </Sheet>
    </>
  )
}

function DeckBlock({ d, words, onDeleteDeck, onDeleteWord, owner }: { d: Deck; words: Word[]; onDeleteDeck: () => void; onDeleteWord: (w: Word) => void; owner?: string }) {
  return (
    <div className="rounded-3xl bg-soft/70 p-4 mb-3">
      <div className="flex items-center gap-3">
        <Flag code={d.src} size={36} />
        <div className="flex-1 min-w-0"><p className="font-semibold truncate">{d.name}</p><p className="text-xs text-mute">{owner ? `${owner} · ` : ''}{langName(d.src)} → {langName(d.tgt)} · {words.length} so'z</p></div>
        <button className="h-9 px-4 rounded-full text-sm font-semibold bg-white border border-line text-red-600 shrink-0" onClick={onDeleteDeck}>O'chirish</button>
      </div>
      {words.length > 0 && <div className="mt-3 space-y-1 max-h-64 overflow-y-auto">
        {words.map((w) => (
          <div key={w.id} className="flex items-center gap-2 text-sm bg-white rounded-full pl-4 pr-1 py-1">
            <span className="flex-1 truncate"><b>{w.term}</b> <span className="text-mute">— {w.meaning}</span></span>
            <button className="size-8 rounded-full grid place-items-center hover:bg-soft shrink-0" onClick={() => onDeleteWord(w)} aria-label="O'chirish"><Icon n="trash" s={15} /></button>
          </div>
        ))}
      </div>}
    </div>
  )
}

/** search across everyone's decks and words — for removing inappropriate content */
function Content() {
  const [q, setQ] = useState('')
  const [decks, setDecks] = useState<R[] | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [words, setWords] = useState<Word[]>([])
  const search = useCallback((term: string) => api<R[]>(`/admin/decks?q=${encodeURIComponent(term)}`).then(setDecks, fail), [])
  useEffect(() => { const t = setTimeout(() => search(q), 300); return () => clearTimeout(t) }, [q, search])
  async function toggle(id: string) {
    if (openId === id) return setOpenId(null)
    setOpenId(id); setWords([])
    try { setWords((await api<R[]>(`/admin/decks/${id}/words`)).map(mapWord)) } catch (e) { fail(e) }
  }
  return (
    <>
      <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mb-2">
        <Icon n="search" s={18} />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lug'at nomi yoki so'z bo'yicha qidirish" className="bg-transparent outline-none flex-1 text-ink" />
      </label>
      <p className="text-xs text-mute mb-4 px-1">Barcha foydalanuvchilarning lug'atlari bo'yicha qidiradi — nomaqbul so'zlarni topib o'chirish uchun.</p>
      {!decks ? <p className="text-mute text-center py-8">Yuklanmoqda…</p> : !decks.length ? <p className="card p-5 text-mute text-sm">Topilmadi</p> : decks.map((r) => {
        const d = mapDeck(r)
        return openId === d.id
          ? <DeckBlock key={d.id} d={d} owner={r.username} words={words}
              onDeleteDeck={() => confirm(`“${d.name}” o'chirilsinmi?`) && api(`/admin/decks/${d.id}`, 'DELETE').then(() => { setOpenId(null); search(q) }, fail)}
              onDeleteWord={(w) => api(`/admin/words/${w.id}`, 'DELETE').then(() => setWords((x) => x.filter((y) => y.id !== w.id)), fail)} />
          : (
            <button key={d.id} onClick={() => toggle(d.id)} className="card w-full flex items-center gap-3 p-3 pr-5 mb-2 text-left hover:border-ink/30">
              <Flag code={d.src} size={40} />
              <span className="flex-1 min-w-0"><span className="block font-semibold truncate">{d.name}</span><span className="block text-xs text-mute">{r.username} · {r.words} so'z</span></span>
              <Icon n="chevron" s={16} />
            </button>
          )
      })}
    </>
  )
}

function Battles() {
  const [rows, setRows] = useState<R[] | null>(null)
  useEffect(() => { api<R[]>('/admin/battles').then(setRows, fail) }, [])
  if (!rows) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>
  if (!rows.length) return <p className="card p-5 text-mute text-sm">Hali battle bo'lmagan</p>
  const label: R = { waiting: 'kutilmoqda', playing: "o'ynalmoqda", done: 'tugagan', aborted: 'bekor' }
  return (
    <div className="card divide-y divide-line">
      {rows.map((b) => (
        <div key={b.id} className="px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className={`font-semibold ${b.winner === b.host ? '' : 'text-mute'}`}>{b.host}</span>
            <span className="text-sm font-bold tabular-nums">{b.host_score} : {b.guest_score}</span>
            <span className={`font-semibold ${b.winner && b.winner === b.guest ? '' : 'text-mute'}`}>{b.guest ?? '—'}</span>
            <span className="ml-auto text-[11px] font-bold bg-soft rounded-full px-2 py-0.5">{label[b.status]}</span>
          </div>
          <p className="text-xs text-mute mt-0.5">{date(b.created_at)} {new Date(b.created_at).toTimeString().slice(0, 5)}{b.status === 'done' && !b.winner ? ' · durang' : ''}</p>
        </div>
      ))}
    </div>
  )
}
