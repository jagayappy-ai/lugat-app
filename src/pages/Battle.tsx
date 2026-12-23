import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, importBattleMistakes, loadAll, useDB, useMe } from '../lib/store'
import { Flag } from '../lib/langs'
import { Check, Empty, Header, Icon } from '../components/ui'
import { Options } from './Play'

type State = {
  id: string; code: string; status: 'waiting' | 'playing' | 'done'; idx: number; total: number; rematch: string | null
  my: number; opp: number; opponent: string | null; won: boolean | null; remaining_ms: number | null; starts_in_ms: number
  term: string | null; options: string[] | null; mine: boolean; answered: boolean; opp_answered: boolean
  review: { idx: number; term: string; answer: string; choice: string | null; correct: boolean; theirs: boolean }[]
}
const err = (e: unknown) => alert((e as Error).message)

export default function BattlePage() {
  const me = useMe()!
  const db = useDB((d) => d)
  const [sp, setSp] = useSearchParams()
  const [tab, setTab] = useState<'play' | 'top'>('play')
  const [battleId, setBattleId] = useState<string | null>(null)
  const [join, setJoin] = useState(sp.get('code') ?? '')
  const [busy, setBusy] = useState(false)
  const decks = db.decks.map((d) => ({ ...d, n: db.words.filter((w) => w.deckId === d.id).length })).filter((d) => d.n >= 4)
  const [deckId, setDeckId] = useState(decks[0]?.id ?? '')

  async function create() {
    setBusy(true)
    try { setBattleId((await api<State>('/battles', 'POST', { deckId })).id) } catch (e) { err(e) } finally { setBusy(false) }
  }
  async function joinCode() {
    setBusy(true)
    try { setBattleId((await api<State>('/battles/join', 'POST', { code: join, deckId })).id); setSp({}) } catch (e) { err(e) } finally { setBusy(false) }
  }

  if (battleId) return <div className="max-w-xl"><Header /><Game id={battleId} deckId={deckId} onSwitch={setBattleId} onExit={() => { setBattleId(null); loadAll() }} /></div>
  return (
    <div className="max-w-2xl">
      <Header />
      <div className="card bg-ink text-white border-ink p-6 sm:p-8 overflow-hidden relative rise">
        <div className="flex items-center gap-5">
          <div className="flex-1 min-w-0">
            <p className="text-white/55 text-sm font-medium">1 ga 1 bellashuv</p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mt-1">Battle</h1>
            <p className="text-white/60 mt-2 text-[15px] max-w-sm">Do'stingizga kod yuboring. Ikkalangizga bir xil savollar, 10 soniya. Kim tez va to'g'ri topsa, o'sha yutadi.</p>
          </div>
          <div className="hidden sm:flex items-center -space-x-3 shrink-0">
            <Avatar name={me.username} big light />
            <span className="z-10 size-11 rounded-full bg-white text-ink grid place-items-center text-sm font-black border-4 border-ink">VS</span>
            <span className="size-20 rounded-3xl border-2 border-dashed border-white/30 grid place-items-center text-3xl font-extrabold text-white/40">?</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-6">
          {[['Reyting', me.rating], ["G'alaba", '+16'], ["Mag'lubiyat", '−12']].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-white/10 px-4 py-3"><p className="text-white/55 text-xs">{l}</p><p className="text-xl font-extrabold">{v}</p></div>
          ))}
        </div>
      </div>

      <>
        <div className="flex p-1 rounded-full bg-soft my-5">
          {(['play', 'top'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`flex-1 h-11 rounded-full text-sm font-semibold ${tab === t ? 'bg-white shadow-sm' : 'text-mute'}`}>{t === 'play' ? "O'ynash" : 'Reyting'}</button>)}
        </div>
        {tab === 'top' ? <Leaderboard meId={me.id} /> : !decks.length ? (
          <Empty title="Avval lug'at qo'shing" text="Battle'da faqat kamida 4 ta so'zli lug'ati bor foydalanuvchilar qatnasha oladi." action={<Link to="/decks" className="btn-dark">Lug'at yaratish</Link>} />
        ) : (
          <>
            <Step n={1} t="Lug'atingizni tanlang" d="Savollar ikkalangizning lug'atlaringizdan teng aralashtiriladi" />
            <div className="grid sm:grid-cols-2 gap-2 mb-7">
              {decks.map((d) => (
                <button key={d.id} onClick={() => setDeckId(d.id)} className={`flex items-center gap-3 rounded-[22px] p-2 pr-4 transition border ${deckId === d.id ? 'bg-ink text-white border-ink' : 'bg-white border-line hover:border-ink/40'}`}>
                  <Flag code={d.src} size={44} />
                  <span className="flex-1 min-w-0 text-left"><span className="block font-semibold truncate">{d.name}</span><span className={`text-xs ${deckId === d.id ? 'text-white/60' : 'text-mute'}`}>{d.n} so'z</span></span>
                  <Check on={deckId === d.id} />
                </button>
              ))}
            </div>
            <Step n={2} t="O'yinni boshlang" d="Kod yarating yoki do'stingiz yuborgan kodni kiriting" />
            <div className="grid sm:grid-cols-2 gap-3">
              <div className="card p-6 flex flex-col">
                <span className="size-12 rounded-2xl bg-ink text-white grid place-items-center"><Icon n="plus" s={22} w={2.2} /></span>
                <p className="font-extrabold text-lg mt-4">Yangi o'yin</p>
                <p className="text-sm text-mute mb-5 flex-1">Kod yarating va do'stingizga yuboring</p>
                <button className="btn-dark w-full" disabled={busy || !deckId} onClick={create}>Kod yaratish</button>
              </div>
              <div className="card p-6 flex flex-col">
                <span className="size-12 rounded-2xl bg-soft grid place-items-center"><Icon n="link" s={22} /></span>
                <p className="font-extrabold text-lg mt-4">Kod bilan kirish</p>
                <p className="text-sm text-mute mb-4">6 belgili taklif kodi</p>
                <input className="input text-center uppercase tracking-[.35em] text-lg font-extrabold" maxLength={6} value={join} onChange={(e) => setJoin(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} placeholder="ABC123" />
                <button className="btn-dark w-full mt-2" disabled={join.length < 6 || busy || !deckId} onClick={joinCode}>Qo'shilish</button>
              </div>
            </div>
          </>
        )}
      </>
    </div>
  )
}

