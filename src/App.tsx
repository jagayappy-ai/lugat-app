import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { loadAll, useDB, useMe } from './lib/store'
import { Shell } from './components/ui'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Decks from './pages/Decks'
import DeckView from './pages/DeckView'
import Play from './pages/Play'
import Stats from './pages/Stats'
import BattlePage from './pages/Battle'
import Admin from './pages/Admin'
import Games from './pages/Games'
import ImportDeck from './pages/ImportDeck'

export default function App() {
  const me = useMe()
  const ready = useDB((d) => d.ready)
  useEffect(() => { loadAll() }, [])
  if (!ready) return <div className="min-h-dvh grid place-items-center"><span className="size-6 rounded-full border-2 border-ink border-t-transparent animate-spin" /></div>
  if (!me || me.blocked) {
    return (
      <Routes>
        <Route path="/login" element={<Auth mode="login" />} />
        <Route path="/register" element={<Auth mode="register" />} />
        <Route path="*" element={<Navigate to="/login" replace state={{ from: location.pathname + location.search }} />} />
      </Routes>
    )
  }
  return (
    <Shell admin={me.role === 'admin'}>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/decks" element={<Decks />} />
        <Route path="/decks/:id" element={<DeckView />} />
        <Route path="/play/:mode/:deck" element={<Play />} />
        <Route path="/game/:mode/:deck" element={<Games />} />
        <Route path="/import" element={<ImportDeck />} />
        <Route path="/stats" element={<Stats />} />
        <Route path="/battle" element={<BattlePage />} />
        <Route path="/admin" element={me.role === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  )
}
