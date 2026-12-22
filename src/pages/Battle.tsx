import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { api, importBattleMistakes, loadAll, useDB, useMe } from '../lib/store'
import { Flag } from '../lib/langs'
import { Empty, Header, Icon } from '../components/ui'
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

  return (
    <>
      <Header />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight">Battle</h1>
      <p className="text-mute mt-1 mb-5">Do'stingiz bilan bir xil savollar, bir xil vaqt.</p>

      {battleId ? <Game id={battleId} deckId={deckId} onSwitch={setBattleId} onExit={() => { setBattleId(null); loadAll() }} /> : <>
        <div className="flex p-1 rounded-full bg-soft mb-5">
          {(['play', 'top'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`flex-1 h-11 rounded-full text-sm font-semibold ${tab === t ? 'bg-white shadow-sm' : 'text-mute'}`}>{t === 'play' ? "O'ynash" : 'Reyting'}</button>)}
        </div>
        {tab === 'top' ? <Leaderboard meId={me.id} /> : !decks.length ? (
          <Empty title="Avval lug'at qo'shing" text="Battle'da faqat kamida 4 ta so'zli lug'ati bor foydalanuvchilar qatnasha oladi." action={<Link to="/decks" className="btn-dark">Lug'at yaratish</Link>} />
        ) : (
          <>
            <p className="label mb-2">Sizning to'plamingiz</p>
            <div className="space-y-2 mb-6">
              {decks.map((d) => (
                <button key={d.id} onClick={() => setDeckId(d.id)} className={`w-full flex items-center gap-3 rounded-full p-1.5 pr-4 transition ${deckId === d.id ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-soft'}`}>
                  <Flag code={d.src} size={42} />
                  <span className="flex-1 text-left font-semibold truncate">{d.name}</span>
                  <span className={`text-sm ${deckId === d.id ? 'text-white/60' : 'text-mute'}`}>{d.n} so'z</span>
                </button>
              ))}
            </div>
            <div className="card p-5">
              <p className="font-bold">Yangi o'yin</p>
              <p className="text-sm text-mute mb-4">Kod yarating va do'stingizga yuboring.</p>
              <button className="btn-dark w-full" disabled={busy} onClick={create}>Taklif kodi yaratish</button>
            </div>
            <div className="card p-5 mt-3">
              <p className="font-bold mb-3">Kod bilan qo'shilish</p>
              <div className="flex gap-2">
                <input className="input uppercase tracking-[.2em] font-semibold" maxLength={6} value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} placeholder="ABC123" />
                <button className="btn-dark shrink-0" disabled={join.length < 6 || busy} onClick={joinCode}>Kirish</button>
              </div>
            </div>
          </>
        )}
      </>}
    </>
  )
}

function Leaderboard({ meId }: { meId: string }) {
  const [rows, setRows] = useState<{ id: string; username: string; rating: number; wins: number; games: number }[] | null>(null)
  useEffect(() => { api<NonNullable<typeof rows>>('/leaderboard').then(setRows, (e) => { err(e); setRows([]) }) }, [])
  if (!rows) return <p className="text-mute text-center py-8">Yuklanmoqda…</p>
  return (
    <div className="card divide-y divide-line">
      {rows.map((u, i) => (
        <div key={u.id} className={`flex items-center gap-3 px-5 py-3.5 ${u.id === meId ? 'bg-soft' : ''}`}>
          <span className={`size-8 rounded-full grid place-items-center text-sm font-bold ${i < 3 ? 'bg-ink text-white' : 'bg-soft'}`}>{i + 1}</span>
          <div className="flex-1 min-w-0"><p className="font-semibold truncate">{u.username}{u.id === meId && ' (siz)'}</p><p className="text-xs text-mute">{u.wins} g'alaba · {u.games} o'yin</p></div>
          <span className="font-bold">{u.rating}</span>
        </div>
      ))}
    </div>
  )
}

function Game({ id, deckId, onExit, onSwitch }: { id: string; deckId: string; onExit: () => void; onSwitch: (id: string) => void }) {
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
      <div className="card p-8 text-center">
        <p className="label">Taklif kodi</p>
        <p className="text-5xl font-extrabold tracking-[.18em] mt-2">{s.code}</p>
        <button className="btn-light mt-5 !h-11 text-sm" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true) }}><Icon n="copy" s={16} />{copied ? 'Nusxalandi' : 'Havolani nusxalash'}</button>
        <div className="flex items-center justify-center gap-2 mt-8 text-mute text-sm"><span className="size-2 rounded-full bg-ink animate-pulse" />Raqib kutilmoqda…</div>
        <button className="text-sm font-semibold underline underline-offset-4 mt-6" onClick={() => api(`/battles/${id}`, 'DELETE').then(onExit, err)}>Bekor qilish</button>
      </div>
    )
  }

  const Score = () => (
    <div className="grid grid-cols-2 gap-2 mb-4">
      <div className="card p-4 bg-ink text-white border-ink"><p className="text-white/60 text-xs">Siz</p><p className="text-2xl font-extrabold">{s.my}</p></div>
      <div className="card p-4 text-right"><p className="text-mute text-xs truncate">{s.opponent}</p><p className="text-2xl font-extrabold">{s.opp}</p></div>
    </div>
  )

  if (s.status === 'done') {
    const mistakes = s.review.filter((r) => !r.correct)
    const theirs = mistakes.filter((r) => r.theirs)
    return (
      <>
        <div className="card p-8 text-center mb-3"><p className="label">Natija</p><p className="text-4xl font-extrabold tracking-tight mt-2">{s.won == null ? 'Durang' : s.won ? "Siz g'olib!" : `${s.opponent} g'olib`}</p></div>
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
        <span className="text-sm font-semibold text-mute w-12">{s.idx + 1}/{s.total}</span>
        <div className="flex-1 h-1.5 rounded-full bg-line overflow-hidden"><div className="h-full bg-ink transition-all duration-300 ease-linear" style={{ width: (startIn > 0 ? 100 : (left / 10) * 100) + '%' }} /></div>
        <span className="text-sm font-bold w-8 text-right">{startIn > 0 ? 10 : left}s</span>
      </div>
      {startIn > 0 && s.idx === 0 ? (
        <div className="card p-10 text-center"><p className="label">O'yin boshlanmoqda</p><p className="text-6xl font-extrabold mt-2">{Math.ceil(startIn / 1000)}</p><p className="text-mute mt-2">Raqib: {s.opponent}</p></div>
      ) : <>
        <div className="card p-7 text-center mb-4">
          <p className="label">{s.mine ? "Sizning lug'atingizdan" : "Raqib lug'atidan"}</p>
          <p className="text-[30px] font-extrabold tracking-tight mt-1 break-words">{s.term}</p>
          <p className="text-xs text-mute mt-2 h-4">{s.opp_answered ? 'Raqib javob berdi' : ''}</p>
        </div>
        {s.options && <Options opts={s.options} correct={mineHere ? mineHere.answer ?? mineHere.choice : ''} picked={mineHere ? mineHere.choice : s.answered || left === 0 ? '' : null} onPick={pick} />}
      </>}
    </>
  )
}
