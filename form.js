{
/* ===== 年高設定：上線前填這兩個 ===== */
const LINE_OA_ID = '@nienkao';
const PHONE = '03-4910700';

const SVC=[
 ['clean','冷氣清洗保養','拆洗、高壓清洗'],
 ['repair','冷氣維修','不冷、漏水、異音'],
 ['install','冷氣安裝','新機安裝'],
 ['swap','舊換新','拆舊機、裝新機'],
 ['move','移機','搬家或換位置'],
 ['remove','拆機回收','拆除舊機'],
 ['other','其他家電清洗','洗衣機、水管、吸頂扇、清淨機濾網']
];
const UNITS=[
 ['分離式室內機','最常見，掛在牆上'],
 ['分離式室外機','放在陽台或外牆'],
 ['窗型冷氣','嵌在窗戶或牆洞'],
 ['吊隱／崁入式室內機','藏在天花板內'],
 ['吊隱／崁入式室外機',''],
 ['不確定',' 請拍照給我們看']
];
const OUT=['陽台／地面','外牆（需吊掛）','頂樓','窗外架子','不確定'];
const SYM=['溫度異常（不冷／不熱）','有異音','出風口漏水','排水管漏水','無法開機','有異味','顯示錯誤碼'];
const SLOT=['上午 9–12','下午 13–17','傍晚 17 以後','都可以'];
const CITY=['台北市','新北市','桃園市','基隆市','新竹市','新竹縣','苗栗縣','台中市','彰化縣','南投縣','雲林縣','嘉義市','嘉義縣','台南市','高雄市','屏東縣','宜蘭縣','花蓮縣','台東縣','澎湖縣','金門縣','連江縣'];

const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chips=(el,name,arr,type)=>{$(el).innerHTML=arr.map((a,i)=>{const [v,t,s]=Array.isArray(a)?a:[a,a,''];
 return `<div class="chip"><input type="${type}" name="${name}" id="${name}${i}" value="${esc(v)}"><label for="${name}${i}">${esc(t)}${s?`<small>${esc(s)}</small>`:''}</label></div>`}).join('')};
chips('#svc','svc',SVC,'checkbox');chips('#outdoor','out',OUT,'radio');chips('#symptom','sym',SYM,'checkbox');chips('#slot','slot',SLOT,'checkbox');chips('#home','home',['家中有小孩','家中有寵物','有長輩或需安靜','需管理室登記'],'checkbox');
$('#units').innerHTML=UNITS.map(([t,s],i)=>`<div class="unit"><span>${esc(t)}${s?`<small>${esc(s)}</small>`:''}</span><div class="stepper"><button type="button" data-u="${i}" data-d="-1" aria-label="${esc(t)}減一">−</button><output id="u${i}">0</output><button type="button" data-u="${i}" data-d="1" aria-label="${esc(t)}加一">+</button></div></div>`).join('');
$('#city').innerHTML='<option value="">請選擇</option>'+CITY.map(c=>`<option>${c}</option>`).join('');
const qty=UNITS.map(()=>0);
const today=new Date();const ymd=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const tmr=new Date(today);tmr.setDate(tmr.getDate()+1);$('#d1').min=$('#d2').min=ymd(tmr);
$('#t-date').textContent=`${today.getMonth()+1}/${today.getDate()}`;

const vals=n=>[...document.querySelectorAll(`input[name=${n}]:checked`)].map(i=>i.value);
const v=id=>$('#'+id).value.trim();
const md=s=>{if(!s)return'';const [y,m,d]=s.split('-').map(Number);const w='日一二三四五六'[new Date(y,m-1,d).getDay()];return `${m}/${d}（${w}）`};

function data(){
 const s=vals('svc');const svcNames=s.map(k=>SVC.find(x=>x[0]===k)[1]);
 const needUnits=s.some(k=>['clean','repair','move','remove','swap'].includes(k));
 const needInstall=s.some(k=>['install','swap'].includes(k));
 const units=UNITS.map((u,i)=>qty[i]?`${u[0]} × ${qty[i]}`:'').filter(Boolean);
 return {s,svcNames,needUnits,needInstall,units,
  machine:[v('brand'),v('age')?`使用 ${v('age')}`:''].filter(Boolean).join('，'),
  install:needInstall?[v('rooms')?`${v('rooms')} 個空間`:'',v('ping'),v('newbrand')].filter(Boolean).join('，'):'',
  site:[...vals('home'),vals('out')[0]?`室外機：${vals('out')[0]}`:'',v('floor'),v('lift'),v('park')?`停車${v('park')==='有停車位可用'?'：有車位':v('park')}`:''].filter(Boolean).join('，'),
  problem:[vals('sym').join('、'),v('problem')].filter(Boolean).join('｜'),
  time:[md(v('d1')),md(v('d2'))].filter(Boolean).join(' 或 ')+(vals('slot').length?`\n${vals('slot').join('、')}`:''),
  who:[v('name'),v('phone')].filter(Boolean).join('  '),
  addr:[$('#city').value,v('dist'),v('addr')].join(''),
  ptype:v('ptype'),src:v('src'),memo:v('memo')};
}

function rows(d){return [
 ['服務',d.svcNames.join('、')],
 ['冷氣台數',d.needUnits?d.units.join('\n'):''],
 ['機器',d.machine],
 ['安裝需求',d.install],
 ['現場',d.site],
 ['狀況',d.problem],
 ['希望時間',d.time],
 ['聯絡人',d.who],
 ['地址',d.addr+(d.ptype?`（${d.ptype}）`:'')],
 ['備註',d.memo]
].filter(([k,val])=>val||['服務','希望時間','聯絡人','地址'].includes(k))}

function render(){
 const d=data();
 $('#bulk').classList.toggle('hide',qty.reduce((a,b)=>a+b,0)<6);
 $('#s-units').classList.toggle('hide',d.s.length>0&&!d.needUnits);
 $('#s-install').classList.toggle('hide',!d.needInstall);
 $('#s-install h2 b').textContent=d.needUnits?'2+':'2';
 $('#g-problem').classList.toggle('hide',!d.s.includes('repair')&&d.s.length>0);
 $('#t').innerHTML=rows(d).map(([k,val])=>`<dt>${esc(k)}</dt><dd class="${val?'':'empty'}">${val?esc(val):'尚未填寫'}</dd>`).join('');
}

function text(){
 const d=data();
 return '【年高冷氣預約單】\n'+rows(d).filter(r=>r[1]).map(([k,val])=>`■ ${k}：${val.includes('\n')?'\n'+val:val}`).join('\n')+(d.src?`\n■ 得知管道：${d.src}`:'')+'\n（照片會接著傳）';
}

function record(){
 const d=data();const units={};UNITS.forEach((u,i)=>{if(qty[i])units[u[0]]=qty[i]});
 return {services:d.svcNames,units,unit_total:qty.reduce((a,b)=>a+b,0),symptoms:vals('sym'),
  date1:v('d1')||null,date2:v('d2')||null,slots:vals('slot'),
  name:v('name'),phone:v('phone').replace(/[-\s]/g,''),city:$('#city').value,district:v('dist'),address:v('addr'),
  place_type:v('ptype')||null,source:v('src')||null,
  detail:{brand:v('brand'),age:v('age'),install:d.install,outdoor:vals('out')[0]||'',floor:v('floor'),lift:v('lift'),park:v('park'),home:vals('home'),problem:v('problem'),memo:v('memo')},
  message:text()};
}
let lastSent='';const T0=Date.now();
function save(){
 const C=window.NK_CONFIG||{};if(!C.SUPABASE_URL||!C.SUPABASE_ANON_KEY)return;
 if($('#hp_site').value||Date.now()-T0<5000)return;
 const r=record();const k=JSON.stringify(r);if(k===lastSent)return;lastSent=k;
 try{fetch(C.SUPABASE_URL.replace(/\/$/,'')+'/rest/v1/bookings',{method:'POST',keepalive:true,
  headers:Object.assign({apikey:C.SUPABASE_ANON_KEY,'Content-Type':'application/json',Prefer:'return=minimal'},C.SUPABASE_ANON_KEY.startsWith('sb_')?{}:{Authorization:'Bearer '+C.SUPABASE_ANON_KEY}),
  body:k}).catch(()=>{lastSent=''})}catch(e){lastSent=''}
}

function check(){
 let ok=true;const set=(id,m)=>{const e=$('#m-'+id);if(e)e.textContent=m||'';const f=$('#'+id);if(f&&f.tagName!=='DIV')f.classList.toggle('bad',!!m);if(m){ok=false}};
 const d=data();
 set('svc',d.s.length?'':'請至少選一項服務');
 set('units',d.needUnits&&!qty.some(Boolean)?'請填寫冷氣台數（不確定就選「不確定」）':'');
 set('d1',v('d1')?'':'請選一個希望日期');
 set('name',v('name')?'':'請填稱呼');
 set('phone',/^09\d{8}$/.test(v('phone').replace(/[-\s]/g,''))?'':'請填 10 碼手機，例：0912345678');
 set('city',$('#city').value?'':'請選縣市');
 set('dist',v('dist')?'':'請填鄉鎮區');
 set('addr',v('addr')?'':'請填詳細地址');
 const n=[...document.querySelectorAll('.msg')].filter(m=>m.textContent).length;const es=$('#errsum');es.classList.toggle('hide',ok);es.textContent=ok?'':`還有 ${n} 個地方沒填完整，已幫你標成紅色，補完再按一次就可以送出。`;
 if(!ok){const first=[...document.querySelectorAll('.msg')].find(m=>m.textContent);first?.closest('section')?.scrollIntoView({behavior:'smooth',block:'start'})}
 return ok;
}

$('#units').addEventListener('click',e=>{const b=e.target.closest('button[data-u]');if(!b)return;const i=+b.dataset.u;qty[i]=Math.max(0,Math.min(50,qty[i]+ +b.dataset.d));$('#u'+i).textContent=qty[i];render()});
$('#f').addEventListener('input',render);$('#f').addEventListener('change',render);

$('#f').addEventListener('submit',e=>{e.preventDefault();if(!check())return;
 const t=text();$('#out').textContent=t;save();
 const a=$('#toLine');
 if(LINE_OA_ID){a.href=`https://line.me/R/oaMessage/${LINE_OA_ID}/?${encodeURIComponent(t)}`;a.classList.remove('hide')}
 else{a.classList.add('hide');$('#done-hint').textContent='請按「複製內容」，貼到年高的 LINE 或訊息裡傳給我們，順便附上照片。'}
 $('#contact').textContent=[LINE_OA_ID?`LINE 官方帳號：${LINE_OA_ID}`:'',PHONE?`客服電話：${PHONE}`:''].filter(Boolean).join('｜');
 $('#f').classList.add('hide');$('#done').classList.remove('hide');$('#done').scrollIntoView({behavior:'smooth'});
});
$('#copy').addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#out').textContent);$('#copy').textContent='已複製 ✓'}catch(err){const r=document.createRange();r.selectNodeContents($('#out'));const s=getSelection();s.removeAllRanges();s.addRange(r);$('#copy').textContent='已選取，請長按複製'}});
$('#back').addEventListener('click',()=>{$('#done').classList.add('hide');$('#f').classList.remove('hide');$('#copy').textContent='複製內容';scrollTo({top:0,behavior:'smooth'})});

render();
}
