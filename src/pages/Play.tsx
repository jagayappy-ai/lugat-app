import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getDB, norm, pickWeighted, record, shuffle, useMe, type Word } from '../lib/store'
import { speak } from '../lib/langs'
import { Empty, Header, Icon } from '../components/ui'
import { MODES } from './Home'

type W = Word & { lang: string }
const clean = (s: string) => norm(s).replace(/[.,!?;:'"`’()«»]/g, '')
export const isRight = (input: string, answer: string) => {
  const a = clean(input)
  return !!a && answer.split(/[,;/]/).some((x) => clean(x) === a)
}

export default function Play() {
  const { mode = 'cards', deck = 'all' } = useParams()
  const me = useMe()!
  const nav = useNavigate()
  const [round, setRound] = useState(0)
  const { pool, set } = useMemo(() => {
    const db = getDB()
    const decks = db.decks.filter((d) => d.ownerId === me.id && (deck === 'all' || d.id === deck))
    const lang = Object.fromEntries(decks.map((d) => [d.id, d.src]))
    const pool: W[] = db.words.filter((w) => lang[w.deckId]).map((w) => ({ ...w, lang: lang[w.deckId] }))
    return { pool, set: pickWeighted(pool, mode === 'match' ? 5 : 10) as W[] }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, deck, mode])
  const [i, setI] = useState(0)
  const [wrong, setWrong] = useState<W[]>([])
  const [right, setRight] = useState(0)
  const meta = MODES.find((m) => m.id === mode)!
  const finished = mode === 'match' ? i > 0 : i >= set.length

  const answer = (w: W, ok: boolean, input?: string) => {
    record(w.id, mode, input, mode === "cards" ? ok : undefined)
    if (ok) setRight((r) => r + 1)
    else setWrong((x) => (x.some((y) => y.id === w.id) ? x : [...x, w]))
  }
  const restart = () => { setRound((r) => r + 1); setI(0); setWrong([]); setRight(0) }

  if (pool.length < (mode === 'choice' ? 4 : 2)) return <><Header back /><Empty title="So'z yetarli emas" text={mode === 'choice' ? "Bu o'yin uchun kamida 4 ta so'z kerak." : "Kamida 2 ta so'z qo'shing."} action={<Link to="/decks" className="btn-dark">Lug'atlarga</Link>} /></>

  if (finished) {
    const total = right + wrong.length
    return (
      <>
        <Header back="/" />
        <div className="card p-8 text-center mt-4">
          <p className="label">{meta.t} yakunlandi</p>
          <p className="text-6xl font-extrabold tracking-tight mt-3">{total ? Math.round((right / total) * 100) : 0}%</p>
          <p className="text-mute mt-2">{right} to'g'ri · {wrong.length} xato</p>
        </div>
        {wrong.length > 0 && <>
          <h3 className="font-bold mt-6 mb-3">Takrorlash kerak</h3>
          <div className="space-y-2">{wrong.map((w) => (
            <div key={w.id} className="card flex items-center p-2 pl-5"><div className="flex-1"><p className="font-semibold">{w.term}</p><p className="text-sm text-mute">{w.meaning}</p></div>
              <button className="size-10 rounded-full grid place-items-center hover:bg-soft" onClick={() => speak(w.term, w.lang)}><Icon n="sound" s={18} /></button></div>
          ))}</div>
        </>}
        <div className="grid grid-cols-2 gap-2 mt-6">
          <button className="btn-light" onClick={() => nav(-1)}>Chiqish</button>
          <button className="btn-dark" onClick={restart}>Yana o'ynash</button>
        </div>
      </>
    )
  }

  const w = set[i]
  const next = () => setI((x) => x + 1)
  return (
    <>
      <Header back right={<span className="text-sm font-semibold text-mute">{mode === 'match' ? meta.t : `${i + 1} / ${set.length}`}</span>} />
      {mode !== 'match' && <div className="h-1.5 rounded-full bg-line overflow-hidden mb-6"><div className="h-full bg-ink transition-all" style={{ width: (i / set.length) * 100 + '%' }} /></div>}
      {mode === 'cards' && <Cards key={w.id + round} w={w} onDone={(ok, inp) => { answer(w, ok, inp); next() }} />}
      {mode === 'choice' && <Choice key={w.id + round} w={w} pool={pool} onDone={(ok, inp) => { answer(w, ok, inp); next() }} />}
      {(mode === 'write' || mode === 'listen') && <Write key={w.id + round} w={w} listen={mode === 'listen'} onDone={(ok, inp) => { answer(w, ok, inp); next() }} />}
      {mode === 'match' && <Match key={round} set={set} onAnswer={answer} onDone={() => setI(1)} />}
    </>
  )
}

function Cards({ w, onDone }: { w: W; onDone: (ok: boolean, input?: string) => void }) {
  const [flip, setFlip] = useState(false)
  return (
    <>
      <button onClick={() => setFlip((f) => !f)} className="block w-full h-[46dvh] min-h-72 [perspective:1200px]">
        <div className={`flip relative size-full ${flip ? 'on' : ''}`}>
          <div className="face absolute inset-0 card grid place-items-center p-8">
            <div><p className="text-[34px] font-extrabold tracking-tight break-words">{w.term}</p><p className="label mt-3">Bosing — tarjimani ko'rish</p></div>
          </div>
          <div className="face back absolute inset-0 rounded-[28px] bg-ink text-white grid place-items-center p-8">
            <div><p className="text-white/50 text-sm mb-2">{w.term}</p><p className="text-[30px] font-bold break-words">{w.meaning}</p></div>
          </div>
        </div>
      </button>
      <div className="flex justify-center my-4"><button className="icon-btn" onClick={() => speak(w.term, w.lang)}><Icon n="sound" /></button></div>
      <div className="grid grid-cols-2 gap-2">
        <button className="btn-light" onClick={() => onDone(false)}>Bilmayman</button>
        <button className="btn-dark" onClick={() => onDone(true)}>Bilaman</button>
      </div>
    </>
  )
}

export function Options({ opts, correct, onPick, picked }: { opts: string[]; correct: string; onPick: (o: string) => void; picked: string | null }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { const i = Number(e.key) - 1; if (picked == null && opts[i] != null) onPick(opts[i]) }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  }, [opts, picked, onPick])
  return (
    <div className="grid sm:grid-cols-2 gap-2.5">
      {opts.map((o, i) => {
        const st = picked == null ? 'hover:border-ink/40 hover:-translate-y-0.5' : o === correct ? 'bg-emerald-600 text-white border-emerald-600 bump' : o === picked ? 'border-red-400 bg-red-50 text-red-700 shake' : 'opacity-40'
        return (
          <button key={o} disabled={picked != null} onClick={() => onPick(o)} className={`card text-left pl-3 pr-5 py-3.5 font-semibold flex items-center gap-3 transition ${st}`}>
            <span className={`size-9 rounded-xl grid place-items-center text-sm font-bold shrink-0 ${picked != null && o === correct ? 'bg-white/20' : 'bg-soft'}`}>{picked != null && o === correct ? <Icon n="check" s={16} w={2.6} /> : String.fromCharCode(65 + i)}</span>
            <span className="flex-1 break-words">{o}</span>
          </button>
        )
      })}
    </div>
  )
}

function Choice({ w, pool, onDone }: { w: W; pool: W[]; onDone: (ok: boolean, input?: string) => void }) {
  const [picked, setPicked] = useState<string | null>(null)
  const opts = useMemo(() => {
    const others = shuffle([...new Set(pool.filter((x) => x.meaning !== w.meaning).map((x) => x.meaning))]).slice(0, 3)
    return shuffle([w.meaning, ...others])
  }, [w, pool])
  return (
    <>
      <div className="card p-8 text-center mb-5">
        <p className="label">Tarjimasini tanlang</p>
        <p className="text-[32px] font-extrabold tracking-tight mt-2 break-words">{w.term}</p>
        <button className="icon-btn mx-auto mt-4" onClick={() => speak(w.term, w.lang)}><Icon n="sound" /></button>
      </div>
      <Options opts={opts} correct={w.meaning} picked={picked} onPick={(o) => { setPicked(o); setTimeout(() => onDone(o === w.meaning, o), o === w.meaning ? 650 : 1400) }} />
    </>
  )
}

function Write({ w, listen, onDone }: { w: W; listen: boolean; onDone: (ok: boolean, input?: string) => void }) {
  const [v, setV] = useState('')
  const [res, setRes] = useState<boolean | null>(null)
  const target = listen ? w.term : w.meaning
  useEffect(() => { if (listen) setTimeout(() => speak(w.term, w.lang), 250) }, [listen, w])
  function submit(e: React.FormEvent) {
    e.preventDefault()
    if (res != null) return onDone(res, v)
    setRes(isRight(v, target))
  }
  return (
    <form onSubmit={submit}>
      <div className="card p-8 text-center mb-5">
        <p className="label">{listen ? "Eshiting va so'zni yozing" : 'Tarjimasini yozing'}</p>
        {listen
          ? <button type="button" className="size-20 rounded-full bg-ink text-white grid place-items-center mx-auto mt-4" onClick={() => speak(w.term, w.lang)}><Icon n="sound" s={30} /></button>
          : <p className="text-[32px] font-extrabold tracking-tight mt-2 break-words">{w.term}</p>}
        {listen && res == null && <p className="text-sm text-mute mt-3">Ma'nosi: {w.meaning}</p>}
      </div>
      <input className={`input text-center !text-lg ${res === true ? '!border-ink' : res === false ? '!border-red-300' : ''}`} value={v} onChange={(e) => setV(e.target.value)} readOnly={res != null} autoFocus autoCapitalize="none" autoComplete="off" placeholder="Javob" />
      {res != null && <p className={`text-center mt-3 font-semibold ${res ? '' : 'text-red-600'}`}>{res ? "To'g'ri!" : `To'g'ri javob: ${target}`}</p>}
      <div className="grid grid-cols-2 gap-2 mt-5">
        <button type="button" className="btn-light" onClick={() => (res == null ? setRes(false) : onDone(res, v))}>{res == null ? "Bilmayman" : 'Keyingi'}</button>
        <button className="btn-dark" disabled={res == null && !v.trim()}>{res == null ? 'Tekshirish' : 'Davom'}</button>
      </div>
    </form>
  )
}

function Match({ set, onAnswer, onDone }: { set: W[]; onAnswer: (w: W, ok: boolean, input?: string) => void; onDone: () => void }) {
  const right = useMemo(() => shuffle(set), [set])
  const [sel, setSel] = useState<string | null>(null)
  const [done, setDone] = useState<string[]>([])
  const [bad, setBad] = useState<string | null>(null)
  const [missed, setMissed] = useState<string[]>([])
  function pick(id: string) {
    if (!sel) return
    const w = set.find((x) => x.id === sel)!
    if (id === sel) {
      const nd = [...done, id]
      setDone(nd); setSel(null)
      if (!missed.includes(id)) onAnswer(w, true, w.meaning)
      if (nd.length === set.length) setTimeout(onDone, 400)
    } else {
      setBad(id); setTimeout(() => setBad(null), 500)
      if (!missed.includes(sel)) { setMissed([...missed, sel]); onAnswer(w, false, set.find((x) => x.id === id)!.meaning) }
    }
  }
  const cls = (on: boolean, off: boolean, err = false) => `card min-h-16 px-4 py-3 text-sm font-semibold text-left transition ${off ? 'opacity-0 pointer-events-none' : on ? 'bg-ink text-white border-ink' : err ? 'border-red-300 bg-red-50' : 'hover:border-ink/30'}`
  return (
    <>
      <p className="text-mute mb-5">So'z va tarjimasini juftlang.</p>
      <div className="grid grid-cols-2 gap-2.5">
        <div className="grid gap-2.5">{set.map((w) => <button key={w.id} className={cls(sel === w.id, done.includes(w.id))} onClick={() => { setSel(w.id); speak(w.term, w.lang) }}>{w.term}</button>)}</div>
        <div className="grid gap-2.5">{right.map((w) => <button key={w.id} className={cls(false, done.includes(w.id), bad === w.id)} onClick={() => pick(w.id)}>{w.meaning}</button>)}</div>
      </div>
    </>
  )
}
