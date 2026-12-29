import {HEADERS,CAR_NAMES} from './config.js';
import {carCode,shift} from './utils.js';
import {scheduleStatus} from './pm-calc.js';
export const CARS=Object.keys(CAR_NAMES), SHIFTS=['เช้า','บ่าย','ดึก'];
export const datePart=v=>String(v??'').slice(0,10);
export function validDate(v){if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v}
export function bangkokDate(now=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day}
export function addDays(date,n){if(!validDate(date))throw Error('วันที่ไม่ถูกต้อง');return new Date(Date.parse(date+'T00:00:00Z')+n*86400000).toISOString().slice(0,10)}
export const daysBetween=(a,b)=>validDate(a)&&validDate(b)?Math.round((Date.parse(b)-Date.parse(a))/86400000):null;
export function monthsForWindow(today){return [...new Set([addDays(today,-7).slice(0,7),today.slice(0,7)])].map(x=>({year:Number(x.slice(0,4)),month:Number(x.slice(5)),car:'all'}))}
const row=(category,severity,car,title,detail,date,source)=>({category,severity,car,title,detail,date,source});
export function inspectionAlerts(rows,today){const start=addDays(today,-7),slots=new Set(),groups=new Map(),out=[];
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
export function repairAlerts(tickets,today){const start=addDays(today,-7),out=[];for(const t of tickets){const car=String(t.car_id);if(!CARS.includes(car))continue;const created=datePart(t.created_at),age=daysBetween(created,today),ref=String(t.repair_id??''),category=String(t.category??'งานซ่อม');
 if(['submitted','in_progress'].includes(t.status)){
 const overdue=age!==null&&age>=7;const severity=t.priority==='critical'||t.priority==='urgent'?'urgent':overdue?'warn':'info';
 const title=overdue?'งานซ่อมค้าง '+age+' วัน':t.status==='submitted'?'รอรับงานแจ้งซ่อม':'อยู่ระหว่างซ่อม';
 out.push(row('repair',severity,car,title,category+' · '+ref+(t.status==='in_progress'?' · กำลังซ่อม':' · รอดำเนินการ'),validDate(created)?created:'','แจ้งซ่อม'))
 }else if(t.status==='completed'){const d=datePart(t.completed_at);if(validDate(d)&&d>=start&&d<=today)out.push(row('repair','info',car,'ซ่อมเสร็จแล้ว',category+' · '+ref,d,'แจ้งซ่อม'))}
 }return out}
export function pmAlerts(data,today){const out=[];for(const v of data.vehicles){const car=String(v.car_id);if(!CARS.includes(car))continue;if(['maintenance','inactive'].includes(v.status))out.push(row('pm',v.status==='inactive'?'urgent':'warn',car,v.status==='maintenance'?'ทะเบียนระบุเข้าซ่อมบำรุง':'ทะเบียนระบุงดใช้งาน','สถานะที่ Admin บันทึกในทะเบียนรถ ไม่ใช่ผลรับรองความพร้อม',datePart(v.updated_at),'บำรุงรักษา'))}
 for(const s of data.schedules){const car=String(s.car_id);if(!CARS.includes(car))continue;const p=scheduleStatus(s,data.latest[car],today);if(!['overdue','soon','unknown'].includes(p.state))continue;
 const detail=[p.dueDate?'ครบวันที่ '+p.dueDate:'',p.dueKm!=null?'ครบที่ '+p.dueKm+' กม.':'',p.days!=null?(p.days<0?'เกิน '+Math.abs(p.days):'เหลือ '+p.days)+' วัน':'',p.km!=null?(p.km<0?'เกิน '+Math.abs(p.km):'เหลือ '+p.km)+' กม.':''].filter(Boolean).join(' · ');
 out.push(row('pm',p.state==='overdue'?'urgent':p.state==='soon'?'warn':'info',car,(p.state==='overdue'?'เกินกำหนด: ':p.state==='soon'?'ใกล้ครบ / ถึงกำหนด: ':'ประเมินรอบไม่ได้: ')+String(s.item??'รายการบำรุงรักษา'),detail||'ตรวจสอบวันที่ เลขไมล์ และรอบบำรุงล่าสุด',p.dueDate||'','บำรุงรักษา'))
 }return out}
export function sortAlerts(items){const rank={urgent:0,warn:1,info:2};return [...items].sort((a,b)=>rank[a.severity]-rank[b.severity]||b.date.localeCompare(a.date)||a.car.localeCompare(b.car))}

