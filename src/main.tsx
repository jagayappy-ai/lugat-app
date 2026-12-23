import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './index.css'
import App from './App'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>,
)

// Yangi versiya chiqqanda sahifani avtomatik yangilash
if ('serviceWorker' in navigator) {
  let reloaded = !navigator.serviceWorker.controller // birinchi kirishda qayta yuklamaymiz
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload() } })
  navigator.serviceWorker.getRegistration().then((r) => r?.update())
}