function Step({ n, t, d }: { n: number; t: string; d: string }) {
  return <div className="flex gap-3 mb-3"><span className="size-7 rounded-full bg-ink text-white grid place-items-center text-sm font-bold shrink-0 mt-0.5">{n}</span><div><p className="font-bold">{t}</p><p className="text-sm text-mute">{d}</p></div></div>
}
function Avatar({ name, big, light, soft }: { name: string; big?: boolean; light?: boolean; soft?: boolean }) {
  return <span className={`${big ? 'size-20 rounded-3xl text-3xl' : 'size-14 rounded-2xl text-xl'} grid place-items-center font-extrabold uppercase shrink-0 ${soft ? 'bg-soft text-ink' : light ? 'bg-white text-ink' : 'bg-ink text-white'}`}>{name[0] ?? '?'}</span>
}

function Leaderboard({ meId }: { meId: string }) {
  const [rows, setRows] = useState<{ id: string; username: string; rating: number; wins: number; games: number }[] | null>(null)
  useEffect(() => { api<NonNullable<typeof rows>>('/leaderboard').then(setRows, (e) => { err(e); setRows([]) }) }, [])
  if (!rows) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>
  const top = rows.slice(0, 3)
  const order = [top[1], top[0], top[2]]
  return (
    <>
    {top.length >= 2 && (
      <div className="grid grid-cols-3 items-end gap-2 mb-3">
        {order.map((u, k) => u && (
          <div key={u.id} className="text-center rise" style={{ animationDelay: k * 0.08 + 's' }}>
            <div className="flex justify-center mb-2"><Avatar name={u.username} soft={u.id !== meId} /></div>
            <p className="font-bold text-sm truncate">{u.username}</p>
            <p className="text-xs text-mute mb-2">{u.rating}</p>
            <div className={`rounded-t-3xl bg-ink text-white grid place-items-center text-3xl font-black ${k === 1 ? 'h-28' : k === 0 ? 'h-20' : 'h-14'}`}>{k === 1 ? 1 : k === 0 ? 2 : 3}</div>
          </div>
        ))}
      </div>
    )}
    <div className="card divide-y divide-line">
      {rows.map((u, i) => (
        <div key={u.id} className={`flex items-center gap-3 px-5 py-3.5 ${u.id === meId ? 'bg-soft' : ''}`}>
          <span className={`size-8 rounded-full grid place-items-center text-sm font-bold ${i < 3 ? 'bg-ink text-white' : 'bg-soft'}`}>{i + 1}</span>
          <div className="flex-1 min-w-0"><p className="font-semibold truncate">{u.username}{u.id === meId && ' (siz)'}</p><p className="text-xs text-mute">{u.wins} g'alaba · {u.games} o'yin</p></div>
          <span className="font-bold">{u.rating}</span>
        </div>
      ))}
    </div>
    </>
  )
}

