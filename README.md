# ออกเอกสาร — ใบเสนอราคา · ใบวางบิล · ใบเสร็จรับเงิน

เว็บแอปออกเอกสารสำหรับฟรีแลนซ์และธุรกิจขนาดเล็ก
**Next.js 15 + TypeScript + Tailwind CSS 4 + Supabase (PostgreSQL + Auth)** ขึ้น Vercel ได้ทันที

## ทำอะไรได้บ้าง
- ใบเสนอราคา (แบบลำดับ / แบบติ๊กเลือก) → สร้างใบวางบิล → สร้างใบเสร็จ ต่อกันได้ในคลิกเดียว
- ตัวอย่าง A4 สดข้างฟอร์ม ขึ้นหน้าใหม่ให้เอง ดาวน์โหลด PDF หรือพิมพ์ (Save as PDF ได้ข้อความคมชัด)
- บันทึกอัตโนมัติ, สถานะเอกสาร (ร่าง / ส่งแล้ว / ชำระแล้ว / ยกเลิก)
- จำลูกค้าและรายการสินค้า/บริการ เติมให้อัตโนมัติ
- ฐานข้อมูลออกเลขที่เอกสารให้ ไม่ซ้ำ (เช่น QT2569-001)
- โครงสร้างรองรับหลายบริษัท (organizations + members) ไว้ต่อยอดขายเป็น SaaS
- **โหมดทดลอง**: ถ้ายังไม่ตั้งค่า Supabase แอปจะเก็บข้อมูลในเบราว์เซอร์ ใช้ลองได้เลย

## รันบนเครื่อง (VS Code)
ต้องมี [Node.js](https://nodejs.org) เวอร์ชัน 20 ขึ้นไป

```bash
npm install
npm run dev
```
เปิด http://localhost:3000 → ได้โหมดทดลองทันที

## ต่อฐานข้อมูลจริง (Supabase)
1. สร้างโปรเจกต์ที่ https://supabase.com (Region: Southeast Asia — Singapore)
2. **SQL Editor** → New query → วางไฟล์ `supabase/migrations/0001_init.sql` ทั้งไฟล์ → **Run**
3. **Project Settings → API** คัดลอก `Project URL` และ `anon public` key
4. คัดลอก `.env.example` เป็น `.env.local` แล้ววางค่า
   ```
   NEXT_PUBLIC_SUPABASE_URL=https://xxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
   ```
5. `npm run dev` ใหม่ → จะเจอหน้าเข้าสู่ระบบ → สมัครใช้งาน → ยืนยันอีเมล
6. **Authentication → URL Configuration**: ใส่ Site URL และ Redirect URLs
   - ตอนทดสอบในเครื่อง: `http://localhost:3000/**`
   - หลังขึ้น Vercel: `https://ชื่อโปรเจกต์.vercel.app/**`

> ห้ามใส่ `service_role` key ในแอปเด็ดขาด ใช้แค่ `anon` key (ปลอดภัยเพราะทุกตารางเปิด Row Level Security)

## ขึ้น Vercel
1. https://vercel.com → **Add New → Project** → เลือก repo นี้ (Framework: Next.js ตรวจให้เอง)
2. **Environment Variables**: ใส่ `NEXT_PUBLIC_SUPABASE_URL` และ `NEXT_PUBLIC_SUPABASE_ANON_KEY`
3. **Deploy** → ได้ลิงก์ `https://….vercel.app` แล้วไปใส่ใน Supabase ข้อ 6
4. ถ้าใช้คนเดียว: Supabase → Authentication → Sign In / Providers → ปิด *Allow new users to sign up* หลังสมัครบัญชีตัวเองแล้ว

ทุกครั้งที่ push ขึ้น GitHub, Vercel จะ deploy ใหม่ให้เอง

## โครงสร้างโค้ด
```
app/
  (app)/documents/        รายการเอกสาร + หน้าแก้ไขเอกสาร ([id])
  (app)/customers/        ลูกค้า
  (app)/items/            สินค้า / บริการ
  (app)/settings/         ตั้งค่าธุรกิจ, สำรอง/นำเข้าข้อมูล
  login/, reset-password/, auth/callback/   ระบบล็อกอิน
  paper.css               หน้าตากระดาษ A4 (แก้เทมเพลตเอกสารที่นี่)
components/
  ui/                     ปุ่ม ช่องกรอก dialog ฯลฯ (สไตล์ shadcn/ui)
  doc/                    ตัวแก้ไขรายการ, ตัวอย่างเอกสาร, ตัวเลือกลูกค้า/รายการ
lib/
  types.ts                ชนิดข้อมูลทั้งหมด
  doc.ts                  คำนวณเงิน, บาทเป็นตัวอักษร, วันที่ พ.ศ.
  paper.ts                สร้างหน้า A4 + แบ่งหน้า
  pdf.ts                  สร้าง PDF ในเบราว์เซอร์
  data/                   Store: cloud.ts (Supabase) / local.ts (โหมดทดลอง)
supabase/migrations/      ตาราง + สิทธิ์ + ฟังก์ชันออกเลขที่
legacy/                   เวอร์ชันแรก (HTML ไฟล์เดียว) เก็บไว้อ้างอิง
```

## ย้ายข้อมูลจากเวอร์ชันแรก
ในเวอร์ชันแรกกด “ส่งออกข้อมูลสำรอง (.json)” → ในแอปนี้ไปที่ **ตั้งค่าธุรกิจ → นำเข้าจากไฟล์**

## แผนต่อไป
- สร้าง PDF ฝั่งเซิร์ฟเวอร์ (Chromium) ส่งอีเมลเอกสารให้ลูกค้า
- โลโก้ / ลายเซ็น (Supabase Storage), VAT 7%, หัก ณ ที่จ่าย
- เชิญสมาชิกเข้าบริษัท, แพ็กเกจ + เก็บเงินรายเดือน
