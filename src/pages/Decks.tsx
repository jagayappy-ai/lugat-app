import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { addWords, createDeck, norm, useDB, useMe } from '../lib/store'
import { STARTER } from '../lib/starter'
import { Flag, langName } from '../lib/langs'
import { Header, Icon, LangSheet, Sheet } from '../components/ui'

export function LangPills({ src, tgt, setSrc, setTgt, recent }: { src: string; tgt: string; setSrc: (c: string) => void; setTgt: (c: string) => void; recent: string[] }) {
  const [open, setOpen] = useState<'src' | 'tgt' | null>(null)
  const Pill = ({ k, c, l }: { k: 'src' | 'tgt'; c: string; l: string }) => (
    <button type="button" onClick={() => setOpen(k)} className="flex-1 flex items-center gap-2.5 h-14 pl-2 pr-3 rounded-full bg-soft hover:bg-line/60 min-w-0">
      <Flag code={c} size={40} />
      <span className="text-left leading-tight flex-1 min-w-0"><span className="block text-[11px] text-mute">{l}</span><span className="block text-sm font-semibold truncate">{langName(c)}</span></span>
      <Icon n="chevron" s={16} />
    </button>
  )
  return (
    <>
      <div className="flex items-center gap-2">
        <Pill k="src" c={src} l="Qaysi tildan" />
        <button type="button" className="icon-btn shrink-0" onClick={() => { setSrc(tgt); setTgt(src) }} aria-label="Almashtirish"><Icon n="swap" s={18} /></button>
        <Pill k="tgt" c={tgt} l="Qaysi tilga" />
      </div>
      <LangSheet open={open === 'src'} onClose={() => setOpen(null)} value={src} onPick={setSrc} title="Qaysi tildan" recent={recent} />
      <LangSheet open={open === 'tgt'} onClose={() => setOpen(null)} value={tgt} onPick={setTgt} title="Qaysi tilga" recent={recent} />
    </>
  )
}

