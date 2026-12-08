-- 年高預約系統：安全加強（在 setup.sql 之後執行，只需要跑一次）
-- 用法：Supabase → SQL Editor → New query → 整段貼上 → Run

-- 防止灌單：同一支電話 1 小時內最多 3 張；全站 1 分鐘內最多 20 張
create or replace function public.limit_bookings() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.bookings
      where phone = new.phone and created_at > now() - interval '1 hour') >= 3 then
    raise exception '同一支電話一小時內最多送出 3 次';
  end if;
  if (select count(*) from public.bookings
      where created_at > now() - interval '1 minute') >= 20 then
    raise exception '目前送出太頻繁，請稍後再試';
  end if;
  return new;
end $$;

drop trigger if exists bookings_limit on public.bookings;
create trigger bookings_limit before insert on public.bookings
  for each row execute function public.limit_bookings();

-- 觸發器專用函式，不開放外部呼叫（觸發時不受影響，2026-12-08 已實測）
revoke execute on function public.limit_bookings() from public, anon, authenticated;
