import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { importShared, peekShared, type SharedDeck } from '../lib/store'
import { Flag, langName } from '../lib/langs'
import { Header } from '../components/ui'

export default function ImportDeck() {
  const [sp] = useSearchParams()
  const nav = useNavigate()
  const [code, setCode] = useState(sp.get('code') ?? '')
  const [deck, setDeck] = useState<SharedDeck | null>(null)
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  async function look(c = code) {
    setErr(''); setDeck(null)
    try { setDeck(await peekShared(c)) } catch (e) { setErr((e as Error).message) }
  }
  useEffect(() => { if (sp.get('code')) look(sp.get('code')!) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Header back="/decks" />
      <h1 className="text-[34px] font-extrabold tracking-tight leading-tight">Lug'at qo'shish</h1>
      <p className="text-mute mt-1 mb-6">Do'stingiz ulashgan kod orqali uning lug'atini o'zingizga nusxalang.</p>
      <form onSubmit={(e) => { e.preventDefault(); look() }} className="flex gap-2">
        <input className="input uppercase tracking-[.2em] font-semibold" maxLength={8} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="KOD" />
        <button className="btn-dark shrink-0" disabled={code.trim().length < 8}>Ko'rish</button>
      </form>
      {err && <p className="text-sm text-red-600 mt-3 px-1">{err}</p>}
      {deck && (
        <div className="card p-5 mt-5">
          <div className="flex items-center gap-3">
            <span className="flex -space-x-3"><Flag code={deck.src} size={40} /><Flag code={deck.tgt} size={40} /></span>
            <div className="flex-1 min-w-0">
              <p className="font-bold truncate">{deck.name}</p>
              <p className="text-sm text-mute">{langName(deck.src)} → {langName(deck.tgt)} · {deck.words} so'z · {deck.owner}</p>
            </div>
          </div>
          <div className="mt-4 rounded-2xl bg-soft/70 divide-y divide-line text-sm">
            {deck.sample.map((w, i) => <div key={i} className="flex justify-between gap-3 px-4 py-2.5"><b className="truncate">{w.term}</b><span className="text-mute truncate">{w.meaning}</span></div>)}
          </div>
          <button className="btn-dark w-full mt-5" disabled={busy} onClick={async () => {
            setBusy(true)
            try { nav(`/decks/${await importShared(code)}`) } catch (e) { setErr((e as Error).message) } finally { setBusy(false) }
          }}>Lug'atlarimga qo'shish</button>
        </div>
      )}
    </>
  )
}
