-- 年高預約系統：資安修正（在 setup.sql、hardening.sql 之後執行，可重複執行）
-- 2026-12-08 已透過 Supabase 套用到 nienkao 專案（migration: security_audit_fixes）

-- 1. 收回表格層級的寫入權限，改成「只開放需要的欄位」
--    避免客人自己指定 id、建立時間、狀態；避免助理改動客人原始資料或建立時間
revoke all on public.bookings from anon, authenticated;
revoke all on public.profiles from anon, authenticated;

grant insert (services, units, unit_total, symptoms, date1, date2, slots,
              name, phone, city, district, address, place_type, source, detail, message)
  on public.bookings to anon, authenticated;
grant select on public.bookings to authenticated;
grant update (status, contacted_at, amount, staff_note) on public.bookings to authenticated;
grant delete on public.bookings to authenticated;
grant select on public.profiles to authenticated;

-- 2. 限制客人送出的資料大小，避免塞爆資料庫
alter table public.bookings drop constraint if exists bookings_size_limits;
alter table public.bookings add constraint bookings_size_limits check (
  cardinality(services) <= 10 and cardinality(symptoms) <= 10 and cardinality(slots) <= 10
  and pg_column_size(units) <= 2000 and pg_column_size(detail) <= 4000
  and unit_total between 0 and 500
  and char_length(coalesce(place_type,'')) <= 20 and char_length(coalesce(source,'')) <= 30
  and char_length(coalesce(staff_note,'')) <= 2000
);

-- 3. 固定函式的 search_path（Supabase 安全檢查會標示的項目）
alter function public.touch_updated_at() set search_path = public;

-- 4. 權限查詢函式不開放給未登入者
revoke execute on function public.my_role() from public, anon;
grant execute on function public.my_role() to authenticated;
-- Supabase「新資料表自動開啟 RLS」的系統函式，不需要開放給前端呼叫
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
