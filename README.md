# FinTooth — Healthy Living (redesign)

Next.js 14 (App Router) · Supabase (Auth/Realtime/Storage/Postgres) · Drizzle ORM · Tailwind v4 · Three.js

## ติดตั้ง
1. `npm install`
2. Supabase → SQL Editor → รันไฟล์ `supabase/migrations/0001_fintooth.sql` (สร้างตาราง, RLS แบบ deny-by-default, Realtime policy, Storage buckets)
3. `cp .env.example .env.local` แล้วกรอก
   - `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (Settings → API)
   - `DATABASE_URL` (Settings → Database → connection string, session pooler)
   - `DATABASE_CA` (Settings → Database → SSL certificate; **บังคับบน production**)
   - `DATA_ENCRYPTION_KEY` → `npm run gen:key` (เก็บให้ดี หายแล้วถอดรหัส Passport ไม่ได้)
   - `GOOGLE_CLIENT_ID/SECRET` = OAuth client เดียวกับที่ตั้งใน Supabase Google provider
   - `NEXT_PUBLIC_SITE_URL` (เช่น http://localhost:3000)
4. Supabase → Auth → URL Configuration: เพิ่ม Redirect URL `<SITE_URL>/auth/callback`
5. Google Cloud Console: เปิด **Google Calendar API** และเพิ่ม scope `https://www.googleapis.com/auth/calendar.events` ใน OAuth consent screen (scope นี้ต้องผ่านการ verify ถ้าจะเปิดให้คนทั่วไป; ช่วง test เพิ่มผู้ทดสอบได้)
6. `npm run dev`

## สร้างแอดมินคนแรก
สมัครบัญชีปกติก่อน แล้วรันใน SQL Editor:
`update public.profiles set app_role='admin' where email='you@example.com';`
(ผู้ใช้ผ่านเบราว์เซอร์แก้ role ไม่ได้ — trigger ป้องกันไว้)

## ลำดับการทำงานของหมอ
สมัครเลือก “คุณหมอ” + เลขใบประกอบ (หรือ Google login แล้วไปกรอกที่ `/doctor`) → สถานะ pending → แอดมินตรวจที่ `/admin` → approved จึงแสดงใน `/consult`

## ความปลอดภัย (สรุป)
- ตารางข้อมูลสำคัญ revoke จาก `anon/authenticated` — เข้าถึงผ่าน server actions (Drizzle) เท่านั้น; บราวเซอร์อ่านได้เฉพาะ appointments/messages ของตัวเองผ่าน RLS
- Passport เข้ารหัส AES-256-GCM ระดับแอป; refresh token ของ Google เข้ารหัสเช่นกัน
- ส่ง Passport ให้หมอโดยตัดวันเกิด เบอร์โทร ผู้ติดต่อฉุกเฉิน และข้อมูลประกันทั้งหมด **ฝั่งเซิร์ฟเวอร์** + บันทึก access log
- จองซ้ำไม่ได้ด้วย exclusion constraint ในฐานข้อมูล; Storage เป็น private + signed URL; รูปถูก resize (ตัด EXIF)
- CSP/HSTS/X-Frame-Options, zod validation ทุก action, rate limit, ตรวจ role ทุก action
- Realtime สัญญาณ WebRTC ใช้ private channel จำกัดเฉพาะผู้ร่วมนัด (วิดีโอ/เสียง P2P เข้ารหัส DTLS-SRTP)

## หมายเหตุ
- วิดีโอคอลหลัง NAT เข้มงวดอาจต้องมี TURN → ตั้ง `NEXT_PUBLIC_TURN_*`
- ข้อมูลคลินิกจาก OpenStreetMap (ฟรี) — ประเภทคลินิกกรองจากชื่อ/แท็ก จึงอาจไม่ครบ
- Rate limit เป็น in-memory ต่อ instance; ถ้า deploy หลาย instance ควรเปลี่ยนเป็น Redis/Upstash
