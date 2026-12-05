// ใส่ค่าจาก Supabase: Project Settings → API (หรือ Data API)
// anon key เป็นค่าสาธารณะ ใส่ในเว็บได้ เพราะฐานข้อมูลเปิด Row Level Security ไว้ (ดู supabase/schema.sql)
// ห้ามใส่ service_role key เด็ดขาด
// ถ้าเว้นว่าง แอปจะทำงานแบบเก็บข้อมูลในเบราว์เซอร์อย่างเดียว (ไว้ทดลอง)
window.APP_CONFIG = {
  supabaseUrl: "",       // เช่น https://abcdefghijk.supabase.co
  supabaseAnonKey: ""    // เช่น eyJhbGciOiJIUzI1NiIs...
};
