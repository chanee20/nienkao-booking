-- 年高預約系統：Supabase 初始設定
-- 用法：Supabase 後台 → SQL Editor → New query → 整段貼上 → Run（只需要跑一次）

-- 1. 員工帳號與權限（assistant = 業務助理，ceo = 執行長）
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  role text not null check (role in ('assistant','ceo'))
);
alter table public.profiles enable row level security;

drop policy if exists "員工讀自己的權限" on public.profiles;
create policy "員工讀自己的權限" on public.profiles
  for select to authenticated using (id = auth.uid());

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

-- 2. 預約單
create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  services text[] not null default '{}',
  units jsonb not null default '{}',
  unit_total int not null default 0,
  symptoms text[] not null default '{}',
  date1 date,
  date2 date,
  slots text[] not null default '{}',
  name text not null check (char_length(name) between 1 and 50),
  phone text not null check (phone ~ '^09[0-9]{8}$'),
  city text not null check (char_length(city) <= 10),
  district text not null check (char_length(district) <= 20),
  address text not null check (char_length(address) <= 200),
  place_type text,
  source text,
  detail jsonb not null default '{}',
  message text check (char_length(message) <= 4000),
  -- 以下由員工在後台填寫
  status text not null default '待聯絡'
    check (status in ('待聯絡','已聯絡','已報價','已排程','完工','取消')),
  contacted_at timestamptz,
  amount int check (amount >= 0),
  staff_note text,
  updated_at timestamptz not null default now()
);
create index if not exists bookings_created_idx on public.bookings (created_at desc);
alter table public.bookings enable row level security;

-- 客人（未登入）只能新增，看不到任何資料，也不能自己填員工欄位
drop policy if exists "客人送出預約" on public.bookings;
create policy "客人送出預約" on public.bookings
  for insert to anon, authenticated
  with check (status = '待聯絡' and contacted_at is null and amount is null and staff_note is null);

-- 業務助理與執行長：可以看、可以更新
drop policy if exists "員工看單" on public.bookings;
create policy "員工看單" on public.bookings
  for select to authenticated using (public.my_role() in ('assistant','ceo'));

drop policy if exists "員工更新單" on public.bookings;
create policy "員工更新單" on public.bookings
  for update to authenticated
  using (public.my_role() in ('assistant','ceo'))
  with check (public.my_role() in ('assistant','ceo'));

-- 刪除：只有執行長
drop policy if exists "執行長刪單" on public.bookings;
create policy "執行長刪單" on public.bookings
  for delete to authenticated using (public.my_role() = 'ceo');

-- 自動更新 updated_at
create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$ begin new.updated_at = now(); return new; end $$;
drop trigger if exists bookings_touch on public.bookings;
create trigger bookings_touch before update on public.bookings
  for each row execute function public.touch_updated_at();

-- 3. 開放 API 存取（新專案需要明確授權）
grant usage on schema public to anon, authenticated;
grant insert on public.bookings to anon;
grant select, insert, update, delete on public.bookings to authenticated;
grant select on public.profiles to authenticated;
grant execute on function public.my_role() to authenticated;

-- 4. 新增員工（先到 Authentication → Users → Add user 建好帳號，再改下面的 email 執行）
-- insert into public.profiles (id, name, role)
--   select id, '老闆', 'ceo' from auth.users where email = 'boss@example.com';
-- insert into public.profiles (id, name, role)
--   select id, '業務助理', 'assistant' from auth.users where email = 'assistant@example.com';
