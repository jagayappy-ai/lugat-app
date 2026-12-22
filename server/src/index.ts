// Local / self-hosted entry. On Vercel the same app runs from api/index.ts.
import { initDb } from './db.js'
import { createApp } from './app.js'

await initDb()
const port = Number(process.env.PORT ?? 8787)
createApp().listen(port, () => console.log(`Lug'at API: http://localhost:${port}`))
