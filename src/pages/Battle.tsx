import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { getDB, pickWeighted, record, shuffle, uid, update, useDB, useMe } from '../lib/store'
import { Flag, langName } from '../lib/langs'
import { Empty, Header, Icon } from '../components/ui'
import { Options } from './Play'

const N = 10, T = 10
const BOT_WORDS: [string, string][] = [['Apfel', 'olma'], ['Brot', 'non'], ['Hund', 'it'], ['Katze', 'mushuk'], ['Schule', 'maktab'], ['Freund', "do'st"], ['Zeit', 'vaqt'], ['Auto', 'mashina'], ['Tag', 'kun'], ['Nacht', 'tun']]
const BOT_NAMES = ['Aziz (bot)', 'Lola (bot)', 'Timur (bot)', 'Nigora (bot)']
type Q = { id: string; term: string; meaning: string; opts: string[]; mine: boolean }
type Phase = 'lobby' | 'wait' | 'play' | 'end'

export default function BattlePage() {
  const me = useMe()!
  const db = useDB((d) => d)
  const [sp] = useSearchParams()
  const [tab, setTab] = useState<'play' | 'top'>('play')
  const [phase, setPhase] = useState<Phase>('lobby')
  const [code, setCode] = useState('')
  const [join, setJoin] = useState(sp.get('code') ?? '')
  const [copied, setCopied] = useState(false)
  const decks = db.decks.filter((d) => d.ownerId === me.id).map((d) => ({ ...d, n: db.words.filter((w) => w.deckId === d.id).length })).filter((d) => d.n >= 4)
  const [deckId, setDeckId] = useState(decks[0]?.id ?? '')
  const [bot, setBot] = useState(BOT_NAMES[0])

  useEffect(() => {
    if (phase !== 'wait') return
    const t = setTimeout(() => { setBot(BOT_NAMES[Math.floor(Math.random() * BOT_NAMES.length)]); setPhase('play') }, 2200)
    return () => clearTimeout(t)
  }, [phase])

  const link = `${location.origin}/battle?code=${code}`

  return (
    <>
      <Header />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight">Battle</h1>
      <p className="text-mute mt-1 mb-5">Do'stingiz bilan bir xil savollar, bir xil vaqt.</p>
      {phase === 'lobby' && (
        <div className="flex p-1 rounded-full bg-soft mb-5">
          {(['play', 'top'] as const).map((t) => <button key={t} onClick={() => setTab(t)} className={`flex-1 h-11 rounded-full text-sm font-semibold ${tab === t ? 'bg-white shadow-sm' : 'text-mute'}`}>{t === 'play' ? "O'ynash" : 'Reyting'}</button>)}
        </div>
      )}

      {phase === 'lobby' && tab === 'top' && <Leaderboard meId={me.id} />}

      {phase === 'lobby' && tab === 'play' && (!decks.length ? (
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
            <button className="btn-dark w-full" onClick={() => { setCode(uid().slice(0, 6).toUpperCase()); setPhase('wait') }}>Taklif kodi yaratish</button>
          </div>
          <div className="card p-5 mt-3">
            <p className="font-bold mb-3">Kod bilan qo'shilish</p>
            <div className="flex gap-2">
              <input className="input uppercase tracking-[.2em] font-semibold" maxLength={6} value={join} onChange={(e) => setJoin(e.target.value.toUpperCase())} placeholder="ABC123" />
              <button className="btn-dark shrink-0" disabled={join.length < 4} onClick={() => { setCode(join); setPhase('wait') }}>Kirish</button>
            </div>
          </div>
        </>
      ))}

      {phase === 'wait' && (
        <div className="card p-8 text-center">
          <p className="label">Taklif kodi</p>
          <p className="text-5xl font-extrabold tracking-[.18em] mt-2">{code}</p>
          <button className="btn-light mt-5 !h-11 text-sm" onClick={() => { navigator.clipboard?.writeText(link); setCopied(true) }}><Icon n="copy" s={16} />{copied ? 'Nusxalandi' : 'Havolani nusxalash'}</button>
          <div className="flex items-center justify-center gap-2 mt-8 text-mute text-sm"><span className="size-2 rounded-full bg-ink animate-pulse" />Raqib kutilmoqda…</div>
          <button className="text-sm font-semibold underline underline-offset-4 mt-6" onClick={() => setPhase('lobby')}>Bekor qilish</button>
        </div>
      )}

      {(phase === 'play' || phase === 'end') && <Game key={code} deckId={deckId} bot={bot} onExit={() => setPhase('lobby')} onEnd={() => setPhase('end')} onReplay={() => { setCode(uid().slice(0, 6).toUpperCase()); setPhase('play') }} />}
    </>
  )
}

