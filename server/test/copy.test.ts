import assert from 'node:assert/strict'
import { test } from 'node:test'
import { PGlite } from '@electric-sql/pglite'
import { copyAll } from '../src/copy-db.js'
import { poolConfig, type Query } from '../src/db.js'
import { SCHEMA } from '../src/schema.js'

const open = async () => {
  const db = new PGlite()
  await db.exec(SCHEMA)
  await db.exec(SCHEMA) // qayta ishga tushirish xavfsiz
  const q: Query = async (s, p = []) => (await db.query(s, p)).rows as Record<string, unknown>[]
  return { db, q }
}

test("copyAll hamma jadvalni o'zgarishsiz ko'chiradi", async () => {
  const a = await open(), b = await open()
  const [u] = await a.q("insert into users(username, pass_hash) values ('ali_1','x') returning id")
  const [d] = await a.q("insert into decks(owner_id,name,src,tgt,share_code) values ($1,'D','en','uz','ABC') returning id", [u.id])
  await a.q("insert into words(deck_id,owner_id,term,meaning,last_seen) values ($1,$2,'it''s','bu',now())", [d.id, u.id])
  await a.q("insert into activity values ($1,'2026-03-01',5,4)", [u.id])
  const [g] = await a.q(`insert into battles(code,host,questions) values ('K1',$1,'[{"q":"a","o":["b"]}]') returning id`, [u.id])
  await a.q("insert into battle_answers(battle_id,idx,user_id,ok,pts) values ($1,0,$2,true,10)", [g.id, u.id])
  await copyAll(a.q, b.q)
  for (const t of ['users', 'decks', 'words', 'activity', 'battles', 'battle_answers']) {
    const s = `select to_jsonb(x)::text as r from ${t} x`
    const src = await a.q(s)
    assert.equal(src.length, 1)
    assert.deepEqual(await b.q(s), src)
  }
  await assert.rejects(copyAll(a.q, b.q), /bo'sh emas/)
  // egasi bo'lmagan rol hech narsa ko'rmaydi
  await b.db.exec('create role anon; grant select on users to anon; set role anon')
  assert.equal((await b.q('select * from users')).length, 0)
  await a.db.close(); await b.db.close()
})

test('poolConfig Supabase uchun sslmode ni olib tashlaydi', () => {
  const c = poolConfig('postgresql://postgres.abc:p%40ss@aws-0-eu.pooler.supabase.com:6543/postgres?sslmode=require')
  assert.equal(c.connectionString, 'postgresql://postgres.abc:p%40ss@aws-0-eu.pooler.supabase.com:6543/postgres')
  assert.ok(c.ssl)
})
