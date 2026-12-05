# ระบบออกใบเสนอราคา ใบวางบิล ใบเสร็จ

เว็บแอปไฟล์เดียว (HTML) + Supabase เป็นหลังบ้าน (ล็อกอิน + ฐานข้อมูล) โฮสต์บน Vercel ใช้แพ็กเกจฟรีได้ทั้งหมด

```
index.html            ตัวแอป
config.js             ค่าเชื่อมต่อ Supabase (ต้องกรอก)
supabase/schema.sql   สร้างตารางและสิทธิ์ในฐานข้อมูล
vercel.json           ตั้งค่า Vercel
```

## 1. สร้างหลังบ้านบน Supabase (ประมาณ 5 นาที)
1. สมัคร https://supabase.com → **New project** (เลือก Region: Southeast Asia (Singapore))
2. เมนู **SQL Editor** → New query → วางทั้งไฟล์ `supabase/schema.sql` → **Run**
3. เมนู **Project Settings → API** คัดลอก
   - `Project URL`
   - `anon public` key (ห้ามใช้ `service_role`)
4. เปิด `config.js` แล้ววางทั้งสองค่า

## 2. เอาขึ้น Vercel
**ทางที่ง่ายสุด (ผ่าน GitHub)**
1. สร้าง repo ใหม่บน GitHub แล้วอัปโหลดไฟล์ทั้งหมดในโฟลเดอร์นี้
2. https://vercel.com → **Add New → Project** → เลือก repo → Framework Preset: **Other** → **Deploy**
3. ได้ลิงก์ เช่น `https://ชื่อโปรเจกต์.vercel.app` ทุกครั้งที่แก้ไฟล์ใน GitHub เว็บจะอัปเดตเอง

**หรือใช้คำสั่ง** (ต้องมี Node.js): `npx vercel --prod` ในโฟลเดอร์นี้

## 3. ตั้งค่าล็อกอินใน Supabase (สำคัญ)
1. **Authentication → URL Configuration**
   - Site URL: ใส่ลิงก์ Vercel ของคุณ เช่น `https://ชื่อโปรเจกต์.vercel.app`
   - Redirect URLs: เพิ่มลิงก์เดียวกัน (ใช้กับลิงก์ยืนยันอีเมลและลืมรหัสผ่าน)
2. เปิดเว็บ → **สมัครใช้งาน** ด้วยอีเมลของคุณ → กดลิงก์ยืนยันในอีเมล → เข้าสู่ระบบ
3. **ปิดการสมัครของคนอื่น**: Authentication → Sign In / Providers → ปิด **Allow new users to sign up**
   (ถ้าไม่ปิด ใครที่รู้ลิงก์ก็สมัครใช้ได้ แต่จะเห็นเฉพาะข้อมูลของตัวเอง ไม่เห็นของคุณ)

## ใช้โดเมนของตัวเอง (ไม่บังคับ)
Vercel → Project → Settings → Domains → เพิ่มโดเมน แล้วตั้ง DNS ตามที่ Vercel บอก
จากนั้นไปเพิ่มโดเมนใหม่ใน Supabase ข้อ 3.1 ด้วย

## ข้อมูลเก็บอยู่ที่ไหน
- ตาราง `documents` : เอกสารทุกใบ (เลขที่ ลูกค้า ยอดรวม + ข้อมูลทั้งหมดในคอลัมน์ `data`)
- ตาราง `settings` : ผู้ออกใบ ลูกค้า คลังรายการ สี ฟอนต์ (ข้อมูลเติมอัตโนมัติ)
- เปิดดู/แก้ได้ที่ Supabase → Table Editor และสำรองได้จากปุ่ม "ส่งออกข้อมูลสำรอง" ในแอป
- แอปเก็บสำเนาไว้ในเบราว์เซอร์ด้วย ถ้าเน็ตหลุดยังทำงานต่อได้ แล้วจะซิงก์เมื่อกดบันทึกครั้งต่อไป

## PDF
- **ดาวน์โหลด PDF** : สร้างไฟล์ A4 ทันที (เป็นภาพความละเอียดสูง)
- **พิมพ์** → เลือก "Save as PDF" : ได้ PDF ที่ข้อความคมและคัดลอกได้ (แนะนำ Chrome, ติ๊ก Background graphics)
