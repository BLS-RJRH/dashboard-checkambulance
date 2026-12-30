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
// Owner rule: duty = calendar date in column A (Bangkok) + shift in column C. The time of day is never used. DAY_START only limits when the daily mail may go out.
const DAY_START=7;
function dutyDate(v){
 const s=String(v??''),m=s.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/);
 if(!m||!validDate(m[1]))return '';
 if(m[2]===undefined)return m[1];
 const local=Date.parse(m[1]+'T'+m[2]+':'+m[3]+':00'+(m[5]?m[5].replace(/^([+-]\d{2})(\d{2})$/,'$1:$2'):'+07:00'))+7*3600000;
 return Number.isFinite(local)?new Date(local).toISOString().slice(0,10):'';
}
// Inspection scope: yesterday (daily report) and today (urgent mail only).
function inspectionAlerts(rows,today){const start=addDays(today,-1),groups=new Map(),out=[];
 for(const r of rows){if(!Array.isArray(r)||r.length!==43)throw Error('โครงสร้างข้อมูลตรวจรถไม่ถูกต้อง');
  const day=dutyDate(r[0]),car=carCode(r[3]),sh=shift(r[2]);if(!validDate(day)||day<start||day>today||!CARS.includes(car))continue;
  const issues=HEADERS.flatMap((h,i)=>i>=5&&String(r[i]??'').trim()==='ผิดปกติ'?[h]:[]);
  if(issues.length){const k=day+'|'+car+'|'+sh;const g=groups.get(k)||{day,car,sh,items:new Set()};issues.forEach(x=>g.items.add(x));groups.set(k,g)}
 }
 // Item names come only from the fixed HEADERS list; free text typed in the sheet never reaches the email.
 for(const g of groups.values())out.push({...row('inspection','urgent',g.car,'พบผลตรวจผิดปกติ '+g.items.size+' รายการ','',g.day,'Dashboard'),shift:SHIFTS.includes(g.sh)?g.sh:'',items:HEADERS.filter(h=>g.items.has(h))});
 return out
}
// Every vehicle and every shift of one day: was an inspection recorded, and by whom (column B)? Uses the date in column A.
function inspectionCoverage(rows,date){
 const seen=new Map();for(const r of rows.filter(r=>dutyDate(r[0])===date)){const k=carCode(r[3])+'|'+shift(r[2]),who=String(r[1]??'').replace(/\s+/g,' ').trim().slice(0,80);if(!seen.has(k))seen.set(k,new Set());if(who)seen.get(k).add(who)}
 return {date,cars:CARS.map(car=>({car,shifts:SHIFTS.map(name=>({name,done:seen.has(car+'|'+name),by:[...(seen.get(car+'|'+name)||[])]}))}))};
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
// "ระบบส่องแสงสว่างตัวรถ [ไฟเบรค]" -> "ไฟเบรค"; ambiguous groups keep their prefix, e.g. "วิทยุสื่อสาร: รับสัญญาณ".
const itemName=h=>{const m=h.match(/^(.*?)\s*\[(.+)\]$/);return !m?h:/^(ระบบ|สัญญาณเสียง)/.test(m[1])?m[2]:m[1]+': '+m[2]};
async function snapshotFromSources(inspections,repairs,pm,day){
 // Structural faults still stop everything: shifted columns would produce wrong alerts.
 const matches=x=>Array.isArray(x.rows)&&JSON.stringify(x.headers)===JSON.stringify(HEADERS);
 const emptyMonth=x=>Array.isArray(x.rows)&&x.rows.length===0&&(x.headers==null||(Array.isArray(x.headers)&&x.headers.length===0));
 // A brand-new month may have no sheet yet; accept that only when another month in the window is valid.
 requireOk(inspections.some(matches)&&inspections.every(x=>matches(x)||emptyMonth(x)),'SOURCE_INVALID',502);
 requireOk(Array.isArray(repairs.rows)&&Array.isArray(pm.vehicles)&&Array.isArray(pm.schedules)&&pm.latest&&pm.today===day,'SOURCE_INVALID',502);
 const alerts=[],notes=[],start=addDays(day,-1);
 // Bad records are skipped and reported. Notes hold position, date and reason only, never the raw cell.
 const skip=(category,source,index,reason,date)=>notes.push({category,text:source+' รายการที่ '+(index+1)+(validDate(date)?' (วันที่ '+dateLabel(date)+')':'')+': '+reason});
 // The sheet gateway drops unreadable rows itself and returns only how many.
 const dropped=k=>Math.max(0,...inspections.map(x=>Number(x.meta?.[k])||0));
 if(dropped('unknownCars'))notes.push({category:'inspection',text:'บันทึกตรวจรถเดือนนี้: เลขรถไม่ถูกต้อง '+dropped('unknownCars')+' แถว'});
 if(dropped('skippedDates'))notes.push({category:'inspection',text:'บันทึกตรวจรถทั้งชีต: อ่านวันที่ไม่ได้ '+dropped('skippedDates')+' แถว'});
 const ir=[];
 for(const x of inspections)x.rows.forEach((r,i)=>{
  if(!Array.isArray(r)||r.length!==43)return skip('inspection','บันทึกตรวจรถ',i,'จำนวนช่องข้อมูลไม่ครบ');
  const d=dutyDate(r[0]);
  if(!validDate(d))return skip('inspection','บันทึกตรวจรถ',i,'วันที่ไม่ถูกต้อง');
  if(d<start)return;
  if(d>day)return skip('inspection','บันทึกตรวจรถ',i,'วันที่อยู่ในอนาคต',d);
  if(!CARS.includes(carCode(r[3])))return skip('inspection','บันทึกตรวจรถ',i,'เลขรถไม่ถูกต้อง',d);
  ir.push(r);
 });
 for(const a of inspectionAlerts(ir,day)){
  // Items are part of the ID, so a new fault recorded later in the same shift alerts again.
  const id=await digest(['inspection',a.car,a.date,a.shift||'unknown',...a.items].join('|'));
  alerts.push({...safeAlert(a,id,a.date,(a.shift?'เวร'+a.shift:'ไม่ระบุเวร')+' ผิดปกติ '+a.items.length+' รายการ: '+a.items.map(itemName).join(', ')),shift:a.shift});
 }
 for(const [i,r] of repairs.rows.entries()){
  if(!r||!CARS.includes(String(r.car_id))||!safeId(r.repair_id)||!timestamp(r.created_at)){skip('repair','แจ้งซ่อม',i,'เลขรถ รหัสงาน หรือวันที่ไม่ถูกต้อง');continue}
  for(const a of repairAlerts([r],day)){const id=await digest(['repair',r.repair_id,a.severity==='urgent'?'urgent':'summary'].join('|'));alerts.push(safeAlert(a,id,a.date,a.title))}
 }
 for(const [i,v] of pm.vehicles.entries()){
  if(!v||!CARS.includes(String(v.car_id))){skip('pm','ทะเบียนรถ',i,'เลขรถไม่ถูกต้อง');continue}
  for(const a of pmAlerts({vehicles:[v],schedules:[],latest:pm.latest},day)){
   const id=await digest(['vehicle',v.car_id,v.status,String(v.updated_at||'unknown')].join('|'));alerts.push(safeAlert(a,id,a.date,a.title))
  }
 }
 for(const [i,s] of pm.schedules.entries()){
  if(!s||!CARS.includes(String(s.car_id))||!safeId(s.id)){skip('pm','รอบบำรุงรักษา',i,'เลขรถหรือรหัสรายการไม่ถูกต้อง');continue}
  const status=scheduleStatus(s,pm.latest[s.car_id],day);
  for(const a of pmAlerts({vehicles:[],schedules:[s],latest:pm.latest},day)){
   const id=await digest(['pm',s.id,status.state,String(s.last_date||''),String(s.last_mileage||''),String(status.dueDate||''),String(status.dueKm??'')].join('|'));
   const label=({overdue:'เกินกำหนดบำรุงรักษา',soon:'ใกล้ครบ / ถึงกำหนดบำรุงรักษา',unknown:'ประเมินรอบบำรุงรักษาไม่ได้'})[status.state];
   alerts.push(safeAlert(a,id,a.date,label));
  }
 }
 requireOk(alerts.length<=5000,'SOURCE_LIMIT',502);
 return {date:day,complete:true,alerts:sortAlerts(alerts.map(a=>({...a,date:a.date||''}))),notes,coverage:inspectionCoverage(ir,start)};
}
function renderMail(kind,date,alerts,notes=[],coverage=null){
 const esc=escapeHTML,daily=kind==='daily',when=dateLabel(date),yesterday=addDays(date,-1),header=daily?'สรุปแจ้งเตือนประจำวัน':'แจ้งเตือนเร่งด่วน';
 // Daily report covers yesterday's inspections; repair and PM entries are the current state.
 const problems=daily?dailyScope(alerts,date):alerts;
 const cover=daily?coverage:null,slots=cover?cover.cars.flatMap(c=>c.shifts.map(s=>({car:c.car,...s}))):[],missing=slots.filter(s=>!s.done);
 const missingByCar=cover?cover.cars.map(c=>({car:c.car,names:c.shifts.filter(s=>!s.done).map(s=>'เวร'+s.name)})).filter(c=>c.names.length):[];
 const count=s=>problems.filter(a=>a.severity===s).length;
 const subject='[EMS] '+header+' · '+when+(daily?(missing.length?' · ขาดตรวจ '+missing.length+' เวร':'')+(count('urgent')?' · เร่งด่วน '+count('urgent'):''):problems.length===1?' · รถ '+problems[0].car:'');
 const summary=severities.map(s=>labels[s]+' '+count(s)).join(' | ')+(cover?' | ตรวจแล้ว '+(slots.length-missing.length)+'/'+slots.length+' เวร':'');
 const rows=problems.slice(0,100),extra=problems.length>100?'แสดง 100 จาก '+problems.length+' รายการ':'';
 const shown=notes.slice(0,20),moreNotes=notes.length>20?'และอีก '+(notes.length-20)+' รายการ':'';
 const none='ไม่พบรายการผิดปกติในข้อมูลที่มีการบันทึก';
 const note='ข้อมูลตามที่บันทึกในระบบ ณ เวลาที่ส่ง ไม่ใช่การรับรองความพร้อมรถ'+(cover?' · นับเวรตามวันที่บันทึกและเวรที่เลือกในฟอร์ม':'');
 const review='อีเมลนี้เป็นสรุปรายวัน หากต้องการดูภาพรวมย้อนหลัง เปิดดูได้ที่ Dashboard';
 const site='https://bls-rjrh.github.io/dashboard-checkambulance/',link=site+(daily?'index.html':'notifications.html');
 const coverTitle=cover?'การตรวจรถเมื่อวาน ('+dateLabel(cover.date)+')':'',coverText=missing.length?'ไม่พบบันทึกตรวจ '+missing.length+' จาก '+slots.length+' เวร':'ตรวจครบทุกคัน ทุกเวร';
 const tone={urgent:['#b42318','#fef3f2'],warn:['#93560a','#fffaeb'],info:['#35536f','#f2f6fa'],ok:['#17663a','#ecfdf3']};
 const h3=t=>'<h3 style="margin:24px 0 8px;font-size:16px;color:#153d62">'+t+'</h3>';
 const cell='padding:10px 8px;border-bottom:1px solid #e5e7eb;vertical-align:top;';
 const card=(label,value,c)=>'<td style="width:33%;padding:12px 6px;text-align:center;background:'+c[1]+';border:4px solid #ffffff"><div style="font-size:24px;font-weight:bold;color:'+c[0]+'">'+value+'</div><div style="font-size:13px;color:#42526b">'+label+'</div></td>';
 const cards=daily?'<table style="width:100%;border-collapse:collapse;margin-top:16px"><tr>'+card(labels.urgent,count('urgent'),count('urgent')?tone.urgent:tone.info)+card(labels.warn,count('warn'),count('warn')?tone.warn:tone.info)+(cover?card('ตรวจแล้ว (เวร)',(slots.length-missing.length)+'/'+slots.length,missing.length?tone.urgent:tone.ok):card(labels.info,count('info'),tone.info))+'</tr></table>':'';
 const table=rows.map(a=>'<tr style="background:'+tone[a.severity][1]+'"><td style="'+cell+'white-space:nowrap"><b>รถ '+esc(a.car)+'</b><br><span style="color:'+tone[a.severity][0]+';font-weight:bold;font-size:13px">'+labels[a.severity]+'</span></td><td style="'+cell+'">'+esc(a.label)+'<br><span style="color:#5c6b7c;font-size:13px">'+labels[a.category]+(a.date?' · '+esc(dateLabel(a.date)):'')+'</span></td></tr>').join('');
 const byText=s=>s.by?.length?s.by.join(', '):'ไม่ระบุชื่อ',byLine=s=>'<div style="font-weight:normal;font-size:12px;color:#42526b;word-break:break-word">โดย '+esc(byText(s))+'</div>';
 const bad=(car,sh)=>problems.some(a=>a.category==='inspection'&&a.car===car&&a.shift===sh);
 const box=(text,c)=>'<td style="padding:10px 4px;text-align:center;border:1px solid #d9e2ec;background:'+c[1]+';color:'+c[0]+';font-weight:bold;font-size:13px">'+text+'</td>';
 const head='padding:8px 4px;border:1px solid #d9e2ec;background:#edf4fa;font-size:13px;text-align:center';
 const grid=cover?'<table style="width:100%;border-collapse:collapse"><tr><th style="'+head+'">รถ</th>'+SHIFTS.map(s=>'<th style="'+head+'">เวร'+s+'</th>').join('')+'</tr>'+cover.cars.map(c=>'<tr><td style="'+head+';font-weight:bold">'+esc(c.car)+'</td>'+c.shifts.map(s=>!s.done?box('✕ ไม่มีบันทึก',tone.urgent):bad(c.car,s.name)?box('! พบผิดปกติ'+byLine(s),tone.warn):box('✓ ตรวจแล้ว'+byLine(s),tone.ok)).join('')+'</tr>').join('')+'</table>':'';
 const html='<div style="font-family:Arial,Tahoma,sans-serif;max-width:640px;margin:auto;color:#172b4d;font-size:15px;line-height:1.55;background:#ffffff"><div style="background:#153d62;color:#ffffff;padding:20px"><b style="font-size:13px">EMS · RUAMJAIRAK HOSPITAL</b><h2 style="margin:6px 0 2px;font-size:21px">'+header+'</h2>'+esc(when)+'</div><div style="padding:0 16px 20px">'
  +cards+(daily?h3('ปัญหาที่ต้องดู'):'<div style="height:16px"></div>')
  +(rows.length?'<table style="width:100%;border-collapse:collapse;text-align:left">'+table+'</table>':'<p style="margin:0">'+none+'</p>')+(extra?'<p>'+extra+'</p>':'')
  +(cover?h3(coverTitle)+'<p style="margin:0 0 8px;font-weight:bold;color:'+(missing.length?tone.urgent:tone.ok)[0]+'">'+coverText+'</p>'+grid+(missingByCar.length?'<p style="margin:12px 0 4px"><b>เวรที่ต้องติดตาม</b></p>'+missingByCar.map(c=>'<div style="padding:2px 0">รถ '+esc(c.car)+': '+c.names.join(', ')+'</div>').join(''):''):'')
  +(notes.length?h3('ข้อมูลที่ระบบข้ามไป ('+notes.length+')')+'<p style="margin:0 0 4px;color:#5c6b7c;font-size:13px">กรุณาแก้ในระบบ เพราะรายการเหล่านี้ไม่ได้ถูกนำมาประเมิน</p>'+shown.map(n=>'<div style="padding:4px 0">'+esc(n.text)+'</div>').join('')+(moreNotes?'<div>'+moreNotes+'</div>':''):'')
  +'<p style="margin:24px 0 12px"><a href="'+link+'" style="display:inline-block;background:#155eaf;color:#ffffff;padding:10px 18px;border-radius:6px;text-decoration:none;font-weight:bold">'+(daily?'เปิด Dashboard':'เปิดศูนย์แจ้งเตือน')+'</a></p><p style="margin:0;color:#5c6b7c;font-size:13px">'+(daily?review+'<br>':'')+note+'</p></div></div>';
 const body=[subject,...(daily?[summary]:[]),'',...(rows.length?rows.map(a=>'- รถ '+a.car+' | '+labels[a.severity]+' | '+labels[a.category]+' | '+a.label+(a.date?' | '+dateLabel(a.date):'')):[none]),...(extra?[extra]:[]),
  ...(cover?['',coverTitle,coverText,...missingByCar.map(c=>'- รถ '+c.car+': '+c.names.join(', ')),...(slots.some(s=>s.done)?['','ผู้ตรวจ',...slots.filter(s=>s.done).map(s=>'- รถ '+s.car+' เวร'+s.name+' โดย '+byText(s))]:[])]:[]),
  ...(notes.length?['','ข้อมูลที่ระบบข้ามไป ('+notes.length+')',...shown.map(n=>'- '+n.text),...(moreNotes?[moreNotes]:[])]:[]),'',...(daily?[review]:[]),note,link].join('\n');
 return {subject,html,body};
}
const bangkokHour=now=>Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',hourCycle:'h23'}).format(now));
const dailyScope=(alerts,date)=>alerts.filter(a=>a.category!=='inspection'||a.date===addDays(date,-1));
async function makePreview(config,s,now,index){
 requireOk(s.date===bangkokDate(now),'SOURCE_STALE',502);
 const selected=index===undefined||index===null?null:config.recipients[index];
 requireOk(index===undefined||index===null||(Number.isInteger(index)&&!!selected),'INVALID_INPUT');
 const scopeCategories=selected?selected.categories:categories;
 const scope=s.alerts.filter(a=>scopeCategories.includes(a.category)),notes=s.notes.filter(n=>scopeCategories.includes(n.category));
 const daily=dailyScope(scope,s.date),closed=bangkokHour(now)>=DAY_START;
 const jobs=await planJobs(config,s,now);
 return {date:s.date,reportDate:addDays(s.date,-1),dailyClosed:closed,dailyEligible:closed&&bangkokHour(now)>=Math.max(DAY_START,config.dailyHour),
  previewCategories:scopeCategories,previewRecipient:selected?index:null,counts:Object.fromEntries(severities.map(x=>[x,daily.filter(a=>a.severity===x).length])),
  urgentCandidates:new Set(scope.filter(a=>a.severity==='urgent').map(a=>a.id)).size,
  planned:jobs.length,plannedDaily:jobs.filter(j=>j.kind==='daily').length,plannedUrgent:jobs.filter(j=>j.kind==='urgent').length,
  report:renderMail('daily',s.date,scope,notes,scopeCategories.includes('inspection')?s.coverage:null)};
}
async function planJobs(settings,snapshot,now){
 requireOk(snapshot.complete===true&&snapshot.date===bangkokDate(now),'SOURCE_INCOMPLETE',502);
 const h=bangkokHour(now);
 const output=[];
 for(const r of settings.recipients.filter(x=>x.enabled)){
  const scope=snapshot.alerts.filter(x=>r.categories.includes(x.category)),notes=(snapshot.notes||[]).filter(x=>r.categories.includes(x.category));
  // Never before 07:00: yesterday's night shift is not finished yet.
  if(r.daily&&h>=Math.max(DAY_START,settings.dailyHour))output.push({key:await digest('daily|'+snapshot.date+'|'+r.email),email:r.email,kind:'daily',...renderMail('daily',snapshot.date,scope,notes,r.categories.includes('inspection')?snapshot.coverage:null)});
  if(r.urgent){
   // Inspection alerts include yesterday, so a fault saved just before midnight is not lost; claims prevent repeats.
   const unique=new Map(scope.filter(a=>a.severity==='urgent').map(a=>[a.id,a]));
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
 // Both flags must be explicitly configured. Automatic sending cannot start before 30 Dec 2026 07:00 Bangkok.
 const deliveryMode=()=>{if(env('NOTIFY_ENABLE_SEND')!=='true')return 'dry_run';
  const mode=env('NOTIFY_SEND_MODE');
  return ['test','test_urgent'].includes(mode)&&emailOK(env('NOTIFY_TEST_RECIPIENT'))?mode:
   mode==='automatic'&&clock().getTime()>=Date.parse('2026-12-30T07:00:00+07:00')?'automatic':'dry_run'};
 const live=()=>deliveryMode()!=='dry_run';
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
      const config=await settings(),sendMode=deliveryMode();
      // A synthetic urgent test never reads or modifies actual ambulance records.
      let jobs=[];
      if(sendMode==='test_urgent'){
       const target=env('NOTIFY_TEST_RECIPIENT').trim().toLowerCase();
       if(config.settings.recipients.some(r=>r.email===target&&r.enabled&&r.urgent&&r.categories.includes('inspection'))){
        const label='ข้อมูลจำลอง: อุปกรณ์ไม่พร้อมใช้งาน (ไม่ใช่เหตุการณ์จริง)';
        jobs=[{key:await digest('one-off-urgent-test-20261230|'+target),email:target,kind:'urgent',
          subject:'[TEST] [EMS] แจ้งเตือนเร่งด่วน · ทดสอบระบบ',
          body:'ทดสอบระบบเท่านั้น — รถจำลอง 51: '+label+'\nไม่มีเหตุการณ์จริง ไม่ต้องดำเนินการ',
          html:'<h2>ทดสอบระบบแจ้งเตือนเร่งด่วน [TEST]</h2><p>รถจำลอง 51: '+label+'</p><p><strong>ไม่มีเหตุการณ์จริง ไม่ต้องดำเนินการ</strong></p>'}];
       }
      } else {
       const s=await snapshot();jobs=await planJobs(config.settings,s,clock());
      }
      if(sendMode==='dry_run'||d.dryRun!==false)return reply({status:'success',mode:'dry_run',planned:jobs.length,jobs:[]});
      requireOk(d.sendMode===sendMode,'SEND_MODE_MISMATCH',403);
      requireOk(emailOK(env('NOTIFY_SENDER'))&&d.sender===env('NOTIFY_SENDER'),'SENDER_MISMATCH',403);
      const capacity=Number(d.capacity);requireOk(Number.isInteger(capacity)&&capacity>=0&&capacity<=30);
      // One-off tests are isolated from production jobs and have stable dedupe keys.
      if(sendMode==='test'){
       const target=env('NOTIFY_TEST_RECIPIENT').trim().toLowerCase();
       jobs=jobs.filter(j=>j.kind==='daily'&&j.email===target).slice(0,1);
       if(jobs.length)jobs=[{...jobs[0],key:await digest('one-off-test|'+target),subject:'[TEST] '+jobs[0].subject}];
      }
      const claimed=[],limit=['test','test_urgent'].includes(sendMode)?Math.min(1,capacity):capacity;
      for(const j of jobs){if(claimed.length>=limit)break;
       const claim=crypto.randomUUID(),rows=await rest('/rest/v1/notification_v172_delivery?on_conflict=dedupe_key',{method:'POST',body:{dedupe_key:j.key,claim_id:claim,recipient:j.email,kind:j.kind,status:'claimed'},prefer:'resolution=ignore-duplicates,return=representation'});
       if(rows.length===1)claimed.push({...j,claim});
      }
      return reply({status:'success',mode:'live',sendMode,jobs:claimed});
    }
    const p=await identity(req);
    if(d.action==='get')return reply({status:'success',...await settings(),history:await history(),live:live(),sendMode:deliveryMode()});
    if(d.action==='save'){
      requireOk(Number.isSafeInteger(d.revision)&&d.revision>=0);
      const config=validateSettings(d.settings);
      const result=await rest('/rest/v1/rpc/notification_v172_save',{method:'POST',body:{p_revision:d.revision,p_settings:config,p_actor:p.user_id}});
      requireOk(result===true,'VERSION_CONFLICT',409);return reply({status:'success',...await settings()});
    }
    if(d.action==='preview'){
      const config=validateSettings(d.settings),s=await snapshot();
      return reply({status:'success',mode:'dry_run',...await makePreview(config,s,clock(),d.previewRecipient),history:await history()});
    }
    throw new Fault('UNKNOWN_ACTION');
   }catch(e){return reply({status:'error',code:e instanceof Fault?e.code:'REQUEST_FAILED'},e instanceof Fault?e.status:400)}
 };
}
export {validateSettings,snapshotFromSources,renderMail,planJobs,createHandler,HEADERS};
if(typeof Deno!=='undefined')Deno.serve(createHandler(k=>Deno.env.get(k)||''));
