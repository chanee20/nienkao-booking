if(window.top!==window.self){document.documentElement.style.display='none';throw new Error('framed')}
{
const ST=['待聯絡','已聯絡','已報價','已排程','完工','取消'];
const ROLE={assistant:'業務助理',ceo:'執行長'};
const C=window.NK_CONFIG||{};
const DEMO=!(C.SUPABASE_URL&&C.SUPABASE_ANON_KEY);
const LIBFAIL=!DEMO&&!window.supabase;
const sb=DEMO||LIBFAIL?null:window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY);
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fmtT=s=>{const d=new Date(s);return `${d.getMonth()+1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
const fmtD=s=>{if(!s)return'';const [y,m,d]=s.split('-').map(Number);return `${m}/${d}（${'日一二三四五六'[new Date(y,m-1,d).getDay()]}）`};
const money=n=>'$'+Math.round(n).toLocaleString('zh-TW');
const dur=ms=>{const m=Math.round(ms/60000);return m<60?`${m} 分鐘`:m<1440?`${(m/60).toFixed(1)} 小時`:`${(m/1440).toFixed(1)} 天`};

let role='ceo',me='',rows=[],cur=null,fst='',per='30';

/* ---------- demo data ---------- */
function demoRows(){
 const svc=['冷氣清洗保養','冷氣維修','冷氣安裝','舊換新','移機','其他家電清洗'],sw=[50,18,10,8,6,8];
 const src=['Google 搜尋','Facebook','Instagram','LINE','親友介紹','老客戶再預約',null],srw=[30,18,10,12,15,10,5];
 const city=['桃園市','新北市','台北市','新竹市','新竹縣','台中市'],cw=[40,25,15,8,7,5];
 const nm=['王小姐','陳先生','林太太','張小姐','李先生','黃小姐','吳先生','劉太太','蔡小姐','楊先生','許小姐','鄭先生'];
 const dist={桃園市:['中壢區','桃園區','平鎮區','八德區'],新北市:['林口區','板橋區','新莊區'],台北市:['北投區','內湖區','大安區'],新竹市:['東區'],新竹縣:['竹北市'],台中市:['西屯區']};
 let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
 const pick=(a,w)=>{let t=w.reduce((x,y)=>x+y),x=r()*t;for(let i=0;i<a.length;i++){if((x-=w[i])<0)return a[i]}return a[0]};
 const out=[];const now=Date.now();
 for(let i=0;i<64;i++){
  const ago=Math.pow(r(),1.4)*60*864e5;const c=new Date(now-ago);c.setHours(8+Math.floor(r()*13),Math.floor(r()*60));if(+c>now-20*60000)c.setTime(now-(20+r()*600)*60000);
  const s=[pick(svc,sw)];if(r()<.15)s.push('冷氣維修');
  const ct=pick(city,cw);const n=1+Math.floor(r()*4);const age=(now-c)/864e5;
  let st=age<0.3?'待聯絡':age<2?pick(['待聯絡','已聯絡','已報價'],[3,4,3]):age<6?pick(['已聯絡','已報價','已排程','完工','取消'],[1,2,4,3,1]):pick(['完工','取消','已排程'],[8,2,1]);
  const ctd=st==='待聯絡'?null:new Date(+c+(10+r()*300)*60000).toISOString();
  const d1=new Date(+c+(2+Math.floor(r()*8))*864e5);
  out.push({id:'d'+i,created_at:c.toISOString(),services:[...new Set(s)],units:{'分離式室內機':n,'分離式室外機':Math.ceil(n/2)},unit_total:n+Math.ceil(n/2),
   symptoms:s.includes('冷氣維修')?[pick(['溫度異常（不冷／不熱）','出風口漏水','有異音','無法開機'],[4,3,2,1])]:[],
   date1:ymd(d1),date2:null,slots:[pick(['上午 9–12','下午 13–17','都可以'],[2,2,1])],
   name:pick(nm,nm.map(()=>1)),phone:'09'+String(10000000+Math.floor(r()*89999999)),city:ct,district:pick(dist[ct],dist[ct].map(()=>1)),address:`中正路${1+Math.floor(r()*300)}號${2+Math.floor(r()*12)}樓`,
   place_type:pick(['住家','公司／辦公室','店面'],[7,2,1]),source:pick(src,srw),detail:{floor:`${2+Math.floor(r()*12)} 樓`,lift:pick(['有電梯','沒有電梯'],[3,1]),outdoor:pick(['陽台／地面','外牆（需吊掛）'],[3,1]),home:r()<.3?['家中有小孩']:[]},
   message:'',status:st,contacted_at:ctd,amount:st==='完工'?(s.includes('冷氣安裝')||s.includes('舊換新')?18000+Math.round(r()*30)*1000:n*2000+Math.ceil(n/2)*1000):null,staff_note:'',updated_at:c.toISOString()});
 }
 out.push(Object.assign({},out.find(x=>x.status==='待聯絡')||out[0],{id:'dup',created_at:new Date(now-40*60000).toISOString(),status:'待聯絡',contacted_at:null}));
 return out.sort((a,b)=>b.created_at.localeCompare(a.created_at));
}

/* ---------- auth & load ---------- */
async function boot(){
 if(LIBFAIL){$('#login').classList.remove('hide');$('#lbtn').disabled=true;$('#lerr').textContent='連線元件載入失敗，請檢查網路後重新整理頁面。';return}
 if(DEMO){rows=demoRows();me='示範帳號';$('#demo').classList.remove('hide');showApp();return}
 const {data:{session}}=await sb.auth.getSession();
 if(!session){$('#login').classList.remove('hide');return}
 const {data:p,error}=await sb.from('profiles').select('name,role').eq('id',session.user.id).maybeSingle();
 if(error||!p){await sb.auth.signOut();$('#login').classList.remove('hide');$('#lerr').textContent='這個帳號還沒設定權限，請聯絡管理員。';return}
 role=p.role;me=p.name||session.user.email;await load();showApp();
}
async function load(){
 if(DEMO){render();return}
 $('#list').innerHTML='<div class="empty">讀取中…</div>';
 const {data,error}=await sb.from('bookings').select('*').order('created_at',{ascending:false}).limit(2000);
 if(error){$('#list').innerHTML=`<div class="empty">讀取失敗：${esc(error.message)}</div>`;return}
 rows=data||[];render();
}
function showApp(){
 $('#login').classList.add('hide');$('#app').classList.remove('hide');
 $('#uname').textContent=me;$('#urole').textContent=ROLE[role]||role;
 $('#t-stats').classList.toggle('hide',role!=='ceo');$('#xls').classList.toggle('hide',role!=='ceo');
 if(role!=='ceo')tab('orders');
 const svcs=[...new Set(rows.flatMap(r=>r.services||[]))],cities=[...new Set(rows.map(r=>r.city))];
 $('#fsvc').innerHTML='<option value="">全部服務</option>'+svcs.map(s=>`<option>${esc(s)}</option>`).join('');
 $('#fcity').innerHTML='<option value="">全部縣市</option>'+cities.map(s=>`<option>${esc(s)}</option>`).join('');
 render();
}
$('#lf').addEventListener('submit',async e=>{e.preventDefault();$('#lerr').textContent='';$('#lbtn').disabled=true;
 const {error}=await sb.auth.signInWithPassword({email:$('#em').value.trim(),password:$('#pw').value});
 $('#lbtn').disabled=false;if(error){const m=(error.message||'')+' '+(error.code||'');
  $('#lerr').textContent=/not.confirmed/i.test(m)?'這個帳號的 Email 還沒確認，請管理員在 Supabase 確認帳號。'
   :/invalid.*credentials|invalid_credentials/i.test(m)?'Email 或密碼不正確。'
   :/fetch|network/i.test(m)?'連不到資料庫，請檢查網路後再試一次。'
   :'登入失敗：'+error.message;return}boot()});
$('#out').addEventListener('click',async()=>{if(DEMO)return;await sb.auth.signOut();location.reload()});
$('#demo').addEventListener('click',e=>{const b=e.target.closest('button[data-role]');if(!b)return;role=b.dataset.role;
 document.querySelectorAll('#demo button').forEach(x=>x.setAttribute('aria-pressed',x===b));showApp()});

/* ---------- tabs ---------- */
function tab(t){['orders','stats'].forEach(k=>{$('#t-'+k).setAttribute('aria-selected',k===t);$('#v-'+k).classList.toggle('hide',k!==t)});if(t==='stats')stats()}
$('#t-orders').addEventListener('click',()=>tab('orders'));$('#t-stats').addEventListener('click',()=>{if(role==='ceo')tab('stats')});

/* ---------- orders ---------- */
const late=r=>r.status==='待聯絡'&&Date.now()-new Date(r.created_at)>2*3600e3;
function dupSet(){const m=new Map(),d=new Set();[...rows].reverse().forEach(r=>{const p=m.get(r.phone);if(p&&new Date(r.created_at)-new Date(p.created_at)<864e5)d.add(r.id);m.set(r.phone,r)});return d}
function filtered(){
 const q=$('#q').value.trim(),sv=$('#fsvc').value,ci=$('#fcity').value,p=$('#fper').value;
 let from=0;if(p==='m'){const d=new Date();from=+new Date(d.getFullYear(),d.getMonth(),1)}else if(p)from=Date.now()-p*864e5;
 return rows.filter(r=>(!sv||(r.services||[]).includes(sv))&&(!ci||r.city===ci)&&(!from||+new Date(r.created_at)>=from)
  &&(!q||[r.name,r.phone,r.city,r.district,r.address].join(' ').includes(q)));
}
function render(){
 const base=filtered(),dups=dupSet();
 $('#stchips').innerHTML=[['','全部'],...ST.map(s=>[s,s])].map(([v,l])=>`<button type="button" data-st="${v}" aria-pressed="${fst===v}">${l}<span>${v?base.filter(r=>r.status===v).length:base.length}</span></button>`).join('');
 const list=base.filter(r=>!fst||r.status===fst);
 $('#list').innerHTML=list.length?list.map(r=>`<button type="button" class="row" data-id="${esc(r.id)}" aria-current="${cur===r.id}">
  <span class="nm">${esc(r.name)} <span style="font-weight:400;color:var(--mute);font-size:14px">${esc(r.phone)}</span>
  ${late(r)?'<span class="tag late">超過 2 小時未聯絡</span>':''}${dups.has(r.id)?'<span class="tag dup">可能重複</span>':''}</span>
  <span class="st st-${esc(r.status)}">${esc(r.status)}</span>
  <span class="meta"><span>${fmtT(r.created_at)} 進單</span><span>${esc(r.city)}${esc(r.district)}</span><span>${esc((r.services||[]).join('、'))}</span>${r.unit_total?`<span>${r.unit_total} 台</span>`:''}<span>希望 ${esc(fmtD(r.date1))}</span>${r.amount!=null?`<span>${money(r.amount)}</span>`:''}</span>
 </button>`).join(''):'<div class="empty">沒有符合的單</div>';
 if(cur&&!rows.find(r=>r.id===cur))closeD();
}
$('#stchips').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;fst=b.dataset.st;render()});
['#q','#fsvc','#fcity','#fper'].forEach(s=>$(s).addEventListener('input',render));
$('#reload').addEventListener('click',load);
$('#xls').addEventListener('click',()=>{
 if(role!=='ceo')return;
 const list=filtered().filter(r=>!fst||r.status===fst);
 if(!list.length){alertBox('目前條件下沒有資料可以匯出');return}
 const safe=v=>{let s=String(v??'');if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};
 const H=['進單時間','狀態','姓名','電話','縣市','鄉鎮區','地址','場所','服務','冷氣台數明細','總台數','狀況','客人描述','希望日期1','希望日期2','時段','室外機','樓層','電梯','停車','家中狀況','品牌','使用年數','得知管道','首次聯絡時間','成交金額','內部備註','客人備註'];
 const ts=s=>{if(!s)return'';const d=new Date(s);return `${ymd(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`};
 const lines=list.map(r=>{const d=r.detail||{};return [ts(r.created_at),r.status,r.name,null,r.city,r.district,r.address,r.place_type,(r.services||[]).join('、'),
  Object.entries(r.units||{}).map(([k,v])=>`${k}×${v}`).join('、'),r.unit_total,(r.symptoms||[]).join('、'),d.problem,r.date1,r.date2,(r.slots||[]).join('、'),
  d.outdoor,d.floor,d.lift,d.park,(d.home||[]).join('、'),d.brand,d.age,r.source,ts(r.contacted_at),r.amount,r.staff_note,d.memo]
  .map((v,i)=>i===3?`="${String(r.phone).replace(/[^0-9]/g,'')}"`:safe(v)).join(',')});
 const csv='﻿'+H.map(safe).join(',')+'\r\n'+lines.join('\r\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
 a.download=`年高預約單_${ymd(new Date()).replace(/-/g,'')}.csv`;document.body.appendChild(a);a.click();
 setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1000);
 alertBox(`已匯出 ${list.length} 筆${DEMO?'（示範資料）':''}，用 Excel 直接開啟即可`);
});
function alertBox(t){let b=$('#toast');if(!b){b=document.createElement('div');b.id='toast';b.setAttribute('role','status');
 b.style.cssText='position:fixed;left:50%;bottom:24px;transform:translateX(-50%);background:var(--navy);color:#fff;padding:12px 18px;border-radius:12px;z-index:50;font-size:15px;max-width:90vw';document.body.appendChild(b)}
 b.textContent=t;b.classList.remove('hide');clearTimeout(b._t);b._t=setTimeout(()=>b.classList.add('hide'),3500)}
$('#list').addEventListener('click',e=>{const b=e.target.closest('.row');if(b)openD(b.dataset.id)});

function openD(id){
 const r=rows.find(x=>x.id===id);if(!r)return;cur=id;const d=r.detail||{};
 const units=Object.entries(r.units||{}).map(([k,v])=>`${k} × ${v}`).join('\n');
 const site=[d.outdoor&&`室外機：${d.outdoor}`,d.floor,d.lift,d.park,...(d.home||[])].filter(Boolean).join('，');
 const f=[['服務',(r.services||[]).join('、')],['冷氣台數',units],['機器',[d.brand,d.age&&`使用 ${d.age}`].filter(Boolean).join('，')],['安裝需求',d.install],['現場',site],
  ['狀況',[(r.symptoms||[]).join('、'),d.problem].filter(Boolean).join('｜')],['希望時間',[fmtD(r.date1),fmtD(r.date2)].filter(Boolean).join(' 或 ')+((r.slots||[]).length?'\n'+r.slots.join('、'):'')],
  ['地址',`${r.city}${r.district}${r.address}${r.place_type?`（${r.place_type}）`:''}`],['客人備註',d.memo],['得知管道',r.source],['進單時間',fmtT(r.created_at)],['首次聯絡',r.contacted_at?`${fmtT(r.contacted_at)}（${dur(new Date(r.contacted_at)-new Date(r.created_at))}後）`:'']].filter(x=>x[1]);
 const el=$('#detail');el.classList.remove('hide');
 el.innerHTML=`<div class="hd"><strong>${esc(r.name)}</strong><span class="st st-${esc(r.status)}" style="background:#fff">${esc(r.status)}</span><button type="button" id="dx">關閉</button></div>
 <div class="acts"><a class="btn acc" href="tel:${esc(r.phone)}">撥打 ${esc(r.phone)}</a><button class="btn ghost" type="button" id="dcp">複製工單</button></div>
 <dl>${f.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
 <div class="edit">
  <div class="two"><div><label for="est">處理狀態</label><select id="est">${ST.map(s=>`<option${s===r.status?' selected':''}>${s}</option>`).join('')}</select></div>
  <div><label for="eam">成交金額</label><input type="number" id="eam" inputmode="numeric" min="0" step="100" value="${r.amount??''}" placeholder="完工時必填"></div></div>
  <div><label for="eno">內部備註</label><textarea id="eno" rows="3" placeholder="例：已報價 6,500，客人週末回覆">${esc(r.staff_note||'')}</textarea></div>
  <div class="err" id="eerr" role="alert"></div><div class="saved" id="esv"></div>
  <button class="btn" type="button" id="esave">儲存</button>
  ${role==='ceo'?'<button class="btn ghost" type="button" id="edel" style="color:var(--err)">刪除這張單</button>':''}
 </div>`;
 $('#dx').onclick=closeD;
 $('#dcp').onclick=async()=>{const t=r.message||f.map(([k,v])=>`■ ${k}：${v}`).join('\n')+`\n■ 聯絡：${r.name} ${r.phone}`;try{await navigator.clipboard.writeText(t);$('#dcp').textContent='已複製 ✓'}catch(e){$('#dcp').textContent='複製失敗'}};
 $('#esave').onclick=()=>saveD(r);
 if($('#edel'))$('#edel').onclick=()=>delD(r);
 render();
}
function closeD(){cur=null;$('#detail').classList.add('hide');$('#detail').innerHTML='';render()}
async function saveD(r){
 const st=$('#est').value,am=$('#eam').value.trim(),no=$('#eno').value.trim();$('#eerr').textContent='';$('#esv').textContent='';
 if(st==='完工'&&am===''){$('#eerr').textContent='狀態改成「完工」時，請填成交金額（沒收費填 0）。';$('#eam').focus();return}
 const patch={status:st,amount:am===''?null:Math.max(0,parseInt(am,10)||0),staff_note:no||null};
 if(st!=='待聯絡'&&!r.contacted_at)patch.contacted_at=new Date().toISOString();
 if(!DEMO){$('#esave').disabled=true;const {error}=await sb.from('bookings').update(patch).eq('id',r.id);$('#esave').disabled=false;
  if(error){$('#eerr').textContent='儲存失敗：'+error.message;return}}
 Object.assign(r,patch);openD(r.id);$('#esv').textContent=DEMO?'已更新（示範模式不會存檔）':'已儲存 ✓';
}
let delArm=0;
async function delD(r){
 if(Date.now()-delArm>4000){delArm=Date.now();$('#edel').textContent='確定刪除？再按一次';return}
 if(!DEMO){const {error}=await sb.from('bookings').delete().eq('id',r.id);if(error){$('#eerr').textContent='刪除失敗：'+error.message;return}}
 rows=rows.filter(x=>x!==r);closeD();
}

/* ---------- stats (ceo) ---------- */
const PER=[['30','近 30 天'],['m','本月'],['lm','上月'],['90','近 90 天']];
function range(){const d=new Date();if(per==='m')return[+new Date(d.getFullYear(),d.getMonth(),1),Date.now()];
 if(per==='lm')return[+new Date(d.getFullYear(),d.getMonth()-1,1),+new Date(d.getFullYear(),d.getMonth(),1)];
 return[Date.now()-per*864e5,Date.now()]}
function bars(el,map){const e=[...map.entries()].sort((a,b)=>b[1]-a[1]),mx=Math.max(1,...e.map(x=>x[1])),tot=e.reduce((a,b)=>a+b[1],0)||1;
 $(el).innerHTML=e.length?e.map(([k,v])=>`<div class="bar"><span>${esc(k)}</span><span class="tr"><span class="fl" style="display:block;width:${v/mx*100}%"></span></span><span class="n">${v}（${Math.round(v/tot*100)}%）</span></div>`).join(''):'<p class="h">這段期間沒有資料</p>'}
function count(arr){const m=new Map();arr.forEach(k=>m.set(k,(m.get(k)||0)+1));return m}
function stats(){
 $('#per').innerHTML=PER.map(([v,l])=>`<button type="button" class="btn ghost" data-p="${v}" style="${per===v?'background:var(--navy);color:#fff;border-color:var(--navy)':''}">${l}</button>`).join('');
 const [a,b]=range(),R=rows.filter(r=>{const t=+new Date(r.created_at);return t>=a&&t<b});
 const done=R.filter(r=>r.status==='完工'),paid=done.filter(r=>r.amount!=null),rev=paid.reduce((s,r)=>s+r.amount,0);
 const valid=R.filter(r=>r.status!=='取消'),ct=R.filter(r=>r.contacted_at).map(r=>new Date(r.contacted_at)-new Date(r.created_at));
 const wait=R.filter(r=>r.status==='待聯絡').length;
 const K=[['進單數',R.length+' 張',`取消 ${R.length-valid.length} 張`],['完工數',done.length+' 張',`成交率 ${R.length?Math.round(done.length/R.length*100):0}%`],
  ['營收',money(rev),`${paid.length} 張有填金額`],['客單價',paid.length?money(rev/paid.length):'—','完工單平均'],
  ['首次聯絡',ct.length?dur(ct.reduce((x,y)=>x+y,0)/ct.length):'—','平均花費時間'],['待聯絡',wait+' 張',wait?'請助理盡快處理':'都處理了']];
 $('#kpis').innerHTML=K.map(([t,v,s])=>`<div class="kpi"><small>${t}</small><b>${esc(v)}</b><em>${esc(s)}</em></div>`).join('');
 const days=[];for(let t=new Date(new Date(a).toDateString());+t<b;t.setDate(t.getDate()+1))days.push(ymd(t));
 const dc=count(R.map(r=>ymd(new Date(r.created_at)))),mx=Math.max(1,...days.map(d=>dc.get(d)||0));
 $('#days').innerHTML=days.map(d=>`<div style="height:${(dc.get(d)||0)/mx*100}%" title="${d}：${dc.get(d)||0} 張"></div>`).join('');
 $('#dlab').innerHTML=days.length?`<span>${days[0].slice(5)}</span><span>${days[days.length-1].slice(5)}</span>`:'';
 $('#dayh').textContent=`單日最多 ${mx===1&&!R.length?0:mx} 張，滑過長條看每天數量`;
 bars('#b-src',count(R.map(r=>r.source||'未填')));
 bars('#b-svc',count(R.flatMap(r=>r.services||[])));
 bars('#b-city',count(R.map(r=>r.city)));
 bars('#b-st',new Map(ST.map(s=>[s,R.filter(r=>r.status===s).length]).filter(x=>x[1])));
}
$('#per').addEventListener('click',e=>{const b=e.target.closest('button[data-p]');if(!b)return;per=b.dataset.p;stats()});

/* 閒置 30 分鐘自動登出 */
let idleT;const IDLE=30*60*1000;
function bump(){clearTimeout(idleT);if(DEMO||!sb)return;idleT=setTimeout(async()=>{await sb.auth.signOut();location.reload()},IDLE)}
['click','keydown','touchstart','scroll'].forEach(ev=>addEventListener(ev,bump,{passive:true}));bump();

boot();
}
