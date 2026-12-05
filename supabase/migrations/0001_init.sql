-- ระบบออกเอกสาร: ตารางทั้งหมด + สิทธิ์ (Row Level Security)
-- รันใน Supabase → SQL Editor → New query → วางทั้งไฟล์ → Run (รันซ้ำได้)
--
-- โครงสร้างรองรับหลายบริษัทไว้ตั้งแต่แรก: ทุกข้อมูลผูกกับ organization
-- ผู้ใช้ใหม่ทุกคนจะได้ organization ของตัวเองอัตโนมัติ (trigger ด้านล่าง)


-- ---------- tables ----------
create table if not exists public.organizations (
  id         uuid primary key default gen_random_uuid(),
  name       text not null default '',
  settings   jsonb not null default '{}'::jsonb,   -- ข้อมูลผู้ออกใบ บัญชีธนาคาร สี ฟอนต์ prefix เลขที่
  plan       text not null default 'free',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.members (
  org_id     uuid not null references public.organizations(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  role       text not null default 'owner' check (role in ('owner','admin','member')),
  created_at timestamptz not null default now(),
  primary key (org_id, user_id)
);
create index if not exists members_user_idx on public.members (user_id);

create table if not exists public.customers (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations(id) on delete cascade,
  name       text not null,
  addr       text not null default '',
  phone      text not null default '',
  email      text not null default '',
  tax_id     text not null default '',
  note       text not null default '',
  last_job   text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists customers_org_idx on public.customers (org_id, name);

create table if not exists public.items (
  id         uuid primary key default gen_random_uuid(),
  org_id     uuid not null references public.organizations(id) on delete cascade,
  title      text not null,
  data       jsonb not null default '{}'::jsonb,   -- bullets, qty, price, rows
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists items_org_idx on public.items (org_id, title);

create table if not exists public.documents (
  id            uuid primary key default gen_random_uuid(),
  org_id        uuid not null references public.organizations(id) on delete cascade,
  type          text not null check (type in ('quote','invoice','receipt')),
  status        text not null default 'draft' check (status in ('draft','sent','paid','void')),
  no            text not null default '',
  doc_date      date,
  customer_id   uuid references public.customers(id) on delete set null,
  customer_name text not null default '',
  job           text not null default '',
  total         numeric(14,2) not null default 0,
  content       jsonb not null,                       -- เอกสารทั้งใบ (รายการ ส่วนลด หมายเหตุ ฯลฯ)
  created_by    uuid references auth.users(id) on delete set null default auth.uid(),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists documents_org_idx on public.documents (org_id, updated_at desc);
create unique index if not exists documents_no_unique on public.documents (org_id, type, no) where no <> '';

-- เลขที่เอกสารล่าสุดต่อบริษัท/ประเภท/ปี (กันเลขซ้ำเมื่อหลายคนออกพร้อมกัน)
create table if not exists public.doc_counters (
  org_id uuid not null references public.organizations(id) on delete cascade,
  type   text not null,
  year   int  not null,
  last   int  not null default 0,
  primary key (org_id, type, year)
);

-- ---------- helpers ----------
create or replace function public.is_member(p_org uuid)
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.members m where m.org_id = p_org and m.user_id = auth.uid()) $$;

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$ begin new.updated_at = now(); return new; end $$;

drop trigger if exists t_org_touch on public.organizations;
create trigger t_org_touch before update on public.organizations for each row execute function public.touch_updated_at();
drop trigger if exists t_cus_touch on public.customers;
create trigger t_cus_touch before update on public.customers for each row execute function public.touch_updated_at();
drop trigger if exists t_item_touch on public.items;
create trigger t_item_touch before update on public.items for each row execute function public.touch_updated_at();
drop trigger if exists t_doc_touch on public.documents;
create trigger t_doc_touch before update on public.documents for each row execute function public.touch_updated_at();

-- ออกเลขที่ถัดไป เช่น QT2569-001 (ปี พ.ศ.)
create or replace function public.next_doc_no(p_org uuid, p_type text, p_year int)
returns text language plpgsql security definer set search_path = ''
as $$
declare
  v_last int;
  v_prefix text;
begin
  if not public.is_member(p_org) then
    raise exception 'not a member of this organization';
  end if;
  if p_type not in ('quote','invoice','receipt') then
    raise exception 'bad document type';
  end if;
  insert into public.doc_counters as c (org_id, type, year, last)
       values (p_org, p_type, p_year, 1)
  on conflict (org_id, type, year) do update set last = c.last + 1
  returning last into v_last;
  select coalesce(o.settings -> 'prefixes' ->> p_type,
                  case p_type when 'quote' then 'QT' when 'invoice' then 'IV' else 'RC' end)
    into v_prefix from public.organizations o where o.id = p_org;
  return v_prefix || p_year::text || '-' || lpad(v_last::text, 3, '0');
end $$;

-- ผู้ใช้ใหม่ → สร้างบริษัทของตัวเอง และเป็นเจ้าของ
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_org uuid;
begin
  insert into public.organizations (name) values (coalesce(split_part(new.email, '@', 1), '')) returning id into v_org;
  insert into public.members (org_id, user_id, role) values (v_org, new.id, 'owner');
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

-- ผู้ใช้ที่สมัครก่อนรันไฟล์นี้ ยังไม่มีบริษัท → สร้างให้
do $$
declare r record; v_org uuid;
begin
  for r in select u.id, u.email from auth.users u
           where not exists (select 1 from public.members m where m.user_id = u.id) loop
    insert into public.organizations (name) values (coalesce(split_part(r.email, '@', 1), '')) returning id into v_org;
    insert into public.members (org_id, user_id, role) values (v_org, r.id, 'owner');
  end loop;
end $$;

-- ---------- row level security ----------
alter table public.organizations enable row level security;
alter table public.members       enable row level security;
alter table public.customers     enable row level security;
alter table public.items         enable row level security;
alter table public.documents     enable row level security;
alter table public.doc_counters  enable row level security;

drop policy if exists org_read   on public.organizations;
drop policy if exists org_update on public.organizations;
create policy org_read   on public.organizations for select to authenticated using (public.is_member(id));
create policy org_update on public.organizations for update to authenticated using (public.is_member(id)) with check (public.is_member(id));

drop policy if exists members_read on public.members;
create policy members_read on public.members for select to authenticated using (user_id = auth.uid() or public.is_member(org_id));

drop policy if exists cus_all  on public.customers;
create policy cus_all  on public.customers for all to authenticated using (public.is_member(org_id)) with check (public.is_member(org_id));
drop policy if exists item_all on public.items;
create policy item_all on public.items     for all to authenticated using (public.is_member(org_id)) with check (public.is_member(org_id));
drop policy if exists doc_all  on public.documents;
create policy doc_all  on public.documents for all to authenticated using (public.is_member(org_id)) with check (public.is_member(org_id));
-- doc_counters: ไม่มี policy = เข้าถึงตรงไม่ได้ ใช้ผ่าน next_doc_no() เท่านั้น

grant execute on function public.next_doc_no(uuid, text, int) to authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
