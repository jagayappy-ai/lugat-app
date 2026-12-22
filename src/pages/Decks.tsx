import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { createDeck, useDB, useMe } from '../lib/store'
import { Flag, langName } from '../lib/langs'
import { Empty, Header, Icon, LangSheet, Sheet } from '../components/ui'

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

  async function create(e: React.FormEvent) {
    e.preventDefault()
    try {
      const id = await createDeck(name.trim() || `${langName(src)} so'zlari`, src, tgt)
      setOpen(false); setName('')
      nav(`/decks/${id}`)
    } catch (x) { alert((x as Error).message) }
  }

  return (
    <>
      <Header right={<div className="flex gap-2"><Link to="/import" className="btn-light !h-11 !px-4 text-sm"><Icon n="copy" s={16} /> Kod bilan</Link><button className="btn-dark !h-11 !px-5" onClick={() => setOpen(true)}><Icon n="plus" s={18} /> Yangi</button></div>} />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight mb-1">Lug'atlar</h1>
      <p className="text-mute mb-6">So'zlaringizni to'plamlarga ajrating.</p>

      {!decks.length ? (
        <Empty title="Hali lug'at yo'q" text="Masalan: “Nemis A1” yoki “IELTS so'zlari”." action={<button className="btn-dark" onClick={() => setOpen(true)}>Lug'at yaratish</button>} />
      ) : (
        <div className="grid gap-3">
          {decks.map((d) => {
            const ws = db.words.filter((w) => w.deckId === d.id)
            const learned = ws.filter((w) => w.box >= 4).length
            return (
              <Link key={d.id} to={`/decks/${d.id}`} className="card p-5 hover:border-ink/30 transition">
                <div className="flex items-center gap-3">
                  <span className="flex -space-x-3"><Flag code={d.src} size={40} /><Flag code={d.tgt} size={40} /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold truncate">{d.name}</p>
                    <p className="text-sm text-mute">{langName(d.src)} → {langName(d.tgt)}</p>
                  </div>
                  <span className="rotate-180 text-mute"><Icon n="back" s={18} /></span>
                </div>
                <div className="flex items-center gap-3 mt-4">
                  <div className="flex-1 h-1.5 rounded-full bg-soft overflow-hidden"><div className="h-full bg-ink" style={{ width: ws.length ? (learned / ws.length) * 100 + '%' : 0 }} /></div>
                  <span className="text-xs text-mute">{learned}/{ws.length} yodlangan</span>
                </div>
              </Link>
            )
          })}
        </div>
      )}

      <Sheet open={open} onClose={() => setOpen(false)} title="Yangi lug'at">
        <form onSubmit={create} className="space-y-4">
          <div><p className="label mb-2">Nomi</p><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Masalan: Nemis A1" autoFocus /></div>
          <div><p className="label mb-2">Tillar</p><LangPills src={src} tgt={tgt} setSrc={setSrc} setTgt={setTgt} recent={recent} /></div>
          <button className="btn-dark w-full !mt-6">Yaratish</button>
        </form>
      </Sheet>
    </>
  )
}
