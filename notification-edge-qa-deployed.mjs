const HEADERS = ["ประทับเวลา", "ชื่อผู้บันทึกรายการที่ตรวจสอบ", "เวรทำการ", "รถที่ตรวจ", "เลขไมล์", "ความสะอาดภายใน", "ระบบของเหลวในเครื่อง [น้ำมันเครื่อง]", "ระบบของเหลวในเครื่อง [น้ำมันพาวเวอร์]", "ระบบของเหลวในเครื่อง [น้ำมันเบรค]", "ระบบของเหลวในเครื่อง [น้ำยาหล่อเย็น]", "สัญญาณเสียง [สัญญาณแตร]", "สัญญาณเสียง [สัญญาณไซเรน]", "ระบบส่องแสงสว่างตัวรถ [ไฟหรี่]", "ระบบส่องแสงสว่างตัวรถ [ไฟสูง]", "ระบบส่องแสงสว่างตัวรถ [ไฟเลี้ยว]", "ระบบส่องแสงสว่างตัวรถ [ไฟถอย]", "ระบบส่องแสงสว่างตัวรถ [ไฟเบรค]", "ระบบส่องแสงสว่างตัวรถ [ไฟตัดหมอก]", "ระบบส่องแสงสว่างตัวรถ [ไฟฉุกเฉิน]", "ระบบส่องแสงสว่างตัวรถ [ไฟห้องหัตถการ]", "สัญญาณไฟวับวาบรอบคัน [ชุดบนหน้า - หลัง]", "สัญญาณไฟวับวาบรอบคัน [ชุดฝากระโปรง - ซ้ายขวา]", "สัญญาณไฟวับวาบรอบคัน [ไฟฝาท้าย]", "สัญญาณไฟวับวาบรอบคัน [สปอร์ตไลท์ด้านขวา]", "สัญญาณไฟวับวาบรอบคัน [สปอร์ตไลท์ด้านซ้าย]", "ลมยางหน้า", "ลมยางหลัง", "ระบบปรับอากาศ [เครื่องปรับอากาศห้องคนขับ]", "ระบบปรับอากาศ [เครื่องปรับอากาศห้องหัตถการ]", "ระบบปรับอากาศ [เครื่องฟอกอากาศ]", "ระบบปรับอากาศ [พัดลมดูดอากาศ]", "กล้องหน้ารถ", "Telemedicine [กล้อง]", "Telemedicine [ไมค์]", "Telemedicine [ลำโพง]", "วิทยุสื่อสาร [รับสัญญาณ]", "วิทยุสื่อสาร [ทดสอบสัญญาณกับแม่โซน]", "ถังอ๊อกซิเจน [ขนาด G ถังที่ 1]", "ถังอ๊อกซิเจน [ขนาด G ถังที่ 2]", "ถังอ๊อกซิเจน [ขนาด D ถังที่ 1]", "ถังอ๊อกซิเจน [ขนาด D ถังที่ 2 (สำรอง)]", "ระดับน้ำมันเชื้อเพลิง", "แบตเตอร์รี่"];
const MONTHS=['มกราคม','กุมภาพันธ์','มีนาคม','เมษายน','พฤษภาคม','มิถุนายน','กรกฎาคม','สิงหาคม','กันยายน','ตุลาคม','พฤศจิกายน','ธันวาคม'];
const CAR_NAMES={'51':'รถพยาบาล 51','52':'รถพยาบาล 52','53':'รถพยาบาล 53'};
// Production API — URL is public configuration; never insert the private access key here.
const pageSize=10;