function Leaderboard({ meId }: { meId: string }) {
  const db = useDB((d) => d)
  const rows = db.users.filter((u) => !u.blocked).map((u) => {
    const b = db.battles.filter((x) => x.userId === u.id)
    return { u, w: b.filter((x) => x.won).length, n: b.length }
  }).sort((a, b) => b.u.rating - a.u.rating)
  return (
    <div className="card divide-y divide-line">
      {rows.map(({ u, w, n }, i) => (
        <div key={u.id} className={`flex items-center gap-3 px-5 py-3.5 ${u.id === meId ? 'bg-soft' : ''}`}>
          <span className={`size-8 rounded-full grid place-items-center text-sm font-bold ${i < 3 ? 'bg-ink text-white' : 'bg-soft'}`}>{i + 1}</span>
          <div className="flex-1 min-w-0"><p className="font-semibold truncate">{u.username}{u.id === meId && ' (siz)'}</p><p className="text-xs text-mute">{w} g'alaba · {n} o'yin</p></div>
          <span className="font-bold">{u.rating}</span>
        </div>
      ))}
    </div>
  )
}

function Game({ deckId, bot, onExit, onEnd, onReplay }: { deckId: string; bot: string; onExit: () => void; onEnd: () => void; onReplay: () => void }) {
  const me = useMe()!
  const qs = useMemo<Q[]>(() => {
    const db = getDB()
    const mine = db.words.filter((w) => w.deckId === deckId)
    const botW = BOT_WORDS.map(([term, meaning]) => ({ id: 'b' + term, term, meaning }))
    const mk = (src: { id: string; term: string; meaning: string }[], pool: { meaning: string }[], m: boolean): Q[] => src.map((w) => ({
      id: w.id, term: w.term, meaning: w.meaning, mine: m,
      opts: shuffle([w.meaning, ...shuffle([...new Set(pool.map((p) => p.meaning).filter((x) => x !== w.meaning))]).slice(0, 3)]),
    }))
    return shuffle([...mk(pickWeighted(mine, N / 2), mine, true), ...mk(shuffle(botW).slice(0, N / 2), botW, false)])
  }, [deckId])
  const [i, setI] = useState(0)
  const [left, setLeft] = useState(T)
  const [my, setMy] = useState<{ pick: string | null; pts: number }[]>([])
  const [opp, setOpp] = useState<number[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const [botDone, setBotDone] = useState(false)
  const saved = useRef(false)
  const q = qs[i]
  const myScore = my.reduce((s, x) => s + x.pts, 0)
  const oppScore = opp.reduce((s, x) => s + x, 0)
  const over = i >= qs.length

  useEffect(() => {
    if (over) return
    setLeft(T); setPicked(null); setBotDone(false)
    const tick = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    const delay = 2000 + Math.random() * 6000
    const bt = setTimeout(() => { const ok = Math.random() < 0.68; setOpp((o) => [...o, ok ? 100 + Math.round((T - delay / 1000) * 10) : 0]); setBotDone(true) }, delay)
    return () => { clearInterval(tick); clearTimeout(bt) }
  }, [i, over])

  useEffect(() => {
    if (over) return
    if (left === 0 && picked == null) { setPicked(''); setMy((m) => [...m, { pick: null, pts: 0 }]); if (q.mine) record(q.id, false) }
  }, [left, picked, over, q])

  const ready = !over && picked != null && (botDone || left === 0)
  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => { if (!botDone) setOpp((o) => [...o, 0]); setI((x) => x + 1) }, 1200)
    return () => clearTimeout(t)
  }, [ready, botDone])

  useEffect(() => {
    if (!over || saved.current) return
    saved.current = true
    const won = myScore === oppScore ? null : myScore > oppScore
    update((d) => {
      d.battles.push({ id: uid(), userId: me.id, opponent: bot, my: myScore, opp: oppScore, won, at: Date.now() })
      const u = d.users.find((x) => x.id === me.id)!
      u.rating += won === null ? 0 : won ? 16 : -12
    })
    onEnd()
  }, [over, myScore, oppScore, me.id, bot, onEnd])

  function pick(o: string) {
    const ok = o === q.meaning
    setPicked(o)
    setMy((m) => [...m, { pick: o, pts: ok ? 100 + left * 10 : 0 }])
    if (q.mine) record(q.id, ok)
  }

  const Score = () => (
    <div className="grid grid-cols-2 gap-2 mb-4">
      <div className="card p-4 bg-ink text-white border-ink"><p className="text-white/60 text-xs">Siz</p><p className="text-2xl font-extrabold">{myScore}</p></div>
      <div className="card p-4 text-right"><p className="text-mute text-xs">{bot}</p><p className="text-2xl font-extrabold">{oppScore}</p></div>
    </div>
  )

  if (over) {
    const mistakes = qs.filter((x, k) => my[k]?.pick !== x.meaning)
    const res = myScore === oppScore ? 'Durang' : myScore > oppScore ? "Siz g'olib!" : `${bot} g'olib`
    return (
      <>
        <div className="card p-8 text-center mb-3"><p className="label">Natija</p><p className="text-4xl font-extrabold tracking-tight mt-2">{res}</p></div>
        <Score />
        {mistakes.length > 0 && <>
          <h3 className="font-bold mt-5 mb-3">Xatolar ({mistakes.length})</h3>
          <div className="card divide-y divide-line">{mistakes.map((x) => <div key={x.id} className="px-5 py-3 flex justify-between gap-3"><span className="font-semibold">{x.term}</span><span className="text-mute text-right">{x.meaning}</span></div>)}</div>
        </>}
        <div className="grid grid-cols-2 gap-2 mt-6">
          <button className="btn-light" onClick={onExit}>Chiqish</button>
          <button className="btn-dark" onClick={onReplay}>Qayta o'ynash</button>
        </div>
      </>
    )
  }

  return (
    <>
      <Score />
      <div className="flex items-center gap-3 mb-4">
        <span className="text-sm font-semibold text-mute w-12">{i + 1}/{qs.length}</span>
        <div className="flex-1 h-1.5 rounded-full bg-line overflow-hidden"><div className="h-full bg-ink transition-all duration-1000 ease-linear" style={{ width: (left / T) * 100 + '%' }} /></div>
        <span className="text-sm font-bold w-8 text-right">{left}s</span>
      </div>
      <div className="card p-7 text-center mb-4">
        <p className="label">{q.mine ? 'Sizning lug\'atingizdan' : 'Raqib lug\'atidan · ' + langName('de')}</p>
        <p className="text-[30px] font-extrabold tracking-tight mt-1 break-words">{q.term}</p>
        <p className="text-xs text-mute mt-2 h-4">{botDone ? 'Raqib javob berdi' : ''}</p>
      </div>
      <Options opts={q.opts} correct={q.meaning} picked={picked} onPick={pick} />
    </>
  )
}
