import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getDB, pickWeighted, record, shuffle, useMe, type Word } from '../lib/store'
import { speak } from '../lib/langs'
import { Empty, Header, Icon } from '../components/ui'
import { Options } from './Play'

type W = Word & { lang: string }
export const GAMES = [
  { id: 'speed', t: 'Tezkor', d: '60 soniya, kombo ochkolar', n: 'bolt', min: 4 },
  { id: 'truefalse', t: "To'g'rimi?", d: 'Juftlikmi yoki tuzoq?', n: 'check', min: 4 },
  { id: 'scramble', t: "Harflardan yig'", d: "So'zni qayta tuzing", n: 'type', min: 2 },
  { id: 'hangman', t: "So'zni top", d: 'Harflab toping, 6 ta jon', n: 'search', min: 2 },
  { id: 'memory', t: 'Xotira', d: 'Yopiq kartalardan juft toping', n: 'grid', min: 3 },
]

const bestKey = (uid: string, g: string) => `lugat:best:${uid}:${g}`
function useBest(game: string, higherIsBetter = true) {
  const me = useMe()!
  const read = () => { try { return Number(localStorage.getItem(bestKey(me.id, game))) || 0 } catch { return 0 } }
  const [best, setBest] = useState(read)
  const submit = (v: number) => {
    const old = read()
    const better = !old || (higherIsBetter ? v > old : v < old)
    if (better) { try { localStorage.setItem(bestKey(me.id, game), String(v)) } catch { /* empty */ } setBest(v) }
    return better
  }
  return { best, submit }
}

