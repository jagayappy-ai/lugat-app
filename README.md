# Lug'at

So'z yodlash veb-ilovasi. Frontend: React + Vite + TypeScript + Tailwind + PWA. Backend: o'zimizniki — Node.js + Express + PostgreSQL (`server/`), Vercel'da `api/` funksiyasi sifatida ishlaydi.

## Imkoniyatlar
- Login + parol (parol scrypt bilan xeshlanadi, imzolangan token)
- Lug'atlar: yaratish, tahrirlash, ko'p so'zni birdan joylash, takrorni aniqlash, talaffuz
- Lug'atni kod/havola orqali do'stga ulashish
- Mashq: kartalar, 4 variant, juftlar, yozish, eshitib yozish
- O'yinlar: Tezkor (60s kombo), To'g'rimi?, Harflardan yig', So'zni top, Xotira
- Aqlli takrorlash (xato so'zlar ko'proq chiqadi), statistika, streak, kunlik maqsad
- Battle: kod/havola orqali 2 kishi, ikkala lug'atdan teng savol, server soati bo'yicha taymer, jonli hisob, reyting, qayta o'yin, raqib so'zlarini o'z lug'atingizga qo'shish
- Admin panel (`/admin`): statistika va grafik, foydalanuvchilar (qidiruv, filtr, bloklash, admin qilish, o'chirish), barcha lug'atlar bo'yicha kontent qidiruvi va o'chirish, battle'lar tarixi

Hamma javob va ball serverda tekshiriladi; battle savolining to'g'ri javobi oldindan brauzerga yuborilmaydi.

## Lokal ishga tushirish
```
npm install
npm run server      # API: http://localhost:8787 (DATABASE_URL bo'lmasa ichki PGlite, ./.data)
npm run dev         # frontend: http://localhost:5173 (/api serverga proksi qilinadi)
npm run test:server # API testlari
```

## Muhit o'zgaruvchilari (`.env`, GitHub'ga yuklanmaydi)
| Nom | Izoh |
|---|---|
| `DATABASE_URL` | PostgreSQL ulanishi (Vercel'da Neon integratsiyasi o'zi qo'yadi) |
| `AUTH_SECRET` | token imzosi uchun kamida 32 belgili tasodifiy satr |
| `ADMIN_USERNAMES` | ixtiyoriy, standart `yursunboyev` |

## Admin
Parol hech qayerda saqlanmaydi. Ilovada `yursunboyev` login bilan **o'z parolingiz** bilan ro'yxatdan o'ting — hali admin bo'lmasa, bu akkaunt avtomatik admin bo'ladi.
Boshqa foydalanuvchini admin qilish: admin panel → Foydalanuvchilar → "Admin qilish", yoki serverda `npm run make-admin -- <login>`.

## Deploy
GitHub'ga har push'da Vercel avtomatik deploy qiladi. Jadvallar birinchi so'rovda o'zi yaratiladi.
