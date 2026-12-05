-- รันไฟล์นี้ใน Supabase: SQL Editor → New query → วางทั้งหมด → Run

-- การตั้งค่าและข้อมูลเติมอัตโนมัติ (ผู้ออกใบ ลูกค้า คลังรายการ สี ฟอนต์) 1 แถวต่อผู้ใช้
create table if not exists public.settings (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

-- เอกสารทั้งหมด (ใบเสนอราคา / ใบวางบิล / ใบเสร็จ)
create table if not exists public.documents (
  id            text primary key,
  user_id       uuid not null default auth.uid() references auth.users(id) on delete cascade,
  type          text not null check (type in ('quote','invoice','receipt')),
  no            text,
  customer_name text,
  job           text,
  doc_date      date,
  total         numeric(14,2),
  data          jsonb not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists documents_user_idx on public.documents (user_id, updated_at desc);
create index if not exists documents_no_idx   on public.documents (user_id, type, no);

-- Row Level Security: แต่ละคนเห็นและแก้ได้เฉพาะข้อมูลของตัวเอง
alter table public.settings  enable row level security;
alter table public.documents enable row level security;

drop policy if exists "own settings"  on public.settings;
drop policy if exists "own documents" on public.documents;

create policy "own settings" on public.settings
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

create policy "own documents" on public.documents
  for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