const $=id=>document.getElementById(id);
const carCode=v=>(String(v??'').match(/RJR\s*(51|52|53)\b/i)||String(v??'').match(/^(?:รถพยาบาล\s*)?(51|52|53)$/)||[])[1]||'';
const shift=v=>String(v??'').trim().replace(/^เวร\s*/,'');
const checkCols=Array.from({length:32},(_,i)=>i+5).concat(42);
const abnormal=r=>checkCols.some(i=>String(r[i]).trim()==='ผิดปกติ');
const unconfirmed=r=>checkCols.some(i=>String(r[i]??'').trim()!=='ปกติ'&&String(r[i]??'').trim()!=='ผิดปกติ');
const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((o,x)=>(o[x.type]=x.value,o),{});
const current={month:Number(today.month),year:Number(today.year)};
const fmt=n=>Number(n).toLocaleString('th-TH');
const mileageLabel=v=>String(v??'').trim().replace(/,/g,'')||'—';
const dateLabel=s=>{const m=String(s??'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+(Number(m[1])+543):String(s??'').split(/[ T]/)[0]||'—'};


function addMonths(date,months){
 const [y,m,d]=String(date).split('-').map(Number);if(!y||m<1||m>12||d<1||d>31||!Number.isInteger(Number(months)))return null;
 const t=new Date(Date.UTC(y,m-1+Number(months),1));const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
 t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10);
}
const valid=n=>n!==''&&n!=null&&Number.isFinite(Number(n));
function scheduleStatus(s,latest,today){
 const dueDate=s.last_date&&Number(s.interval_months)>0?addMonths(s.last_date,Number(s.interval_months)):null;
 const dueKm=valid(s.last_mileage)&&Number(s.interval_km)>0?Number(s.last_mileage)+Number(s.interval_km):null;
 const days=dueDate?Math.round((Date.parse(dueDate)-Date.parse(today))/86400000):null;
 const km=dueKm!=null&&valid(latest?.mileage)?dueKm-Number(latest.mileage):null;
 // Unknown if a configured mileage limit cannot be evaluated; overdue on either known axis takes precedence.
 let state='unknown';if((days!=null&&days<0)||(km!=null&&km<0))state='overdue';
 else if((days!=null&&days<=30)||(km!=null&&km<=1000))state='soon';
 else if((dueKm==null||km!=null)&&(dueDate!=null||dueKm!=null))state='ok';
 return {state,dueDate,dueKm,days,km};
}




const CARS=Object.keys(CAR_NAMES), SHIFTS=['เช้า','บ่าย','ดึก'];
const datePart=v=>String(v??'').slice(0,10);
function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v}
function bangkokDate(now=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
function addDays(date,n){if(!validDate(date))throw Error('วันที่ไม่ถูกต้อง');return new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
const daysBetween=(a,b)=>validDate(a)&&validDate(b)?Math.round((Date.parse(b)-Date.parse(a))/86400000):null;
function monthsForWindow(today){return [...new Set([addDays(today,-7).slice(0,7),today.slice(0,7)])].map(x=>({year:Number(x.slice(0,4)),month:Number(x.slice(5)),car:'all'}))}
const row=(category,severity,car,title,detail,date,source)=>({category,severity,car,title,detail,date,source});
function inspectionAlerts(rows,today){const start=addDays(today,-7),slots=new Set(),groups=new Map(),out=[];
 for(const r of rows){if(!Array.isArray(r)||r.length!==43)throw Error('โครงสร้างข้อมูลตรวจรถไม่ถูกต้อง');
  const day=datePart(r[0]),car=carCode(r[3]),sh=shift(r[2]);if(!validDate(day)||day<start||day>today||!CARS.includes(car))continue;
  if(SHIFTS.includes(sh))slots.add(day+'|'+car+'|'+sh);
  const issues=HEADERS.flatMap((h,i)=>i>=5&&String(r[i]??'').trim()==='ผิดปกติ'?[h]:[]);
  if(issues.length){const k=day+'|'+car+'|'+sh;const g=groups.get(k)||{day,car,sh,items:new Set()};issues.forEach(x=>g.items.add(x));groups.set(k,g)}
 }
 for(const g of groups.values())out.push(row('inspection','urgent',g.car,'พบผลตรวจผิดปกติ '+g.items.size+' รายการ','เวร'+(g.sh||'ไม่ระบุ')+' · '+[...g.items].join(' • ')+' · ผลตรวจ ณ วันดังกล่าว ไม่ยืนยันสถานะปัจจุบัน',g.day,'Dashboard'));
 for(let d=start;d<today;d=addDays(d,1))for(const car of CARS){const missing=SHIFTS.filter(sh=>!slots.has(d+'|'+car+'|'+sh));if(missing.length)out.push(row('inspection','warn',car,'ไม่พบข้อมูลตรวจ '+missing.length+' เวร','เวร'+missing.join(' / เวร')+' · ตามสมมติฐานตรวจ 3 เวร/วัน กรุณาตรวจสอบตารางปฏิบัติงาน',d,'Dashboard'))}
 return out
}
function repairAlerts(tickets,today){const start=addDays(today,-7),out=[];for(const t of tickets){const car=String(t.car_id);if(!CARS.includes(car))continue;const created=datePart(t.created_at),age=daysBetween(created,today),ref=String(t.repair_id??''),category=String(t.category??'งานซ่อม');
 if(['submitted','in_progress'].includes(t.status)){
 const overdue=age!==null&&age>=7;const severity=t.priority==='critical'||t.priority==='urgent'?'urgent':overdue?'warn':'info';
 const title=overdue?'งานซ่อมค้าง '+age+' วัน':t.status==='submitted'?'รอรับงานแจ้งซ่อม':'อยู่ระหว่างซ่อม';
 out.push(row('repair',severity,car,title,category+' · '+ref+(t.status==='in_progress'?' · กำลังซ่อม':' · รอดำเนินการ'),validDate(created)?created:'','แจ้งซ่อม'))
 }else if(t.status==='completed'){const d=datePart(t.completed_at);if(validDate(d)&&d>=start&&d<=today)out.push(row('repair','info',car,'ซ่อมเสร็จแล้ว',category+' · '+ref,d,'แจ้งซ่อม'))}
 }return out}
function pmAlerts(data,today){const out=[];for(const v of data.vehicles){const car=String(v.car_id);if(!CARS.includes(car))continue;if(['maintenance','inactive'].includes(v.status))out.push(row('pm',v.status==='inactive'?'urgent':'warn',car,v.status==='maintenance'?'ทะเบียนระบุเข้าซ่อมบำรุง':'ทะเบียนระบุงดใช้งาน','สถานะที่ Admin บันทึกในทะเบียนรถ ไม่ใช่ผลรับรองความพร้อม',datePart(v.updated_at),'บำรุงรักษา'))}
 for(const s of data.schedules){const car=String(s.car_id);if(!CARS.includes(car))continue;const p=scheduleStatus(s,data.latest[car],today);if(!['overdue','soon','unknown'].includes(p.state))continue;
 const detail=[p.dueDate?'ครบวันที่ '+p.dueDate:'',p.dueKm!=null?'ครบที่ '+p.dueKm+' กม.':'',p.days!=null?(p.days<0?'เกิน '+Math.abs(p.days):'เหลือ '+p.days)+' วัน':'',p.km!=null?(p.km<0?'เกิน '+Math.abs(p.km):'เหลือ '+p.km)+' กม.':''].filter(Boolean).join(' · ');
 out.push(row('pm',p.state==='overdue'?'urgent':p.state==='soon'?'warn':'info',car,(p.state==='overdue'?'เกินกำหนด: ':p.state==='soon'?'ใกล้ครบ / ถึงกำหนด: ':'ประเมินรอบไม่ได้: ')+String(s.item??'รายการบำรุงรักษา'),detail||'ตรวจสอบวันที่ เลขไมล์ และรอบบำรุงล่าสุด',p.dueDate||'','บำรุงรักษา'))
 }return out}
function sortAlerts(items){const rank={urgent:0,warn:1,info:2};return [...items].sort((a,b)=>rank[a.severity]-rank[b.severity]||b.date.localeCompare(a.date)||a.car.localeCompare(b.car))}


// V1.7.2 isolated notification service; source rules copied from base V1.7.4.
const categories=['inspection','repair','pm'], severities=['urgent','warn','info'];
const labels={inspection:'ตรวจเช็ครถ',repair:'แจ้งซ่อม',pm:'บำรุงรักษา',urgent:'เร่งด่วน',warn:'เฝ้าระวัง',info:'ทั่วไป'};
const emailOK=e=>typeof e==='string'&&e.length<=254&&/^[a-z0-9.!#$%&'*+\/=?^_`{|}~-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i.test(e)&&!e.includes('..');
const safeId=x=>typeof x==='string'&&/^[a-z0-9_-]{1,150}$/i.test(x);
const timestamp=x=>validDate(datePart(x));
const uid=x=>typeof x==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
class Fault extends Error {constructor(code,status=400){super(code);this.code=code;this.status=status}}
const requireOk=(condition,code='INVALID_INPUT',status=400)=>{if(!condition)throw new Fault(code,status)};
const iso=()=>new Date().toISOString();
const digest=async x=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(x))),b=>b.toString(16).padStart(2,'0')).join('');
function validateSettings(x){
 requireOk(x&&Number.isInteger(x.dailyHour)&&x.dailyHour>=0&&x.dailyHour<=23&&Array.isArray(x.recipients)&&x.recipients.length<=30);
 const seen=new Set(), recipients=x.recipients.map(r=>{
   const email=typeof r.email==='string'?r.email.trim().toLowerCase():'';
   requireOk(emailOK(email)&&!seen.has(email)&&['enabled','daily','urgent'].every(k=>typeof r[k]==='boolean'));
   requireOk(Array.isArray(r.categories)&&r.categories.length>0&&r.categories.every(c=>categories.includes(c)));
   seen.add(email);return {email,enabled:r.enabled,daily:r.daily,urgent:r.urgent,categories:[...new Set(r.categories)]};
 });return {dailyHour:x.dailyHour,recipients};
}
const defaultSettings={dailyHour:8,recipients:[]};
const safeAlert=(a,id,date,label)=>{requireOk(CARS.includes(a.car)&&categories.includes(a.category)&&severities.includes(a.severity)&&typeof label==='string','SOURCE_INVALID',502);return {id,category:a.category,severity:a.severity,car:a.car,date:validDate(date)?date:null,label}};
async function snapshotFromSources(inspections,repairs,pm,day){
 requireOk(inspections.every(x=>Array.isArray(x.rows)&&JSON.stringify(x.headers)===JSON.stringify(HEADERS)), 'SOURCE_INVALID',502);
 requireOk(Array.isArray(repairs.rows)&&Array.isArray(pm.vehicles)&&Array.isArray(pm.schedules)&&pm.latest&&pm.today===day,'SOURCE_INVALID',502);
 const ir=inspections.flatMap(x=>x.rows);
 for(const r of ir){requireOk(Array.isArray(r)&&r.length===43&&validDate(datePart(r[0]))&&CARS.includes(carCode(r[3])),'SOURCE_INVALID',502);}
 const alerts=[];
 for(const a of inspectionAlerts(ir,day)){
   // Only existing rule output's static title/shift classification; never include source detail.
   const sh=SHIFTS.find(x=>a.detail.startsWith('เวร'+x))||'unknown';
   const id=await digest(['inspection',a.car,a.date,a.severity==='urgent'?sh:'missing'].join('|'));
   alerts.push(safeAlert(a,id,a.date,a.title));
 }
 for(const r of repairs.rows){
   requireOk(CARS.includes(String(r.car_id))&&safeId(r.repair_id)&&timestamp(r.created_at),'SOURCE_INVALID',502);
   for(const a of repairAlerts([r],day)){const id=await digest(['repair',r.repair_id,a.severity==='urgent'?'urgent':'summary'].join('|'));alerts.push(safeAlert(a,id,a.date,a.title))}
 }
 for(const v of pm.vehicles){
   requireOk(CARS.includes(String(v.car_id)), 'SOURCE_INVALID',502);
   for(const a of pmAlerts({vehicles:[v],schedules:[],latest:pm.latest},day)){
    const id=await digest(['vehicle',v.car_id,v.status,String(v.updated_at||'unknown')].join('|'));alerts.push(safeAlert(a,id,a.date,a.title))
   }
 }
 for(const s of pm.schedules){
   requireOk(CARS.includes(String(s.car_id))&&safeId(s.id),'SOURCE_INVALID',502);
   const status=scheduleStatus(s,pm.latest[s.car_id],day);
   for(const a of pmAlerts({vehicles:[],schedules:[s],latest:pm.latest},day)){
     const id=await digest(['pm',s.id,status.state,String(s.last_date||''),String(s.last_mileage||''),String(status.dueDate||''),String(status.dueKm??'')].join('|'));
     const label=({overdue:'เกินกำหนดบำรุงรักษา',soon:'ใกล้ครบ / ถึงกำหนดบำรุงรักษา',unknown:'ประเมินรอบบำรุงรักษาไม่ได้'})[status.state];
     alerts.push(safeAlert(a,id,a.date,label));
   }
 }
 requireOk(alerts.length<=5000,'SOURCE_LIMIT',502);
 return {date:day,complete:true,alerts:sortAlerts(alerts.map(a=>({...a,date:a.date||''})))};
}
function renderMail(kind,date,alerts){
 const header=kind==='urgent'?'แจ้งเตือนเร่งด่วน':'สรุปแจ้งเตือนประจำวัน';
 const subject='[EMS] '+header+' · '+date;
 const counts=Object.fromEntries(severities.map(s=>[s,alerts.filter(a=>a.severity===s).length]));
 const summary=severities.map(s=>labels[s]+' '+counts[s]).join(' | ');
 const rows=alerts.slice(0,100), note='ข้อมูลตามที่บันทึกในระบบ ไม่ใช่การรับรองความพร้อมรถ · เวรตรวจเป็นสมมติฐาน 3 เวรต่อวัน';
 const extra=alerts.length>100?'แสดง 100 จาก '+alerts.length+' รายการ':'';
 const esc=escapeHTML;
 const html='<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#172b4d"><header style="background:#153d62;color:white;padding:24px"><b>EMS · RUAMJAIRAK HOSPITAL</b><h2>'+header+'</h2>'+esc(date)+'</header><div style="background:#edf4fa;padding:16px"><b>'+summary+'</b></div><table style="width:100%;border-collapse:collapse;text-align:left;font-size:14px"><thead><tr><th>รถ</th><th>ประเภท</th><th>ระดับ</th><th>รายการ</th><th>วันที่</th></tr></thead><tbody>'+rows.map(a=>'<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">'+esc(a.car)+'</td><td>'+labels[a.category]+'</td><td>'+labels[a.severity]+'</td><td>'+esc(a.label)+'</td><td>'+esc(a.date||'—')+'</td></tr>').join('')+'</tbody></table><p>'+extra+'</p><p>'+note+'</p><p><a href="https://bls-rjrh.github.io/dashboard-checkambulance/notifications.html">เปิด Notification Center</a></p></div>';
 return {subject,html,body:[subject,summary,...rows.map(a=>[a.car,labels[a.category],labels[a.severity],a.label,a.date||'—'].join(' | ')),extra,note,'https://bls-rjrh.github.io/dashboard-checkambulance/notifications.html'].join('\n')};
}
async function planJobs(settings,snapshot,now){
 requireOk(snapshot.complete===true&&snapshot.date===bangkokDate(now),'SOURCE_INCOMPLETE',502);
 const h=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',hourCycle:'h23'}).format(now));
 const output=[];
 for(const r of settings.recipients.filter(x=>x.enabled)){
  const scope=snapshot.alerts.filter(x=>r.categories.includes(x.category));
  if(r.daily&&h>=settings.dailyHour)output.push({key:await digest('daily|'+snapshot.date+'|'+r.email),email:r.email,kind:'daily',...renderMail('daily',snapshot.date,scope)});
  if(r.urgent){
   const unique=new Map(scope.filter(a=>a.severity==='urgent'&&(a.category!=='inspection'||a.date===snapshot.date)).map(a=>[a.id,a]));
   for(const a of unique.values())output.push({key:await digest('urgent|'+r.email+'|'+a.id),email:r.email,kind:'urgent',...renderMail('urgent',snapshot.date,[a])});
  }
 }
 return output;
}
function createHandler(env,fetcher=fetch,clock=()=>new Date()){
 const root=env('SUPABASE_URL'),service=env('SUPABASE_SERVICE_ROLE_KEY'),anon=env('SUPABASE_ANON_KEY')||env('SUPABASE_PUBLISHABLE_KEY');
 async function rest(path,{method='GET',body,token=service,apikey=service,prefer}={}){
   requireOk(root&&service&&anon,'NOT_CONFIGURED',503);
   const r=await fetcher(root+path,{method,headers:{apikey,Authorization:'Bearer '+token,'Content-Type':'application/json',...(prefer?{Prefer:prefer}:{})},...(body===undefined?{}:{body:JSON.stringify(body)})});
   if(!r.ok)throw new Fault('BACKEND_ERROR',502);
   return r.status===204?null:JSON.parse(await r.text()||'null');
 }
 async function identity(req){
  const token=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];requireOk(token,'UNAUTHORIZED',401);
  let u,c;try{u=await rest('/auth/v1/user',{token,apikey:anon});const p=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');c=JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,'=')))}catch{throw new Fault('UNAUTHORIZED',401)}
  requireOk(uid(u?.id)&&c.sub===u.id&&c.is_anonymous!==true&&uid(c.session_id),'UNAUTHORIZED',401);
  requireOk(await rest('/rest/v1/rpc/ambulance_pilot_session_valid',{method:'POST',body:{p_user:u.id,p_session:c.session_id}})===true,'UNAUTHORIZED',401);
  const [p]=await rest('/rest/v1/profiles?user_id=eq.'+u.id+'&select=user_id,username,role_code,is_active,must_change_password,password_operation');
  requireOk(p?.is_active===true&&!p.must_change_password&&!p.password_operation&&p.role_code==='super_admin','FORBIDDEN',403);
  const permissions=await rest('/rest/v1/role_permissions?role_code=eq.super_admin&select=permission_code');
  requireOk(permissions.some(x=>x.permission_code==='notifications.read'),'FORBIDDEN',403);
  return p;
 }
 async function gas(action,params,credential){
   const url=env('GAS_API_URL');requireOk(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url)&&credential,'GAS_NOT_CONFIGURED',503);
   const res=await fetcher(url,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...params,action,access_key:credential}),redirect:'follow',signal:AbortSignal.timeout(90000)});
   requireOk(res.ok,'GAS_ERROR',502);const out=await res.json();requireOk(out?.status==='success','GAS_ERROR',502);return out;
 }
 async function snapshot(){
   const day=bangkokDate(clock()),session=await gas('session_login',{},env('GAS_ADMIN_ACCESS_KEY'));
   requireOk(session.role==='admin'&&/^SES-[a-f0-9]{64}$/.test(session.session_token),'GAS_SESSION_INVALID',502);
   try{
     // Existing GAS sessions are used only for allowlisted reads.
     const inspections=await Promise.all(monthsForWindow(day).map(f=>gas('dashboard',f,session.session_token)));
     const repairs=await gas('maintenance_list',{car:'all'},session.session_token);
     const pm=await gas('pm_list',{},session.session_token);
     requireOk(bangkokDate(clock())===day,'SOURCE_STALE',502);
     return await snapshotFromSources(inspections,repairs,pm,day);
   }finally{try{await gas('session_logout',{},session.session_token)}catch{}}
 }
 async function settings(){const rows=await rest('/rest/v1/notification_v172_settings?id=eq.1&select=revision,settings');requireOk(rows.length===1,'SETTINGS_NOT_READY',503);return {revision:rows[0].revision,settings:validateSettings(rows[0].settings)}}
 async function history(){return await rest('/rest/v1/notification_v172_delivery?select=kind,status,created_at,finished_at&order=created_at.desc&limit=50')}
 const live=()=>false; // QA only: cannot claim live delivery until separately approved.
 async function workerAuth(req){const key=req.headers.get('x-notification-worker')||'',expected=env('NOTIFY_WORKER_SECRET'); requireOk(expected&&expected.length>=32&&key.length<=256&&await digest(key)===await digest(expected),'UNAUTHORIZED',401)}
 return async req=>{
   const origin=req.headers.get('origin')||'', allowed=origin==='https://bls-rjrh.github.io'||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
   const headers={'Content-Type':'application/json','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS',...(allowed?{'Access-Control-Allow-Origin':origin}:{})};
   const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers});
   if(origin&&!allowed)return reply({status:'error',code:'ORIGIN_DENIED'},403);
   if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
   if(req.method!=='POST')return reply({status:'error',code:'METHOD_NOT_ALLOWED'},405);
   try{
    const raw=await req.text();requireOk(raw.length<=60000,'TOO_LARGE',413);const d=JSON.parse(raw);
    if(d.action==='worker_plan'||d.action==='worker_finish'){
      await workerAuth(req);
      if(d.action==='worker_finish'){
       requireOk(/^[a-f0-9]{64}$/.test(d.key)&&['sent','failed','uncertain'].includes(d.status)&&uid(d.claim),'INVALID_INPUT');
       const rows=await rest('/rest/v1/notification_v172_delivery?dedupe_key=eq.'+d.key+'&claim_id=eq.'+d.claim+'&status=eq.claimed',{method:'PATCH',body:{status:d.status,finished_at:iso()},prefer:'return=representation'});
       requireOk(rows.length===1,'CLAIM_NOT_FOUND',409);return reply({status:'success'});
      }
      const config=await settings(),s=await snapshot(),jobs=await planJobs(config.settings,s,clock());
      if(!live()||d.dryRun!==false)return reply({status:'success',mode:'dry_run',planned:jobs.length,jobs:[]});
      requireOk(emailOK(env('NOTIFY_SENDER'))&&d.sender===env('NOTIFY_SENDER'),'SENDER_MISMATCH',403);
      const capacity=Number(d.capacity);requireOk(Number.isInteger(capacity)&&capacity>=0&&capacity<=30);
      const claimed=[];
      for(const j of jobs){if(claimed.length>=capacity)break;
       const claim=crypto.randomUUID(),rows=await rest('/rest/v1/notification_v172_delivery?on_conflict=dedupe_key',{method:'POST',body:{dedupe_key:j.key,claim_id:claim,recipient:j.email,kind:j.kind,status:'claimed'},prefer:'resolution=ignore-duplicates,return=representation'});
       if(rows.length===1)claimed.push({...j,claim});
      }
      return reply({status:'success',mode:'live',jobs:claimed});
    }
    if(d.action==='qa_probe'){
      const provided=req.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]||'';
      let authorized=!!(service&&provided&&await digest(provided)===await digest(service));
      const apiKey=req.headers.get('apikey')||'';
      const secret=apiKey.startsWith('sb_secret_')?apiKey:provided.startsWith('sb_secret_')?provided:'';
      if(!authorized&&secret&&secret.length<=256){
        const check=await fetcher(root+'/rest/v1/notification_v172_settings?select=id&limit=1',{headers:{apikey:secret}});
        if(check.ok){const rows=await check.json();authorized=Array.isArray(rows)&&rows.length===1&&rows[0].id===1;}
      }
      requireOk(authorized,'UNAUTHORIZED',401);
      const config=await settings(),s=await snapshot(),jobs=await planJobs(config.settings,s,clock());
      const sim=d.simulate===true?await planJobs(validateSettings({dailyHour:0,recipients:[{email:'qa@example.invalid',enabled:true,daily:true,urgent:true,categories:[...categories]}]}),s,clock()):[];
      return reply({status:'success',mode:'dry_run',date:s.date,simulation:{planned:sim.length,daily:sim.filter(j=>j.kind==='daily').length,urgent:sim.filter(j=>j.kind==='urgent').length,subject:sim[0]?.subject||null,htmlCharacters:sim[0]?.html?.length||0},counts:Object.fromEntries(severities.map(x=>[x,s.alerts.filter(a=>a.severity===x).length])),sources:Object.fromEntries(categories.map(x=>[x,s.alerts.filter(a=>a.category===x).length])),planned:jobs.length,recipientCount:config.settings.recipients.length,live:false,deliveryClaimed:0});
    }
    const p=await identity(req);
    if(d.action==='get')return reply({status:'success',...await settings(),history:await history(),live:live()});
    if(d.action==='save'){
      requireOk(Number.isSafeInteger(d.revision)&&d.revision>=0);
      const config=validateSettings(d.settings);
      const result=await rest('/rest/v1/rpc/notification_v172_save',{method:'POST',body:{p_revision:d.revision,p_settings:config,p_actor:p.user_id}});
      requireOk(result===true,'VERSION_CONFLICT',409);return reply({status:'success',...await settings()});
    }
    if(d.action==='preview'){
      const config=validateSettings(d.settings),s=await snapshot();
      const jobs=await planJobs(config,s,clock());
      const sample=renderMail('daily',s.date,s.alerts);
      return reply({status:'success',mode:'dry_run',date:s.date,counts:Object.fromEntries(severities.map(x=>[x,s.alerts.filter(a=>a.severity===x).length])),planned:jobs.length,report:sample,history:await history()});
    }
    throw new Fault('UNKNOWN_ACTION');
   }catch(e){return reply({status:'error',code:e instanceof Fault?e.code:'REQUEST_FAILED'},e instanceof Fault?e.status:400)}
 };
}
export {validateSettings,snapshotFromSources,renderMail,planJobs,createHandler,HEADERS};
if(typeof Deno!=='undefined')Deno.serve(createHandler(k=>Deno.env.get(k)||''));
