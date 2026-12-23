import { useState } from 'react'
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom'
import { addWords, deleteDeck, shareDeck, deleteWord, editWord, findDup, norm, parseBulk, updateDeck, useDB, useMe, type Word } from '../lib/store'
import { Flag, langName, speak } from '../lib/langs'
import { Empty, Header, Icon, Sheet } from '../components/ui'
import { MODES } from './Home'
import { GAMES } from './Games'
import { LangPills } from './Decks'

export default function DeckView() {
  const { id } = useParams()
  const me = useMe()!
  const db = useDB((d) => d)
  const nav = useNavigate()
  const deck = db.decks.find((d) => d.id === id && d.ownerId === me.id)
  const [term, setTerm] = useState('')
  const [meaning, setMeaning] = useState('')
  const [msg, setMsg] = useState('')
  const [bulk, setBulk] = useState(false)
  const [bulkText, setBulkText] = useState('')
  const [edit, setEdit] = useState<Word | null>(null)
  const [settings, setSettings] = useState(false)
  const [q, setQ] = useState('')
  const [filter, setFilter] = useState<'all' | 'new' | 'mid' | 'done'>('all')
  const [share, setShare] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)
  const [dName, setDName] = useState(deck?.name ?? '')
  const [dSrc, setDSrc] = useState(deck?.src ?? 'de')
  const [dTgt, setDTgt] = useState(deck?.tgt ?? 'uz')
  if (!deck) return <Navigate to="/decks" replace />
  const words = db.words.filter((w) => w.deckId === deck.id)
  const lvl = (w: Word) => (w.box >= 4 ? 'done' : w.box > 0 ? 'mid' : 'new')
  const cnt = { all: words.length, new: words.filter((w) => lvl(w) === 'new').length, mid: words.filter((w) => lvl(w) === 'mid').length, done: words.filter((w) => lvl(w) === 'done').length }
  const pct = words.length ? Math.round((cnt.done / words.length) * 100) : 0
  const shown = words.filter((w) => (filter === 'all' || lvl(w) === filter) && (!q || norm(w.term + ' ' + w.meaning).includes(norm(q))))

  async function add(e: React.FormEvent) {
    e.preventDefault()
    if (!term.trim() || !meaning.trim()) return
    const dup = findDup(deck!.id, term)
    if (dup) { setMsg(`“${dup.term}” allaqachon bor: ${dup.meaning}`); return }
    try {
      await addWords(deck!.id, [{ term, meaning }])
      setTerm(''); setMeaning(''); setMsg('')
      document.getElementById('term')?.focus()
    } catch (x) { setMsg((x as Error).message) }
  }

  const preview = bulkText ? parseBulk(bulkText) : []
  const seen = new Set<string>()
  const rows = preview.map((p) => {
    if (!p) return { p, st: 'bad' as const }
    const k = norm(p.term)
    const st = findDup(deck.id, p.term) || seen.has(k) ? ('dup' as const) : ('ok' as const)
    seen.add(k)
    return { p, st }
  })
  const okRows = rows.filter((r) => r.st === 'ok')

  async function importBulk() {
    try {
      await addWords(deck!.id, okRows.map((r) => r.p!))
      setMsg(`${okRows.length} ta so'z qo'shildi`)
      setBulk(false); setBulkText('')
    } catch (x) { alert((x as Error).message) }
  }

  async function saveEdit(e: React.FormEvent) {
    e.preventDefault()
    if (!edit) return
    if (findDup(deck!.id, edit.term, edit.id)) { alert("Bu so'z lug'atda allaqachon bor"); return }
    try { await editWord(edit.id, edit.term, edit.meaning); setEdit(null) } catch (x) { alert((x as Error).message) }
  }

  return (
    <>
      <Header back="/decks" right={<div className="flex gap-2"><button className="icon-btn" aria-label="Ulashish" onClick={() => shareDeck(deck.id).then((r) => { setCopied(false); setShare(r.code) }, (x) => alert(x.message))}><Icon n="link" s={18} /></button><button className="icon-btn" onClick={() => { setDName(deck.name); setDSrc(deck.src); setDTgt(deck.tgt); setSettings(true) }} aria-label="Sozlash"><Icon n="edit" s={18} /></button></div>} />
      <div className="card bg-ink text-white border-ink p-6 sm:p-7 rise">
        <div className="flex items-center gap-3">
          <span className="flex -space-x-3"><Flag code={deck.src} size={44} /><Flag code={deck.tgt} size={44} /></span>
          <span className="text-white/60 text-sm font-medium">{langName(deck.src)} → {langName(deck.tgt)}</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight leading-tight mt-4 break-words">{deck.name}</h1>
        <div className="flex items-end justify-between mt-5">
          <p className="text-white/60 text-sm">{words.length} so'z · {cnt.done} yodlangan</p>
          <p className="text-3xl font-extrabold">{pct}%</p>
        </div>
        <div className="h-2.5 rounded-full bg-white/15 mt-2 overflow-hidden"><div className="h-full bg-white rounded-full transition-all" style={{ width: pct + '%' }} /></div>
        {words.length >= 4 && <Link to={`/play/choice/${deck.id}`} className="mt-5 h-13 rounded-full bg-white text-ink font-bold grid place-items-center hover:bg-white/90">Mashqni boshlash</Link>}
      </div>

      {words.length >= 2 && <>
        <p className="font-bold mt-6 mb-2">Mashq va o'yinlar</p>
        <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
          {[...MODES.map((m) => ({ ...m, to: `/play/${m.id}/${deck.id}` })), ...GAMES.filter((g) => words.length >= g.min).map((g) => ({ ...g, to: `/game/${g.id}/${deck.id}` }))].map((m) => (
            <Link key={m.id} to={m.to} className="card p-3 flex flex-col items-center text-center gap-2 hover:border-ink/40 hover:-translate-y-0.5 transition">
              <span className="size-10 rounded-2xl bg-soft grid place-items-center"><Icon n={m.n} s={18} /></span>
              <span className="text-xs font-semibold leading-tight">{m.t}</span>
            </Link>
          ))}
        </div>
      </>}

      <p className="font-bold mt-6 mb-2">So'z qo'shish</p>
      <form onSubmit={add} className="card p-4 space-y-2.5">
        <div className="grid grid-cols-2 gap-2">
          <input id="term" className="input" placeholder={langName(deck.src)} value={term} onChange={(e) => { setTerm(e.target.value); setMsg('') }} />
          <input className="input" placeholder={langName(deck.tgt)} value={meaning} onChange={(e) => setMeaning(e.target.value)} />
        </div>
        {msg && <p className="text-sm px-1 text-mute">{msg}</p>}
        <div className="flex gap-2">
          <button className="btn-dark flex-1 !h-12" disabled={!term.trim() || !meaning.trim()}><Icon n="plus" s={18} /> Qo'shish</button>
          <button type="button" className="btn-light !h-12" onClick={() => setBulk(true)}><Icon n="list" s={18} /> Ko'p so'z</button>
        </div>
      </form>

      {words.length > 0 && (
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar mt-6">
          {([['all', 'Hammasi'], ['new', 'Yangi'], ['mid', "O'rganilmoqda"], ['done', 'Yodlangan']] as const).map(([k, l]) => (
            <button key={k} onClick={() => setFilter(k)} className={`shrink-0 h-10 px-4 rounded-full text-sm font-semibold transition ${filter === k ? 'bg-ink text-white' : 'bg-white border border-line hover:bg-soft'}`}>{l} <span className={filter === k ? 'text-white/60' : 'text-mute'}>{cnt[k]}</span></button>
          ))}
        </div>
      )}
      {words.length > 6 && (
        <label className="flex items-center gap-2 h-12 rounded-full bg-white border border-line px-4 text-mute mt-3">
          <Icon n="search" s={18} />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="So'z qidirish" className="bg-transparent outline-none flex-1 text-ink" />
        </label>
      )}

      <div className="mt-4 space-y-2">
        {!words.length && <Empty title="Lug'at bo'sh" text="Yuqorida so'z qo'shing yoki ro'yxatni birdan joylang." />}
        {words.length > 0 && !shown.length && <p className="text-center text-mute py-6 text-sm">Bu bo'limda so'z yo'q</p>}
        {shown.map((w) => (
          <div key={w.id} className="card flex items-center gap-2 p-2 pl-5">
            <div className="flex-1 min-w-0 py-1.5">
              <p className="font-semibold truncate">{w.term}</p>
              <p className="text-sm text-mute truncate">{w.meaning}</p>
            </div>
            <span className={`hidden sm:inline text-[11px] font-bold rounded-full px-2.5 py-1 mr-1 ${lvl(w) === 'done' ? 'bg-ink text-white' : lvl(w) === 'mid' ? 'bg-soft' : 'border border-line text-mute'}`}>{lvl(w) === 'done' ? 'Yodlangan' : lvl(w) === 'mid' ? `${w.box}/4` : 'Yangi'}</span>
            <span className="sm:hidden flex gap-0.5 mr-1">{[1, 2, 3, 4].map((i) => <span key={i} className={`w-1 h-4 rounded-full ${i <= w.box ? 'bg-ink' : 'bg-line'}`} />)}</span>
            <button className="size-10 rounded-full grid place-items-center hover:bg-soft" onClick={() => speak(w.term, deck.src)} aria-label="Talaffuz"><Icon n="sound" s={18} /></button>
            <button className="size-10 rounded-full grid place-items-center hover:bg-soft" onClick={() => setEdit({ ...w })} aria-label="Tahrirlash"><Icon n="edit" s={18} /></button>
            <button className="size-10 rounded-full grid place-items-center hover:bg-soft" onClick={() => confirm(`“${w.term}” o'chirilsinmi?`) && deleteWord(w.id).catch((x) => alert(x.message))} aria-label="O'chirish"><Icon n="trash" s={18} /></button>
          </div>
        ))}
      </div>

      <Sheet open={bulk} onClose={() => setBulk(false)} title="Ko'p so'zni joylash">
        <p className="text-sm text-mute mb-3">Har qatorda bitta: <b className="text-ink">Haus - uy</b>. Ajratuvchi: “-”, “—”, “=”, “:” yoki Tab.</p>
        <textarea className="input !h-44 py-3 resize-none font-mono text-sm" value={bulkText} onChange={(e) => setBulkText(e.target.value)} placeholder={'Haus - uy\nBaum - daraxt\nWasser - suv'} autoFocus />
        {rows.length > 0 && (
          <div className="mt-3 max-h-40 overflow-y-auto rounded-2xl border border-line divide-y divide-line text-sm">
            {rows.map((r, i) => (
              <div key={i} className={`flex justify-between gap-3 px-4 py-2 ${r.st !== 'ok' ? 'text-mute' : ''}`}>
                <span className="truncate">{r.p ? `${r.p.term} — ${r.p.meaning}` : bulkText.split('\n').filter((l) => l.trim())[i]}</span>
                <span className="shrink-0 text-xs font-medium">{r.st === 'ok' ? 'yangi' : r.st === 'dup' ? 'takror' : 'xato format'}</span>
              </div>
            ))}
          </div>
        )}
        <button className="btn-dark w-full mt-4" disabled={!okRows.length} onClick={importBulk}>{okRows.length} ta so'zni qo'shish</button>
      </Sheet>

      <Sheet open={!!edit} onClose={() => setEdit(null)} title="So'zni tahrirlash">
        {edit && <form onSubmit={saveEdit} className="space-y-3">
          <input className="input" value={edit.term} onChange={(e) => setEdit({ ...edit, term: e.target.value })} />
          <input className="input" value={edit.meaning} onChange={(e) => setEdit({ ...edit, meaning: e.target.value })} />
          <button className="btn-dark w-full" disabled={!edit.term.trim() || !edit.meaning.trim()}>Saqlash</button>
        </form>}
      </Sheet>

      <Sheet open={!!share} onClose={() => setShare(null)} title="Lug'atni ulashish">
        <p className="text-sm text-mute text-center">Do'stingiz shu kod yoki havola orqali lug'atingiz nusxasini oladi. Sizning lug'atingiz o'zgarmaydi.</p>
        <div className="flex justify-center gap-1.5 my-6">{[...(share ?? '')].map((c, i) => <span key={i} className="w-11 h-14 rounded-2xl bg-ink text-white grid place-items-center text-2xl font-black">{c}</span>)}</div>
        <button className="btn-dark w-full" onClick={() => { navigator.clipboard?.writeText(`${location.origin}/import?code=${share}`); setCopied(true) }}><Icon n="copy" s={18} />{copied ? 'Nusxalandi' : 'Havolani nusxalash'}</button>
      </Sheet>

      <Sheet open={settings} onClose={() => setSettings(false)} title="Lug'at sozlamalari">
        <div className="space-y-4">
          <input className="input" value={dName} onChange={(e) => setDName(e.target.value)} />
          <LangPills src={dSrc} tgt={dTgt} setSrc={setDSrc} setTgt={setDTgt} recent={[]} />
          <button className="btn-dark w-full" onClick={() => updateDeck(deck.id, { name: dName.trim() || deck.name, src: dSrc, tgt: dTgt }).then(() => setSettings(false), (x) => alert(x.message))}>Saqlash</button>
          <button className="btn-light w-full !text-red-600" onClick={() => { if (confirm("Lug'at va undagi barcha so'zlar o'chirilsinmi?")) { deleteDeck(deck.id).then(() => nav('/decks'), (x) => alert(x.message)) } }}>Lug'atni o'chirish</button>
        </div>
      </Sheet>
    </>
  )
}