export default function Games() {
  const { mode = 'speed', deck = 'all' } = useParams()
  const me = useMe()!
  const [round, setRound] = useState(0)
  const pool = useMemo<W[]>(() => {
    const db = getDB()
    const lang = Object.fromEntries(db.decks.filter((d) => d.ownerId === me.id && (deck === 'all' || d.id === deck)).map((d) => [d.id, d.src]))
    return db.words.filter((w) => lang[w.deckId]).map((w) => ({ ...w, lang: lang[w.deckId] }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [deck, round])
  const meta = GAMES.find((g) => g.id === mode) ?? GAMES[0]
  const again = () => setRound((r) => r + 1)

  if (pool.length < meta.min) return <><Header back /><Empty title="So'z yetarli emas" text={`Bu o'yin uchun kamida ${meta.min} ta so'z kerak.`} action={<Link to="/decks" className="btn-dark">Lug'atlarga</Link>} /></>
  const props = { key: round, pool, onAgain: again }
  return (
    <>
      {mode === 'speed' && <Speed {...props} />}
      {mode === 'truefalse' && <TrueFalse {...props} />}
      {mode === 'scramble' && <Scramble {...props} />}
      {mode === 'hangman' && <Hangman {...props} />}
      {mode === 'memory' && <Memory {...props} />}
    </>
  )
}
type GameProps = { pool: W[]; onAgain: () => void }

/* ---------- shared bits ---------- */
function Result({ title, big, sub, best, isRecord, missed, onAgain }: { title: string; big: ReactNode; sub: string; best?: string; isRecord?: boolean; missed: W[]; onAgain: () => void }) {
  const nav = useNavigate()
  const uniq = [...new Map(missed.map((w) => [w.id, w])).values()]
  return (
    <>
      <Header back="/" />
      <div className="card p-8 text-center mt-2">
        <p className="label">{title}</p>
        <p className="text-6xl font-extrabold tracking-tight mt-3">{big}</p>
        <p className="text-mute mt-2">{sub}</p>
        {best && <p className={`inline-block mt-4 text-sm font-semibold rounded-full px-4 py-1.5 ${isRecord ? 'bg-ink text-white' : 'bg-soft'}`}>{isRecord ? 'Yangi rekord!' : `Rekord: ${best}`}</p>}
      </div>
      {uniq.length > 0 && <>
        <h3 className="font-bold mt-6 mb-3">Takrorlash kerak</h3>
        <div className="space-y-2">{uniq.map((w) => (
          <div key={w.id} className="card flex items-center p-2 pl-5">
            <div className="flex-1 min-w-0"><p className="font-semibold truncate">{w.term}</p><p className="text-sm text-mute truncate">{w.meaning}</p></div>
            <button className="size-10 rounded-full grid place-items-center hover:bg-soft" onClick={() => speak(w.term, w.lang)} aria-label="Talaffuz"><Icon n="sound" s={18} /></button>
          </div>
        ))}</div>
      </>}
      <div className="grid grid-cols-2 gap-2 mt-6">
        <button className="btn-light" onClick={() => nav(-1)}>Chiqish</button>
        <button className="btn-dark" onClick={onAgain}>Yana o'ynash</button>
      </div>
    </>
  )
}

function useCountdown(seconds: number, running: boolean, onEnd: () => void) {
  const [left, setLeft] = useState(seconds * 1000)
  const end = useRef(0)
  const cb = useRef(onEnd)
  useEffect(() => { cb.current = onEnd })
  useEffect(() => {
    if (!running) return
    end.current = Date.now() + left
    const t = setInterval(() => {
      const l = Math.max(0, end.current - Date.now())
      setLeft(l)
      if (!l) { clearInterval(t); cb.current() }
    }, 100)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])
  const add = (ms: number) => { end.current += ms; setLeft((l) => Math.max(0, l + ms)) }
  return { left, add }
}

function TopBar({ left, total, children }: { left: number; total: number; children: ReactNode }) {
  return (
    <>
      <Header back right={<span className="text-sm font-bold tabular-nums">{Math.ceil(left / 1000)}s</span>} />
      <div className="h-1.5 rounded-full bg-line overflow-hidden mb-4"><div className="h-full bg-ink transition-[width] duration-100 ease-linear" style={{ width: (left / total) * 100 + '%' }} /></div>
      <div className="grid grid-cols-3 gap-2 mb-4">{children}</div>
    </>
  )
}
const Mini = ({ l, v, dark }: { l: string; v: ReactNode; dark?: boolean }) => (
  <div className={`card px-4 py-3 ${dark ? 'bg-ink text-white border-ink' : ''}`}><p className={`text-[11px] ${dark ? 'text-white/60' : 'text-mute'}`}>{l}</p><p className="text-xl font-extrabold tabular-nums">{v}</p></div>
)

/* ---------- 1. Tezkor: 60s, 4 options, combo multiplier, +2s for every 5 in a row ---------- */
function Speed({ pool, onAgain }: GameProps) {
  const TOTAL = 60
  const [over, setOver] = useState(false)
  const [score, setScore] = useState(0)
  const [combo, setCombo] = useState(0)
  const [stats, setStats] = useState({ ok: 0, bad: 0 })
  const [missed, setMissed] = useState<W[]>([])
  const [picked, setPicked] = useState<string | null>(null)
  const next = useCallback(() => pickWeighted(pool, 1)[0], [pool])
  const [w, setW] = useState(next)
  const opts = useMemo(() => shuffle([w.meaning, ...shuffle([...new Set(pool.filter((x) => x.meaning !== w.meaning).map((x) => x.meaning))]).slice(0, 3)]), [w, pool])
  const { best, submit } = useBest('speed')
  const [isRecord, setIsRecord] = useState(false)
  const { left, add } = useCountdown(TOTAL, !over, () => { setOver(true) })
  useEffect(() => { if (over) setIsRecord(submit(score)) }, [over]) // eslint-disable-line react-hooks/exhaustive-deps
  const mult = Math.min(5, 1 + Math.floor(combo / 3))

  function pick(o: string) {
    if (picked != null) return
    const ok = o === w.meaning
    setPicked(o)
    record(w.id, 'speed', o)
    if (ok) {
      setScore((s) => s + 10 * mult)
      setCombo((c) => { if ((c + 1) % 5 === 0) add(2000); return c + 1 })
      setStats((s) => ({ ...s, ok: s.ok + 1 }))
    } else {
      setCombo(0); setStats((s) => ({ ...s, bad: s.bad + 1 })); setMissed((m) => [...m, w])
    }
    setTimeout(() => { setPicked(null); let n = next(); if (n.id === w.id && pool.length > 1) n = next(); setW(n) }, ok ? 250 : 900)
  }

  if (over) return <Result title="Tezkor" big={score} sub={`${stats.ok} to'g'ri · ${stats.bad} xato`} best={String(best)} isRecord={isRecord && score > 0} missed={missed} onAgain={onAgain} />
  return (
    <>
      <TopBar left={left} total={TOTAL * 1000}>
        <Mini l="Ochko" v={score} dark />
        <Mini l="Kombo" v={`x${mult}`} />
        <Mini l="Rekord" v={best} />
      </TopBar>
      <div className="card p-7 text-center mb-4">
        <p className="label">{combo >= 4 ? `${combo} ta ketma-ket!` : 'Tarjimasini tanlang'}</p>
        <p className="text-[32px] font-extrabold tracking-tight mt-1 break-words">{w.term}</p>
      </div>
      <Options opts={opts} correct={w.meaning} picked={picked} onPick={pick} />
    </>
  )
}

/* ---------- 2. To'g'rimi?: real pair or a trap, 45s, streak bonus ---------- */
function TrueFalse({ pool, onAgain }: GameProps) {
  const TOTAL = 45
  const make = useCallback(() => {
    const w = pickWeighted(pool, 1)[0]
    const real = Math.random() < 0.5
    const others = pool.filter((x) => x.meaning !== w.meaning)
    return { w, shown: real || !others.length ? w.meaning : others[Math.floor(Math.random() * others.length)].meaning }
  }, [pool])
  const [cur, setCur] = useState(make)
  const [over, setOver] = useState(false)
  const [score, setScore] = useState(0)
  const [streak, setStreak] = useState(0)
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null)
  const [stats, setStats] = useState({ ok: 0, bad: 0 })
  const [missed, setMissed] = useState<W[]>([])
  const { best, submit } = useBest('truefalse')
  const [isRecord, setIsRecord] = useState(false)
  const { left } = useCountdown(TOTAL, !over, () => setOver(true))
  useEffect(() => { if (over) setIsRecord(submit(score)) }, [over]) // eslint-disable-line react-hooks/exhaustive-deps

  const answer = useCallback((claim: boolean) => {
    if (flash || over) return
    const ok = (cur.shown === cur.w.meaning) === claim
    record(cur.w.id, 'truefalse', cur.shown, claim)
    setFlash(ok ? 'ok' : 'bad')
    if (ok) { setScore((s) => s + 10 + Math.min(streak, 10) * 2); setStreak((s) => s + 1); setStats((s) => ({ ...s, ok: s.ok + 1 })) }
    else { setStreak(0); setStats((s) => ({ ...s, bad: s.bad + 1 })); setMissed((m) => [...m, cur.w]) }
    setTimeout(() => { setFlash(null); setCur(make()) }, ok ? 220 : 800)
  }, [cur, flash, over, streak, make])

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') answer(true); if (e.key === 'ArrowLeft') answer(false) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [answer])

  if (over) return <Result title="To'g'rimi?" big={score} sub={`${stats.ok} to'g'ri · ${stats.bad} xato`} best={String(best)} isRecord={isRecord && score > 0} missed={missed} onAgain={onAgain} />
  const real = cur.shown === cur.w.meaning
  return (
    <>
      <TopBar left={left} total={TOTAL * 1000}>
        <Mini l="Ochko" v={score} dark />
        <Mini l="Seriya" v={streak} />
        <Mini l="Rekord" v={best} />
      </TopBar>
      <div className={`card p-8 text-center mb-5 transition ${flash === 'bad' ? '!border-red-300 bg-red-50' : flash === 'ok' ? '!border-ink' : ''}`}>
        <p className="text-[30px] font-extrabold tracking-tight break-words">{cur.w.term}</p>
        <div className="my-4 flex items-center gap-3 text-mute"><span className="flex-1 h-px bg-line" />degani<span className="flex-1 h-px bg-line" /></div>
        <p className="text-2xl font-semibold break-words">{cur.shown}</p>
        {flash === 'bad' && <p className="text-sm text-red-600 mt-3">{real ? "Bu to'g'ri juftlik edi" : `To'g'risi: ${cur.w.meaning}`}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-light !h-16 text-base" onClick={() => answer(false)}><Icon n="close" s={20} /> Yo'q</button>
        <button className="btn-dark !h-16 text-base" onClick={() => answer(true)}><Icon n="check" s={20} /> Ha</button>
      </div>
      <p className="text-center text-xs text-mute mt-4 hidden md:block">Klaviatura: ← yo'q, → ha</p>
    </>
  )
}

/* ---------- 3. Harflardan yig': rebuild the word from shuffled letters ---------- */
function Scramble({ pool, onAgain }: GameProps) {
  const set = useMemo(() => pickWeighted(pool.filter((w) => w.term.length <= 24), 8), [pool])
  const [i, setI] = useState(0)
  const [ok, setOk] = useState(0)
  const [missed, setMissed] = useState<W[]>([])
  if (!set.length) return <Empty title="Mos so'z yo'q" text="So'zlar juda uzun." />
  if (i >= set.length) return <Result title="Harflardan yig'" big={`${ok}/${set.length}`} sub="so'z to'g'ri yig'ildi" missed={missed} onAgain={onAgain} />
  return (
    <>
      <Header back right={<span className="text-sm font-semibold text-mute">{i + 1} / {set.length}</span>} />
      <div className="h-1.5 rounded-full bg-line overflow-hidden mb-6"><div className="h-full bg-ink transition-all" style={{ width: (i / set.length) * 100 + '%' }} /></div>
      <ScrambleRound key={set[i].id} w={set[i]} onDone={(good) => { if (good) setOk((x) => x + 1); else setMissed((m) => [...m, set[i]]); setI((x) => x + 1) }} />
    </>
  )
}
function ScrambleRound({ w, onDone }: { w: W; onDone: (ok: boolean) => void }) {
  const letters = useMemo(() => {
    const chars = [...w.term].map((c, k) => ({ c, k }))
    let s = shuffle(chars)
    for (let t = 0; t < 5 && chars.length > 1 && s.map((x) => x.c).join('') === w.term; t++) s = shuffle(chars)
    return s
  }, [w])
  const [used, setUsed] = useState<number[]>([])
  const [res, setRes] = useState<boolean | null>(null)
  const [hints, setHints] = useState(0)
  const built = used.map((k) => letters.find((l) => l.k === k)!.c).join('')
  useEffect(() => {
    if (res != null || built.length !== w.term.length) return
    const good = built.toLowerCase() === w.term.toLowerCase()
    setRes(good)
    record(w.id, 'scramble', hints ? '' : built)
    if (good) speak(w.term, w.lang)
  }, [built, w, res, hints])
  function hint() {
    // keep the correct prefix, then place the next correct letter
    let p = 0
    while (p < used.length && built[p]?.toLowerCase() === w.term[p].toLowerCase()) p++
    const keep = used.slice(0, p)
    const need = w.term[p]
    const tile = letters.find((l) => !keep.includes(l.k) && l.c.toLowerCase() === need.toLowerCase())
    if (tile) { setUsed([...keep, tile.k]); setHints((h) => h + 1) }
  }
  return (
    <>
      <div className="card p-7 text-center mb-5">
        <p className="label">Ma'nosi</p>
        <p className="text-2xl font-bold mt-1 break-words">{w.meaning}</p>
      </div>
      <div className={`min-h-16 rounded-3xl border-2 border-dashed flex flex-wrap items-center justify-center gap-1.5 p-3 mb-5 ${res === true ? 'border-ink bg-white' : res === false ? 'border-red-300 bg-red-50' : 'border-line'}`}>
        {used.map((k, j) => {
          const c = letters.find((l) => l.k === k)!.c
          return <button key={k} disabled={res != null} onClick={() => setUsed(used.filter((_, x) => x < j))} className="min-w-10 h-12 px-2 rounded-xl bg-ink text-white text-xl font-bold">{c === ' ' ? '·' : c}</button>
        })}
        {!used.length && <span className="text-mute text-sm">Harflarni tartib bilan bosing</span>}
      </div>
      <div className="flex flex-wrap justify-center gap-2 mb-6">
        {letters.map((l) => (
          <button key={l.k} disabled={used.includes(l.k) || res != null} onClick={() => setUsed([...used, l.k])} className="min-w-12 h-14 px-3 rounded-2xl bg-white border border-line text-xl font-bold disabled:opacity-20 active:scale-95 transition">{l.c === ' ' ? '·' : l.c}</button>
        ))}
      </div>
      {res == null ? (
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-light" onClick={() => { setRes(false); record(w.id, 'scramble', '') }}>Bilmayman</button>
          <button className="btn-light" onClick={hint}>Yordam</button>
        </div>
      ) : (
        <>
          <p className={`text-center font-semibold mb-4 ${res ? '' : 'text-red-600'}`}>{res ? (hints ? `To'g'ri (${hints} ta yordam bilan)` : "Zo'r! To'g'ri") : `To'g'risi: ${w.term}`}</p>
          <button className="btn-dark w-full" onClick={() => onDone(res && !hints)}>Keyingi</button>
        </>
      )}
    </>
  )
}

/* ---------- 4. So'zni top: guess the letters, 6 lives ---------- */
function Hangman({ pool, onAgain }: GameProps) {
  const set = useMemo(() => pickWeighted(pool, 6), [pool])
  const [i, setI] = useState(0)
  const [ok, setOk] = useState(0)
  const [missed, setMissed] = useState<W[]>([])
  if (i >= set.length) return <Result title="So'zni top" big={`${ok}/${set.length}`} sub="so'z topildi" missed={missed} onAgain={onAgain} />
  return (
    <>
      <Header back right={<span className="text-sm font-semibold text-mute">{i + 1} / {set.length}</span>} />
      <HangRound key={set[i].id} w={set[i]} pool={pool} onDone={(good) => { if (good) setOk((x) => x + 1); else setMissed((m) => [...m, set[i]]); setI((x) => x + 1) }} />
    </>
  )
}
const isLetter = (c: string) => c.toLowerCase() !== c.toUpperCase()
function HangRound({ w, pool, onDone }: { w: W; pool: W[]; onDone: (ok: boolean) => void }) {
  const LIVES = 6
  const target = w.term.toLowerCase()
  const keys = useMemo(() => {
    const own = [...new Set([...target].filter(isLetter))]
    const extra = shuffle([...new Set(pool.flatMap((x) => [...x.term.toLowerCase()]).filter((c) => isLetter(c) && !own.includes(c)))])
    return shuffle([...own, ...extra.slice(0, Math.max(4, 18 - own.length))]).slice(0, Math.max(own.length + 4, 18)).sort((a, b) => a.localeCompare(b))
  }, [target, pool])
  const [tried, setTried] = useState<string[]>([])
  const wrong = tried.filter((c) => !target.includes(c)).length
  const solved = [...target].every((c) => !isLetter(c) || tried.includes(c))
  const lost = wrong >= LIVES
  const done = solved || lost
  useEffect(() => {
    if (!done) return
    record(w.id, 'hangman', solved ? w.term : '')
    speak(w.term, w.lang)
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <div className="flex items-center justify-center gap-1.5 mb-4" aria-label={`${LIVES - wrong} ta jon`}>
        {Array.from({ length: LIVES }, (_, k) => <span key={k} className={`size-3 rounded-full ${k < LIVES - wrong ? 'bg-ink' : 'bg-line'}`} />)}
      </div>
      <div className="card p-7 text-center mb-5">
        <p className="label">Ma'nosi</p>
        <p className="text-2xl font-bold mt-1 break-words">{w.meaning}</p>
        <div className="flex flex-wrap justify-center gap-1.5 mt-6">
          {[...w.term].map((c, k) => (
            c === ' ' ? <span key={k} className="w-4" /> :
            <span key={k} className={`w-9 h-12 grid place-items-center text-2xl font-extrabold border-b-[3px] ${done && !tried.includes(c.toLowerCase()) && isLetter(c) ? 'text-red-500 border-red-300' : 'border-ink'}`}>
              {!isLetter(c) || tried.includes(c.toLowerCase()) || done ? c : ''}
            </span>
          ))}
        </div>
      </div>
      {!done ? (
        <div className="grid grid-cols-6 gap-1.5">
          {keys.map((c) => {
            const t = tried.includes(c), hit = target.includes(c)
            return <button key={c} disabled={t} onClick={() => setTried([...tried, c])} className={`h-12 rounded-xl text-lg font-bold border transition active:scale-95 ${t ? (hit ? 'bg-ink text-white border-ink' : 'bg-soft text-line border-soft') : 'bg-white border-line hover:bg-soft'}`}>{c}</button>
          })}
        </div>
      ) : (
        <>
          <p className={`text-center font-semibold mb-4 ${solved ? '' : 'text-red-600'}`}>{solved ? `Topdingiz! ${wrong ? `${wrong} ta xato bilan` : 'Xatosiz'}` : `So'z: ${w.term}`}</p>
          <button className="btn-dark w-full" onClick={() => onDone(solved)}>Keyingi</button>
        </>
      )}
    </>
  )
}

/* ---------- 5. Xotira: classic concentration with word/meaning pairs ---------- */
function Memory({ pool, onAgain }: GameProps) {
  const PAIRS = Math.min(6, pool.length)
  const cards = useMemo(() => {
    const ws = pickWeighted(pool, PAIRS)
    return shuffle(ws.flatMap((w) => [{ key: w.id + 't', w, text: w.term, kind: 't' }, { key: w.id + 'm', w, text: w.meaning, kind: 'm' }]))
  }, [pool, PAIRS])
  const [open, setOpen] = useState<string[]>([])
  const [found, setFound] = useState<string[]>([])
  const [moves, setMoves] = useState(0)
  const [start] = useState(Date.now())
  const [time, setTime] = useState(0)
  const [missed, setMissed] = useState<W[]>([])
  const seen = useRef(new Set<string>())
  const { best, submit } = useBest('memory', false)
  const [isRecord, setIsRecord] = useState(false)
  const done = found.length === PAIRS
  useEffect(() => {
    if (done) { setTime(Math.round((Date.now() - start) / 1000)); setIsRecord(submit(moves)); return }
    const t = setInterval(() => setTime(Math.round((Date.now() - start) / 1000)), 1000)
    return () => clearInterval(t)
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps

  function flip(key: string) {
    if (open.length === 2 || open.includes(key)) return
    const c = cards.find((x) => x.key === key)!
    if (found.includes(c.w.id)) return
    if (c.kind === 't') speak(c.w.term, c.w.lang)
    const now = [...open, key]
    setOpen(now)
    if (now.length < 2) return
    setMoves((m) => m + 1)
    const [a, b] = now.map((k) => cards.find((x) => x.key === k)!)
    if (a.w.id === b.w.id) {
      record(a.w.id, 'memory', a.w.meaning)
      setTimeout(() => { setFound((f) => [...f, a.w.id]); setOpen([]) }, 350)
    } else {
      // a card you already saw but mismatched again counts as a slip for that word
      for (const x of [a, b]) if (seen.current.has(x.key) && !missed.some((m) => m.id === x.w.id)) setMissed((m) => [...m, x.w])
      seen.current.add(a.key); seen.current.add(b.key)
      setTimeout(() => setOpen([]), 900)
    }
  }

  if (done) return <Result title="Xotira" big={moves} sub={`yurish · ${time} soniya`} best={best ? `${best} yurish` : undefined} isRecord={isRecord} missed={missed} onAgain={onAgain} />
  return (
    <>
      <Header back right={<span className="text-sm font-semibold text-mute tabular-nums">{time}s</span>} />
      <div className="grid grid-cols-3 gap-2 mb-4">
        <Mini l="Topildi" v={`${found.length}/${PAIRS}`} dark />
        <Mini l="Yurish" v={moves} />
        <Mini l="Rekord" v={best || '—'} />
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
        {cards.map((c) => {
          const up = open.includes(c.key) || found.includes(c.w.id)
          const got = found.includes(c.w.id)
          return (
            <button key={c.key} onClick={() => flip(c.key)} className="aspect-[4/3] sm:aspect-[5/4] [perspective:800px]" aria-label={up ? c.text : 'Yopiq karta'}>
              <div className={`flip relative size-full ${up ? 'on' : ''}`}>
                <div className="face absolute inset-0 rounded-2xl bg-ink grid place-items-center">
                  <span className="size-6 rounded-full border-2 border-white/25" />
                </div>
                <div className={`face back absolute inset-0 rounded-2xl border grid place-items-center p-2 text-center text-sm font-semibold break-words ${got ? 'bg-soft border-line text-mute' : 'bg-white border-ink'}`}>
                  <span><span className="block text-[10px] font-medium text-mute mb-1">{c.kind === 't' ? "so'z" : 'tarjima'}</span>{c.text}</span>
                </div>
              </div>
            </button>
          )
        })}
      </div>
    </>
  )
}
