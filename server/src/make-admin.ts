// Usage: npm run make-admin -- <username>
// The user must already have registered in the app with their own password.
import { closeDb, initDb, q } from './db.js'

const username = (process.argv[2] ?? '').trim().toLowerCase()
if (!username) { console.error('Foydalanish: npm run make-admin -- <login>'); process.exit(1) }
await initDb()
const [u] = await q("update users set role = 'admin', blocked = false where username = $1 returning username, role", [username])
console.log(u ? `${u.username} endi admin` : `“${username}” topilmadi — avval ilovada ro'yxatdan o'ting`)
await closeDb()
