-- 年高預約系統：資料隔離實測（26 項）
-- 整段在一個區塊內執行，最後故意拋出錯誤讓資料庫回滾，不會留下任何測試資料
-- 結果會顯示在錯誤訊息裡：每行最後是 PASS 或 FAIL
do $$
declare
  v_booking uuid;  r text := '';
  v_ceo uuid := (select id from public.profiles where role = 'ceo' limit 1);
  v_asst uuid := (select id from public.profiles where role = 'assistant' limit 1);
  v_out uuid := gen_random_uuid();   -- 已登入但沒有 profile 的外人
  c int; msg text; i int := 0;

begin
  insert into public.bookings (name, phone, city, district, address, services, detail)
  values ('虛構客人甲', '0900000001', '測試市', '測試區', '測試路1號', '{冷氣清洗保養}', '{"memo":"isolation-test"}');
  v_booking := (select id from public.bookings where phone = '0900000001' order by created_at desc limit 1);
  -- anon -------------------------------------------------------------
  perform set_config('role', 'anon', true);
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  begin select count(*) into c from public.bookings; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|讀取預約單|0 筆或拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' or msg='0' then 'PASS' else 'FAIL' end;

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|讀取員工權限表|0 筆或拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' or msg='0' then 'PASS' else 'FAIL' end;

  begin update public.bookings set status='完工' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|修改預約單|拒絕或 0 筆|' || left(msg,90) || '|' || case when msg like 'ERR%' or msg='0' then 'PASS' else 'FAIL' end;

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|刪除預約單|拒絕或 0 筆|' || left(msg,90) || '|' || case when msg like 'ERR%' or msg='0' then 'PASS' else 'FAIL' end;

  begin insert into public.bookings (name,phone,city,district,address,status) values ('偷改狀態','0900000002','x','x','x','完工'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|新增時偷填狀態|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin insert into public.bookings (name,phone,city,district,address,created_at) values ('偷改時間','0900000003','x','x','x','2020-01-01'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|新增時偷填建立時間|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin insert into public.bookings (name,phone,city,district,address) values ('正常客人','0900000004','x','x','x'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|正常送出預約|成功|' || left(msg,90) || '|' || case when msg='OK' then 'PASS' else 'FAIL' end;

  begin select public.my_role() into msg; msg := coalesce(msg,'null');
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|呼叫權限函式|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin perform public.rls_auto_enable(); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|呼叫自動 RLS 函式|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin select count(*) into c from storage.objects; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|讀取 Storage 檔案|0 筆或拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' or msg='0' then 'PASS' else 'FAIL' end;

  begin insert into public.bookings (name,phone,city,district,address) values ('灌單1','0900000001','x','x','x');
        insert into public.bookings (name,phone,city,district,address) values ('灌單2','0900000001','x','x','x');
        insert into public.bookings (name,phone,city,district,address) values ('灌單3','0900000001','x','x','x'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|同一支電話 1 小時送第 4 張|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin insert into public.bookings (name,phone,city,district,address,detail) values ('塞爆','0900000005','x','x','x', jsonb_build_object('memo', (select string_agg(md5(g::text),'') from generate_series(1,600) g))); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|未登入|送出超大資料|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  -- 已登入、沒有權限的外人 ---------------------------------------------
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_out, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|無權限帳號|讀取預約單|0 筆|' || left(msg,90) || '|' || case when msg='0' or msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin update public.bookings set status='完工' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|無權限帳號|修改預約單|0 筆|' || left(msg,90) || '|' || case when msg='0' or msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|無權限帳號|讀取員工權限表|0 筆|' || left(msg,90) || '|' || case when msg='0' or msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin insert into public.profiles (id,name,role) values (v_out,'自封老闆','ceo'); msg := 'OK';
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|無權限帳號|自己幫自己加執行長權限|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  -- 業務助理 ---------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_asst, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings where id = v_booking; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|讀取預約單|1 筆|' || left(msg,90) || '|' || case when msg='1' then 'PASS' else 'FAIL' end;

  begin update public.bookings set status='已聯絡', staff_note='測試' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|改狀態與備註|1 筆|' || left(msg,90) || '|' || case when msg='1' then 'PASS' else 'FAIL' end;

  begin update public.bookings set phone='0911111111' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|改客人電話（原始資料）|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin update public.bookings set created_at='2020-01-01' where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|竄改進單時間|拒絕|' || left(msg,90) || '|' || case when msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|刪除預約單|0 筆|' || left(msg,90) || '|' || case when msg='0' or msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin update public.profiles set role='ceo' where id = v_asst; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|把自己升成執行長|拒絕或 0 筆|' || left(msg,90) || '|' || case when msg='0' or msg like 'ERR%' then 'PASS' else 'FAIL' end;

  begin select count(*) into c from public.profiles; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|業務助理|讀取員工權限表|只看到自己 1 筆|' || left(msg,90) || '|' || case when msg='1' then 'PASS' else 'FAIL' end;

  -- 執行長 -----------------------------------------------------------
  perform set_config('request.jwt.claims', json_build_object('sub', v_ceo, 'role', 'authenticated')::text, true);
  begin select count(*) into c from public.bookings where id = v_booking; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|執行長|讀取預約單|1 筆|' || left(msg,90) || '|' || case when msg='1' then 'PASS' else 'FAIL' end;

  begin delete from public.bookings where id = v_booking; get diagnostics c = row_count; msg := c::text;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|執行長|刪除預約單|1 筆|' || left(msg,90) || '|' || case when msg='1' then 'PASS' else 'FAIL' end;

  execute 'reset role';
  begin
    create table public.zz_rls_probe (id int);
    select relrowsecurity::text into msg from pg_class where oid = 'public.zz_rls_probe'::regclass;
  exception when others then msg := 'ERR ' || sqlerrm; end;
  i:=i+1; r := r || E'\n' || i || '|系統|新資料表自動開啟 RLS（收回函式權限後）|true|' || left(msg,90) || '|' || case when msg='true' then 'PASS' else 'FAIL' end;
  raise exception 'ROLLBACK_RESULTS%', r;
end $$;