function Game({ id, deckId, onExit, onSwitch }: { id: string; deckId: string; onExit: () => void; onSwitch: (id: string) => void }) {
  const me = useMe()!
  const [s, setS] = useState<State | null>(null)
  const [left, setLeft] = useState(10)
  const [startIn, setStartIn] = useState(0)
  const [picked, setPicked] = useState<{ idx: number; choice: string; answer?: string } | null>(null)
  const [copied, setCopied] = useState(false)
  const [imported, setImported] = useState<number | null>(null)
  const deadline = useRef(0)

  const apply = useCallback((st: State) => {
    setS(st)
    if (st.remaining_ms != null) deadline.current = Date.now() + st.remaining_ms
    setStartIn(st.starts_in_ms)
  }, [])
  const refresh = useCallback(() => api<State>(`/battles/${id}`).then(apply, err), [id, apply])

  // live updates: poll the server (it owns the clock); faster while a round is running
  useEffect(() => {
    let alive = true, timer = 0
    const loop = async () => {
      if (!alive) return
      const st = await api<State>(`/battles/${id}`).catch(() => null)
      if (!alive) return
      if (st) apply(st)
      const wait = !st ? 2000 : st.status === 'done' ? (st.rematch ? 4000 : 2500) : st.status === 'waiting' ? 1500 : 700
      timer = window.setTimeout(loop, document.hidden ? Math.max(wait, 2000) : wait)
    }
    loop()
    return () => { alive = false; clearTimeout(timer) }
  }, [id, apply])

  // local countdown only; the server owns the clock and advances rounds itself
  useEffect(() => {
    if (s?.status !== 'playing') return
    const t = setInterval(() => {
      setLeft(Math.max(0, Math.min(10, Math.ceil((deadline.current - Date.now()) / 1000))))
      setStartIn((x) => Math.max(0, x - 250))
    }, 250)
    return () => clearInterval(t)
  }, [s?.status, s?.idx])

  async function pick(o: string) {
    if (!s) return
    setPicked({ idx: s.idx, choice: o })
    try {
      const r = await api<{ ok: boolean; answer: string }>(`/battles/${id}/answer`, 'POST', { idx: s.idx, choice: o })
      setPicked({ idx: s.idx, choice: o, answer: r.answer })
      refresh()
    } catch (e) { err(e) }
  }
  async function rematch() {
    try { onSwitch((await api<State>(`/battles/${id}/rematch`, 'POST')).id) } catch (e) { err(e) }
  }

  if (!s) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>

  if (s.status === 'waiting') {
    const link = `${location.origin}/battle?code=${s.code}`
    return (
      <div className="rise">
        <div className="card bg-ink text-white border-ink p-7 sm:p-9 text-center">
          <div className="flex items-center justify-center gap-4">
            <div><Avatar name={me.username} big light /><p className="text-sm font-semibold mt-2 truncate max-w-24">{me.username}</p></div>
            <span className="text-2xl font-black text-white/40 -mt-6">VS</span>
            <div><span className="size-20 rounded-3xl border-2 border-dashed border-white/30 grid place-items-center text-3xl font-extrabold text-white/40 animate-pulse">?</span><p className="text-sm text-white/50 mt-2">kutilmoqda</p></div>
          </div>
          <p className="text-white/55 text-sm mt-8">Taklif kodi</p>
          <div className="flex justify-center gap-1.5 sm:gap-2 mt-3">
            {[...s.code].map((c, i) => <span key={i} className="w-11 h-14 sm:w-13 sm:h-16 rounded-2xl bg-white text-ink grid place-items-center text-2xl sm:text-3xl font-black rise" style={{ animationDelay: i * 0.05 + 's' }}>{c}</span>)}
          </div>
          <div className="flex items-center justify-center gap-2 mt-6 text-white/60 text-sm"><span className="size-2 rounded-full bg-emerald-400 animate-pulse" />Raqib qo'shilishi bilan o'yin boshlanadi</div>
        </div>
        <div className="grid grid-cols-2 gap-2 mt-3">
          <button className="btn-light" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true) }}><Icon n="copy" s={16} />{copied ? 'Nusxalandi' : 'Nusxalash'}</button>
          <a className="btn-dark" target="_blank" rel="noreferrer" href={`https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(`Lug'at battle! Kod: ${s.code}`)}`}><Icon n="arrow" s={16} />Telegram</a>
        </div>
        <button className="w-full text-sm font-semibold text-mute hover:text-ink mt-5" onClick={() => api(`/battles/${id}`, 'DELETE').then(onExit, err)}>Bekor qilish</button>
      </div>
    )
  }

  const lead = s.my + s.opp ? (s.my / (s.my + s.opp)) * 100 : 50
  const Score = () => (
    <div className="card p-4 mb-4">
      <div className="flex items-center gap-3">
        <Avatar name={me.username} />
        <div className="flex-1 min-w-0"><p className="text-xs text-mute">Siz</p><p key={s.my} className="text-2xl font-extrabold tabular-nums bump">{s.my}</p></div>
        <span className="text-xs font-black text-mute">VS</span>
        <div className="flex-1 min-w-0 text-right"><p className="text-xs text-mute truncate">{s.opponent}{s.status === 'playing' && s.opp_answered && <span className="text-emerald-600"> · javob berdi</span>}</p><p key={s.opp} className="text-2xl font-extrabold tabular-nums bump">{s.opp}</p></div>
        <Avatar name={s.opponent ?? '?'} soft />
      </div>
      <div className="flex h-2 rounded-full overflow-hidden mt-4 bg-line"><div className="bg-ink transition-all duration-500" style={{ width: lead + '%' }} /></div>
    </div>
  )

  if (s.status === 'done') {
    const mistakes = s.review.filter((r) => !r.correct)
    const theirs = mistakes.filter((r) => r.theirs)
    return (
      <>
        <div className={`card p-8 text-center mb-3 rise ${s.won ? 'bg-ink text-white border-ink' : ''}`}>
          {s.won && <svg width="56" height="56" viewBox="0 0 24 24" className="mx-auto mb-2 bump"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="#fff" /></svg>}
          <p className={`text-sm font-medium ${s.won ? 'text-white/55' : 'text-mute'}`}>Natija</p>
          <p className="text-4xl sm:text-5xl font-extrabold tracking-tight mt-2">{s.won == null ? 'Durang' : s.won ? "G'alaba!" : "Mag'lubiyat"}</p>
          <p className="text-6xl font-black tabular-nums mt-4">{s.my}<span className={s.won ? 'text-white/30' : 'text-line'}> : </span>{s.opp}</p>
          <p className={`text-sm mt-3 font-semibold ${s.won ? 'text-emerald-400' : s.won === false ? 'text-red-600' : 'text-mute'}`}>{s.won ? 'Reyting +16' : s.won === false ? 'Reyting −12' : 'Reyting o\'zgarmadi'}</p>
        </div>
        <Score />
        {mistakes.length > 0 && <>
          <h3 className="font-bold mt-5 mb-3">Xatolar ({mistakes.length})</h3>
          <div className="card divide-y divide-line">{mistakes.map((x) => (
            <div key={x.idx} className="px-5 py-3 flex justify-between gap-3">
              <span className="font-semibold">{x.term}</span>
              <span className="text-right"><span className="block">{x.answer}</span>{x.choice && <span className="text-xs text-red-600 line-through">{x.choice}</span>}</span>
            </div>
          ))}</div>
        </>}
        {s.rematch && <p className="text-sm text-center text-mute mt-5">Raqib qayta o'ynashni taklif qildi</p>}
        {theirs.length > 0 && (
          <button className="btn-light w-full mt-4" disabled={imported != null} onClick={() => importBattleMistakes(id, deckId).then((n) => setImported(n), err)}>
            <Icon n="plus" s={18} />{imported == null ? `Raqibning ${theirs.length} ta so'zini lug'atimga qo'shish` : `${imported} ta so'z qo'shildi`}
          </button>
        )}
        <div className="grid grid-cols-2 gap-2 mt-2">
          <button className="btn-light" onClick={onExit}>Chiqish</button>
          <button className="btn-dark" onClick={rematch}>Qayta o'ynash</button>
        </div>
      </>
    )
  }

  const mineHere = picked?.idx === s.idx ? picked : null
  return (
    <>
      <Score />
      <div className="flex items-center gap-3 mb-4">
        <span className="text-sm font-bold whitespace-nowrap">Savol {s.idx + 1}<span className="text-mute font-semibold">/{s.total}</span></span>
        <div className="flex-1 h-2.5 rounded-full bg-line overflow-hidden"><div className={`h-full rounded-full transition-all duration-300 ease-linear ${left <= 3 && !startIn ? 'bg-red-600' : 'bg-ink'}`} style={{ width: (startIn > 0 ? 100 : (left / 10) * 100) + '%' }} /></div>
        <span className={`h-9 min-w-12 px-3 rounded-full grid place-items-center text-sm font-extrabold tabular-nums ${left <= 3 && !startIn ? 'bg-red-600 text-white animate-pulse' : 'bg-ink text-white'}`}>{startIn > 0 ? 10 : left}s</span>
      </div>
      {startIn > 0 && s.idx === 0 ? (
        <div className="card bg-ink text-white border-ink p-10 text-center">
          <p className="text-white/55 text-sm">O'yin boshlanmoqda</p>
          <p key={Math.ceil(startIn / 1000)} className="text-8xl font-black mt-3 bump">{Math.ceil(startIn / 1000)}</p>
          <p className="text-white/60 mt-3">{me.username} <span className="text-white/30 font-black mx-1">VS</span> {s.opponent}</p>
        </div>
      ) : <>
        <div key={s.idx} className="card px-7 py-10 text-center mb-4 rise">
          <p className={`inline-flex text-xs font-bold rounded-full px-3 py-1 ${s.mine ? 'bg-soft text-mute' : 'bg-ink text-white'}`}>{s.mine ? "Sizning lug'atingizdan" : "Raqib lug'atidan"}</p>
          <p className="text-[36px] font-extrabold tracking-tight mt-3 break-words">{s.term}</p>
        </div>
        {s.options && <Options opts={s.options} correct={mineHere ? mineHere.answer ?? mineHere.choice : ''} picked={mineHere ? mineHere.choice : s.answered || left === 0 ? '' : null} onPick={pick} />}
      </>}
    </>
  )
}
