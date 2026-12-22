import { Navigate, Route, Routes } from 'react-router-dom'
import { useMe } from './lib/store'
import { Shell } from './components/ui'
import Auth from './pages/Auth'
import Home from './pages/Home'
import Decks from './pages/Decks'
import DeckView from './pages/DeckView'
import Play from './pages/Play'
import Stats from './pages/Stats'
import BattlePage from './pages/Battle'
import Admin from './pages/Admin'

export default function App() {
  const me = useMe()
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
        <Route path="/stats" element={<Stats />} />
        <Route path="/battle" element={<BattlePage />} />
        <Route path="/admin" element={me.role === 'admin' ? <Admin /> : <Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Shell>
  )
}
