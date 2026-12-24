# FRY CHICK — الباك اند

قاعدة بيانات Postgres على Neon + دوال على Vercel. الموقع نفسه (HTML/CSS/JS)
فضلي على GitHub Pages، وبيكلم الـ API من رابط Vercel.

```
server/
  api/            دوال Vercel — ملف واحد بيمسك كل المسارات
  lib/            الراوتر، قاعدة البيانات، الجلسات، الطلبات، الدليفري، المنيو
  db/schema.sql   الجداول (آمن يتشغّل أكتر من مرة)
  db/seed-menu.sql  أسعار data/menu.json (مولّد)
  db/setup.sql    schema + seed في ملف واحد → ده اللي بتلصقه في Neon
  scripts/gen-menu.mjs  بيعيد توليد ملفات المنيو من data/menu.json
  test/run.mjs    اختبارات على Postgres حقيقي (PGlite) — 90 حالة
```

## التشغيل

1. **Neon**: اعمل مشروع، وبعدين الصق محتوى `db/setup.sql` في SQL Editor وشغّله.
2. **Vercel**: Import للريبو، و Root Directory = `server`،
   وحط متغيرات البيئة `DATABASE_URL` و `ADMIN_PASSWORD`.
3. **config.js** في جذر الموقع: حط رابط Vercel في `API_BASE`.

بعد كده: لوحة التحكم بتسجل دخول بجلسة على السيرفر، الطلبات بتوصل من أي جهاز،
والدليفري بيبعت موقعه من `driver.html?t=<token>`.

## الاختبارات

```
cd server
npm i --no-save @electric-sql/pglite
npm test
```

## المنيو

الأسعار الأصلية في `data/menu.json` (اللي الموقع بيرسم منه)، وبتتنسخ لقاعدة
البيانات مرة واحدة. أي تعديل سعر من اللوحة بيتحفظ في القاعدة. لو غيّرت
`data/menu.json` نفسه، شغّل `node server/scripts/gen-menu.mjs` وكرّر الـ seed.

## الأمان

- كلمة سر الأدمن بتتحقق على السيرفر، والجلسة كوكي httpOnly (٣٠ يوم).
- كل الطلبات اللي بتغيّر حاجة لازم تيجي من أصل مسموح (CORS + CSRF).
- الطلب العام بيتقرأ برقمه + توكن عشوائي ٣٢ حرف، فمحدش يشوف طلب غيره.
- الأسعار بتتحسب على السيرفر من قاعدة البيانات، مش من المتصفح.
