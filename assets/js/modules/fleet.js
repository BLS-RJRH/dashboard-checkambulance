import {HEADERS,CAR_NAMES} from '../config.js';
import {$,carCode,shift,unconfirmed,escapeHTML,pad,dateLabel,fmt} from '../utils.js';
import {model} from '../session.js';

export const SHIFTS=['เช้า','บ่าย','ดึก'];
export function bangkokDate(now=new Date()){
 const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
 const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
}
export function monthBounds(f){const prefix=f.year+'-'+pad(f.month);return {start:prefix+'-01',end:prefix+'-'+pad(new Date(Date.UTC(f.year,f.month,0)).getUTCDate())}}
export function fleetSummary(rows,f,date,today=bangkokDate()){
 const {start,end}=monthBounds(f),ids=f.car==='all'?Object.keys(CAR_NAMES):[f.car];
 const slots=new Map(),issues=[];
 for(const row of rows){
  const day=String(row[0]).slice(0,10),car=carCode(row[3]),sh=shift(row[2]);
  if(day<start||day>end||!ids.includes(car))continue;
  const bad=HEADERS.flatMap((h,i)=>i>=5&&String(row[i]??'').trim()==='ผิดปกติ'?[h]:[]);
  if(day===date)for(const item of bad)issues.push({car,sh:sh||'ไม่ระบุเวร',item});
  if(!SHIFTS.includes(sh))continue;
  const key=day+'|'+car+'|'+sh;
  const prev=slots.get(key)||{count:0,bad:false,unknown:false};
  prev.count++;prev.bad ||=bad.length>0;prev.unknown ||=unconfirmed(row);slots.set(key,prev);
 }
 // Monthly target is a reporting assumption (all selected cars, three shifts per calendar day).
 // Exclude today and future days; do not treat an unfinished shift as overdue.
 const cutoff=today<=start?null:today>end?end:new Date(Date.parse(today+'T00:00:00Z')-86400000).toISOString().slice(0,10);
 const elapsed=cutoff?Math.round((Date.parse(cutoff)-Date.parse(start))/86400000)+1:0;
 const expected=elapsed*ids.length*SHIFTS.length;
 const recorded=[...slots.keys()].filter(k=>cutoff&&k.slice(0,10)<=cutoff).length;
 const cars=ids.map(car=>{const shifts=SHIFTS.map(sh=>{
  const slot=slots.get(date+'|'+car+'|'+sh);
  const status=date>today?'future':!slot?'missing':slot.bad?'bad':slot.unknown?'unknown':'recorded';
  return {sh,status,count:slot?.count||0};
 });return {car,shifts,recorded:shifts.filter(s=>s.count>0).length}});
 return {cars,issues,expected,recorded,elapsed,percent:expected?Math.round(recorded/expected*100):null,cutoff};
}
const LABELS={future:'ยังไม่ถึงวัน',missing:'ยังไม่มีบันทึก',bad:'พบผิดปกติ',unknown:'ตรวจแล้ว · ไม่ยืนยันครบ',recorded:'มีบันทึกปกติ'};
let selection='',scope='';
function emptyFleet(){
 scope='';selection='';$('fleetDate').value='';$('fleetDate').disabled=true;$('fleetToday').hidden=true;
 $('fleetRatio').textContent='—';$('fleetCount').textContent='ค้นหาข้อมูลก่อน';$('fleetProgress').value=0;
 $('fleetCards').innerHTML='';$('fleetIssues').innerHTML='';$('fleetEmpty').hidden=false;$('fleetIssuesTitle').hidden=true;
 $('fleetUpdated').textContent='ยังไม่ได้โหลดข้อมูล';$('fleetRefresh').disabled=true;
}
export function renderFleet(){
 const state=model.state;
 if(!state||!['viewer','admin'].includes(model.role)){emptyFleet();return}
 $('fleetRefresh').disabled=false;const f=state.filter,today=bangkokDate(),{start,end}=monthBounds(f),key=f.year+'-'+f.month+'-'+f.car;
 if(scope!==key){selection=today<start?start:today>end?end:today;scope=key}
 if(selection<start||selection>end)selection=start;
 const picker=$('fleetDate');picker.disabled=false;picker.min=start;picker.max=end;picker.value=selection;
 $('fleetToday').hidden=today<start||today>end;
 const summary=fleetSummary(state.rows,f,selection,today);
 $('fleetRatio').textContent=summary.percent===null?'—':summary.percent+'%';
 $('fleetCount').textContent=summary.expected?fmt(summary.recorded)+' / '+fmt(summary.expected)+' เวร · ถึง '+dateLabel(summary.cutoff):'ยังไม่มีวันสิ้นสุดในช่วงที่เลือก';
 $('fleetProgress').value=summary.percent??0;
 $('fleetEmpty').hidden=true;
 $('fleetCards').innerHTML=summary.cars.map(c=>{
  const issue=c.shifts.some(s=>s.status==='bad')||summary.issues.some(x=>x.car===c.car);
  return '<article class="fleet-car"><div class="fleet-car-head"><div><div class="fleet-car-id">RJR '+escapeHTML(c.car)+'</div><span>'+escapeHTML(CAR_NAMES[c.car])+'</span></div><span class="fleet-tag '+(issue?'bad':c.recorded===3?'recorded':'missing')+'">'+(issue?'พบผิดปกติ':c.recorded===3?'มีบันทึกครบ 3 เวร':c.recorded+' / 3 เวร')+'</span></div><div class="fleet-shifts">'+c.shifts.map(s=>'<div class="fleet-shift '+s.status+'"><strong>เวร'+s.sh+'</strong><span>'+LABELS[s.status]+'</span>'+(s.count>1?'<small>'+s.count+' บันทึก</small>':'')+'</div>').join('')+'</div></article>';
 }).join('');
 $('fleetIssuesTitle').hidden=false;$('fleetIssueCount').textContent=fmt(summary.issues.length)+' รายการ';
 $('fleetIssues').innerHTML=summary.issues.length?summary.issues.map(x=>'<li><span class="fleet-issue-car">RJR '+escapeHTML(x.car)+' · เวร'+escapeHTML(x.sh)+'</span><strong>'+escapeHTML(x.item)+'</strong><span class="fleet-tag bad">ผิดปกติ</span></li>').join(''):'<li class="fleet-no-issue">'+(selection>today?'ยังไม่ถึงวันที่เลือก':summary.cars.some(c=>c.recorded)||state.rows.some(r=>r[0].startsWith(selection))?'ไม่พบรายการที่ระบุว่าผิดปกติในข้อมูลวันที่เลือก':'ยังไม่มีบันทึกการตรวจสำหรับวันที่เลือก')+'</li>';
 $('fleetUpdated').textContent=model.fleetUpdatedAt?'อัปเดตล่าสุด '+new Intl.DateTimeFormat('th-TH',{timeZone:'Asia/Bangkok',dateStyle:'short',timeStyle:'short'}).format(model.fleetUpdatedAt):'โหลดข้อมูลแล้ว';
}
export function bindFleet(){
 $('fleetDate').addEventListener('change',()=>{if(!model.state)return;const {start,end}=monthBounds(model.state.filter);const v=$('fleetDate').value;if(v>=start&&v<=end)selection=v;renderFleet()});
 $('fleetToday').onclick=()=>{selection=bangkokDate();renderFleet()};
}
