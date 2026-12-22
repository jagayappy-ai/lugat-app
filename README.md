# Lug'at

So'z yodlash veb-ilovasi: React + Vite + TypeScript + Tailwind + PWA, backend — Supabase.

## Ishga tushirish
```
cp .env.example .env   # Supabase URL va anon key ni yozing
npm install
npm run dev
```

## Supabase sozlash
1. supabase.com da yangi loyiha yarating.
2. **SQL Editor** → `supabase/migrations/0001_init.sql` faylini to'liq joylab **Run** bosing.
3. **Authentication → Sign In / Providers → Email**: **Confirm email** ni o'chiring (login+parol bilan kirish uchun).
4. **Project Settings → API**: `Project URL` va `anon public` kalitni `.env` ga (va Vercel → Settings → Environment Variables ga) yozing.

## Admin akkaunt
Parol hech qayerda saqlanmaydi — o'zingiz yaratasiz:
1. Ilovada `yursunboyev` login va o'z parolingiz bilan ro'yxatdan o'ting
   (yoki Supabase → **Authentication → Users → Add user**: email `yursunboyev@lugat.local`, parol, **Auto confirm** belgilangan).
2. **SQL Editor** da:
   ```sql
   update public.profiles set role = 'admin' where username = 'yursunboyev';
   ```
3. Qayta kiring — `/admin` ochiladi.

## Xavfsizlik
- Barcha jadvallarda Row Level Security yoqilgan; foydalanuvchi faqat o'z ma'lumotini ko'radi.
- Rol, bloklash, reyting, so'z darajasi va battle ballari faqat server funksiyalari orqali o'zgaradi.
- Javoblar (mashq va battle) serverda tekshiriladi; battle savollarining to'g'ri javobi mijozga yuborilmaydi.
- Bloklangan foydalanuvchining sessiyalari o'chiriladi va u hech qanday ma'lumotga kira olmaydi.
