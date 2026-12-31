// V1.9 isolated prototype: normalized records only, no network or credentials.
export const SHIFTS=['เช้า','บ่าย','ดึก'];
export const CARS=['51','52','53'];
const DAY=86400000, BKK=7*3600000;
export function validDay(s){return typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&Number.isFinite(Date.parse(s+'T00:00:00Z'))&&new Date(Date.parse(s+'T00:00:00Z')).toISOString().slice(0,10)===s}
export function instant(v){
 if(typeof v!=='string')return null;
 const m=v.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?$/);
 if(!m||!validDay(m[1])||+m[2]>23||+m[3]>59||+(m[4]||0)>59)return null;
 const n=Date.parse(m[1]+'T'+m[2]+':'+m[3]+':'+(m[4]||'00')+(m[5]||'+07:00'));
 return Number.isFinite(n)?n:null;
}
export function dutyDay(v){if(validDay(v))return v;const n=instant(v);return n===null?null:new Date(n+BKK).toISOString().slice(0,10)}
export function daysOf(month,today){
 if(!validDay(month+'-01')||!validDay(today))throw Error('Invalid period');
 const n=Date.parse(month+'-01T00:00:00Z'), out=[];
 for(let t=n;new Date(t).toISOString().slice(0,7)===month;t+=DAY){const d=new Date(t).toISOString().slice(0,10);if(d<today)out.push(d)}
 return out;
}
export function coverage(rows,month,cars,today){
 const days=daysOf(month,today), daySet=new Set(days), ids=[...new Set(cars)];
 if(!ids.length||ids.some(c=>!CARS.includes(c)))throw Error('Invalid vehicle filter');
 if(!Array.isArray(rows))return null;
 const slots=new Map(); let invalid=0,duplicates=0;
 for(const r of rows){
  if(!r||!ids.includes(r.car))continue;
  const d=dutyDay(r.date);
  if(!d){invalid++;continue}
  if(!daySet.has(d))continue;
  if(!SHIFTS.includes(r.shift)){invalid++;continue}
  const key=[d,r.car,r.shift].join('|');
  if(slots.has(key))duplicates++;
  slots.set(key, Boolean(slots.get(key)||r.abnormal===true));
 }
 if(invalid)return {unavailable:true,invalid,duplicates};
 const missing=[],byCar=ids.map(car=>{
  let done=0,abnormal=0;
  const byShift=SHIFTS.map(shift=>{
   let count=0;for(const date of days){const key=[date,car,shift].join('|');if(slots.has(key)){count++;if(slots.get(key))abnormal++}else missing.push({date,car,shift})}
   done+=count;return {shift,done:count,expected:days.length,missing:days.length-count}
  });
  const expected=days.length*3;return {car,done,expected,missing:expected-done,abnormal,byShift,percent:expected?100*done/expected:null}
 });
 const expected=days.length*ids.length*3,done=byCar.reduce((s,c)=>s+c.done,0);
 return {expected,done,missing:expected-done,percent:expected?100*done/expected:null,byCar,missingSlots:missing.sort((a,b)=>b.date.localeCompare(a.date)),duplicates,cutoff:days.at(-1)||null};
}
export function repairs(rows,month,cars,asOf){
 if(!Array.isArray(rows))return null;
 const at=instant(asOf);if(at===null)throw Error('Invalid snapshot');
 const seen=new Map();let invalid=0;
 for(const r of rows){
  if(!r||!cars.includes(r.car))continue;
  const start=instant(r.created),status=r.status;
  if(!r.id||start===null||start>at||!['submitted','in_progress','completed','delete_pending'].includes(status)){invalid++;continue}
  if(seen.has(r.id)){invalid++;continue}
  seen.set(r.id,{...r,start});
 }
 if(invalid)return {unavailable:true,invalid};
 const cohort=[...seen.values()].filter(r=>dutyDay(r.created).startsWith(month)&&r.status!=='delete_pending');
 const closed=cohort.filter(r=>r.status==='completed');
 const durations=closed.map(r=>{const end=instant(r.completed);return end!==null&&end>=r.start&&end<=at?(end-r.start)/3600000:null}).filter(n=>n!==null);
 return {opened:cohort.length,closed:closed.length,open:cohort.length-closed.length,backlog:[...seen.values()].filter(r=>['submitted','in_progress'].includes(r.status)).length,meanHours:durations.length?durations.reduce((a,b)=>a+b,0)/durations.length:null,validDurations:durations.length,excludedDelete:[...seen.values()].filter(r=>r.status==='delete_pending').length};
}
export function pmSummary(rows,cars){
 if(!Array.isArray(rows))return null;
 const result={overdue:0,soon:0,ok:0,unknown:0,items:[]};
 for(const r of rows){if(!r||!cars.includes(r.car))continue;const state=['overdue','soon','ok','unknown'].includes(r.state)?r.state:'unknown';result[state]++;result.items.push({car:r.car,item:r.item,state})}
 return result;
}
export function monthList(month,n=6){if(!validDay(month+'-01'))throw Error('Invalid period');const [y,m]=month.split('-').map(Number);return Array.from({length:n},(_,i)=>new Date(Date.UTC(y,m-n+i,1)).toISOString().slice(0,7))}