export default function Decks() {
  const me = useMe()!
  const db = useDB((d) => d)
  const nav = useNavigate()
  const decks = db.decks.filter((d) => d.ownerId === me.id)
  const recent = [...new Set(decks.flatMap((d) => [d.src, d.tgt]))].slice(0, 3)
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [src, setSrc] = useState('de')
  const [tgt, setTgt] = useState('uz')
  const [q, setQ] = useState('')
  const [busy, setBusy] = useState('')

  async function create(e: React.FormEvent) {
    e.preventDefault()
    try {
      const id = await createDeck(name.trim() || `${langName(src)} so'zlari`, src, tgt)
      setOpen(false); setName('')
      nav(`/decks/${id}`)
    } catch (x) { alert((x as Error).message) }
  }

  const allWords = db.words.filter((w) => decks.some((d) => d.id === w.deckId))
  const learnedAll = allWords.filter((w) => w.box >= 4).length
  const shown = q ? decks.filter((d) => norm(d.name).includes(norm(q))) : decks
  const missing = STARTER.filter((s) => !decks.some((d) => d.name === s.name))

  async function addStarter(s: (typeof STARTER)[number]) {
    setBusy(s.id)
    try { const id = await createDeck(s.name, s.src, 'uz'); await addWords(id, s.words) } catch (x) { alert((x as Error).message) }
    setBusy('')
  }

  return (
    <div className="lg:max-w-3xl">
      <Header right={<Link to="/import" className="btn-light !h-11 !px-4 text-sm"><Icon n="copy" s={16} /> Kod bilan olish</Link>} />
      <div className="card bg-ink text-white border-ink p-6 sm:p-7 rise">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-white/55 text-sm font-medium">Sizning to'plamlaringiz</p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight mt-1">Lug'atlar</h1>
          </div>
          <button className="h-12 px-5 rounded-full bg-white text-ink font-bold flex items-center gap-2 hover:bg-white/90 shrink-0" onClick={() => setOpen(true)}><Icon n="plus" s={18} w={2.4} /> Yangi</button>
        </div>
        <div className="grid grid-cols-3 gap-2 mt-6">
          {[["Lug'at", decks.length], ["So'z", allWords.length], ['Yodlangan', allWords.length ? Math.round((learnedAll / allWords.length) * 100) + '%' : '0%']].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-white/10 px-4 py-3"><p className="text-white/55 text-xs">{l}</p><p className="text-2xl font-extrabold">{v}</p></div>
          ))}
        </div>
      </div>

      {decks.length > 3 && (
        <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mt-4">
          <Icon n="search" s={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Lug'at qidirish" className="bg-transparent outline-none flex-1 text-ink" />
        </label>
      )}

      <div className="grid sm:grid-cols-2 gap-3 mt-4">
        {shown.map((d, i) => {
          const ws = db.words.filter((w) => w.deckId === d.id)
          const learned = ws.filter((w) => w.box >= 4).length
          const p = ws.length ? Math.round((learned / ws.length) * 100) : 0
          return (
            <Link key={d.id} to={`/decks/${d.id}`} className="card p-5 flex flex-col hover:border-ink/40 hover:-translate-y-0.5 transition rise" style={{ animationDelay: i * 0.04 + 's' }}>
              <div className="flex items-start justify-between">
                <span className="flex -space-x-3"><Flag code={d.src} size={48} /><Flag code={d.tgt} size={48} /></span>
                <span className="text-2xl font-extrabold tabular-nums">{p}%</span>
              </div>
              <p className="font-extrabold text-lg mt-4 leading-tight line-clamp-2">{d.name}</p>
              <p className="text-sm text-mute mt-0.5">{langName(d.src)} → {langName(d.tgt)}</p>
              <div className="h-2 rounded-full bg-soft overflow-hidden mt-4"><div className="h-full bg-ink rounded-full" style={{ width: p + '%' }} /></div>
              <div className="flex justify-between text-xs text-mute mt-2"><span>{ws.length} so'z</span><span>{learned} yodlangan</span></div>
            </Link>
          )
        })}
        <button onClick={() => setOpen(true)} className="rounded-[28px] border-2 border-dashed border-line p-5 min-h-48 flex flex-col items-center justify-center gap-3 text-mute hover:border-ink/40 hover:text-ink transition">
          <span className="size-12 rounded-full bg-white border border-line grid place-items-center"><Icon n="plus" s={22} /></span>
          <span className="font-bold">Yangi lug'at yaratish</span>
        </button>
      </div>

      {missing.length > 0 && <>
        <h3 className="text-xl font-extrabold mt-9">Tayyor lug'atlar</h3>
        <p className="text-sm text-mute mb-3">Bir bosishda qo'shiladi</p>
        <div className="grid sm:grid-cols-2 gap-3">
          {missing.map((s) => (
            <button key={s.id} disabled={!!busy} onClick={() => addStarter(s)} className="card p-4 flex items-center gap-3 text-left hover:border-ink/40 transition disabled:opacity-60">
              <Flag code={s.src} size={44} />
              <div className="flex-1 min-w-0"><p className="font-bold leading-tight">{s.name}</p><p className="text-sm text-mute truncate">{s.words.slice(0, 4).map((w) => w.term).join(', ')}…</p></div>
              {busy === s.id ? <span className="size-5 rounded-full border-2 border-ink border-t-transparent animate-spin" /> : <span className="size-9 rounded-full bg-ink text-white grid place-items-center shrink-0"><Icon n="plus" s={16} /></span>}
            </button>
          ))}
        </div>
      </>}

      <Sheet open={open} onClose={() => setOpen(false)} title="Yangi lug'at">
        <form onSubmit={create} className="space-y-4">
          <div><p className="label mb-2">Nomi</p><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan: Nemis A1" autoFocus /></div>
          <div><p className="label mb-2">Tillar</p><LangPills src={src} tgt={tgt} setSrc={setSrc} setTgt={setTgt} recent={recent} /></div>
          <button className="btn-dark w-full !mt-6">Yaratish</button>
        </form>
      </Sheet>
    </div>
  )
}
