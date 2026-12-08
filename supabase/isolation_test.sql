-- 年高預約系統：資料隔離實測（全部在交易內執行，最後 rollback，不會留下任何資料）
-- 模擬四種身分：未登入(anon)、已登入但沒有權限的外人、業務助理、執行長
begin;

create temp table t_result (n int, who text, test text, expect text, got text, pass boolean) on commit drop;
grant all on t_result to anon, authenticated;

-- 虛構測試資料
insert into public.bookings (name, phone, city, district, address, services, detail)
values ('虛構客人甲', '0900000001', '測試市', '測試區', '測試路1號', '{冷氣清洗保養}', '{"memo":"isolation-test"}');

do $$
declare
  v_booking uuid := (select id from public.bookings where phone = '0900000001' order by created_at desc limit 1);
  v_ceo uuid := (select id from public.profiles where role = 'ceo' limit 1);
  v_asst uuid := (select id from public.profiles where role = 'assistant' limit 1);
  v_out uuid := gen_random_uuid();   -- 已登入但沒有 profile 的外人
  c int; msg text; i int := 0;

begin
  -- anon -------------------------------------------------------------
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin select count(*) into c from public.bookings; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','讀取預約單','0 筆或拒絕',msg, msg like 'ERR%' or msg='0');

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','讀取員工權限表','0 筆或拒絕',msg, msg like 'ERR%' or msg='0');

  begin update public.bookings set status='完工' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','修改預約單','拒絕或 0 筆',msg, msg like 'ERR%' or msg='0');

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','刪除預約單','拒絕或 0 筆',msg, msg like 'ERR%' or msg='0');

  begin insert into public.bookings (name,phone,city,district,address,status) values ('偷改狀態','0900000002','x','x','x','完工'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','新增時偷填狀態','拒絕',msg, msg like 'ERR%');

  begin insert into public.bookings (name,phone,city,district,address,created_at) values ('偷改時間','0900000003','x','x','x','2020-01-01'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','新增時偷填建立時間','拒絕',msg, msg like 'ERR%');

  begin insert into public.bookings (name,phone,city,district,address) values ('正常客人','0900000004','x','x','x'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','正常送出預約','成功',msg, msg='OK');

  begin select public.my_role() into msg; msg := coalesce(msg,'null');
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'未登入','呼叫權限函式','拒絕',msg, msg like 'ERR%');

  -- 已登入、沒有權限的外人 ---------------------------------------------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_out, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'無權限帳號','讀取預約單','0 筆',msg, msg='0' or msg like 'ERR%');

  begin update public.bookings set status='完工' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'無權限帳號','修改預約單','0 筆',msg, msg='0' or msg like 'ERR%');

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'無權限帳號','讀取員工權限表','0 筆',msg, msg='0' or msg like 'ERR%');

  begin insert into public.profiles (id,name,role) values (v_out,'自封老闆','ceo'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'無權限帳號','自己幫自己加執行長權限','拒絕',msg, msg like 'ERR%');

  -- 業務助理 ---------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_asst, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings where id = v_booking; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','讀取預約單','1 筆',msg, msg='1');

  begin update public.bookings set status='已聯絡', staff_note='測試' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','改狀態與備註','1 筆',msg, msg='1');

  begin update public.bookings set phone='0911111111' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','改客人電話（原始資料）','拒絕',msg, msg like 'ERR%');

  begin update public.bookings set created_at='2020-01-01' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','竄改進單時間','拒絕',msg, msg like 'ERR%');

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','刪除預約單','0 筆',msg, msg='0' or msg like 'ERR%');

  begin update public.profiles set role='ceo' where id = v_asst; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','把自己升成執行長','拒絕或 0 筆',msg, msg='0' or msg like 'ERR%');

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'業務助理','讀取員工權限表','只看到自己 1 筆',msg, msg='1');

  -- 執行長 -----------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_ceo, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings where id = v_booking; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'執行長','讀取預約單','1 筆',msg, msg='1');

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; insert into t_result values (i,'執行長','刪除預約單','1 筆',msg, msg='1');

  execute 'reset role';
end $$;

select n as "#", who as "身分", test as "測試", expect as "預期", left(got, 80) as "實際", case when pass then '✅' else '❌' end as "結果"
from t_result order by n;

rollback;
