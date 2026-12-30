// Run with: node --test notification-fixes-tests.mjs   (synthetic data only)
import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateSettings,snapshotFromSources,renderMail,planJobs,createHandler,HEADERS} from './notification-edge.mjs';
import {monthlyCoverage,buildXlsx,dutyToday,dutyDate} from './export.js';
const T='2026-12-29',Y='2026-12-28',MORNING=new Date('2026-12-29T02:00:00Z'),CARS=['51','52','53'],SHIFTS=['เช้า','บ่าย','ดึก'];
const add=(d,n)=>new Date(Date.parse(d+'T00:00:00Z')+n*864e5).toISOString().slice(0,10);
const rec=(date,car,sh,bad=[])=>{const r=Array(43).fill('ปกติ');Object.assign(r,{0:date+' 08:10:00',1:'QA <Inspector>',2:sh,3:'RJR '+car,4:'1000'});for(const i of bad)r[i]='ผิดปกติ';return r};
const month=rows=>({headers:HEADERS,rows});
const pm=(today=T,x={})=>({today,vehicles:[],schedules:[],latest:{},...x});
const snap=(rows,today=T,x={})=>snapshotFromSources([month(rows)],{rows:x.repairs||[]},pm(today,x.pm),today);
const fullDay=d=>CARS.flatMap(c=>SHIFTS.map(s=>rec(d,c,s)));
const who=(o={})=>validateSettings({dailyHour:8,recipients:[{email:'qa@example.invalid',enabled:true,daily:true,urgent:true,categories:['inspection','repair','pm'],...o}]});
const urgent=jobs=>jobs.filter(j=>j.kind==='urgent'),daily=jobs=>jobs.find(j=>j.kind==='daily');

test('1: email names the abnormal equipment, in HTML and text, without private text',async()=>{
 const jobs=await planJobs(who(),await snap([...fullDay(Y),rec(Y,'51','เวรเช้า',[11,42,35])]),MORNING);assert.equal(jobs.length,2);
 for(const j of jobs)for(const t of [j.html,j.body]){for(const x of ['สัญญาณไซเรน','แบตเตอร์รี่','วิทยุสื่อสาร: รับสัญญาณ','เวรเช้า'])assert(t.includes(x));assert(!t.includes('PRIVATE'))}
 assert(!/Inspector/.test(urgent(jobs)[0].html+urgent(jobs)[0].body))
});
test('1: unrecognised shift text is never copied into the email',async()=>{
 const jobs=await planJobs(who(),await snap([...fullDay(Y),rec(Y,'51','<b>PRIVATE SHIFT</b>',[11])]),MORNING);
 assert(jobs.every(x=>!/PRIVATE/.test(x.html+x.body)));assert(daily(jobs).body.includes('ไม่ระบุเวร'));
});
test('2: fault saved before midnight still alerts after midnight, with the same key',async()=>{
 const rows=[rec(T,'51','ดึก',[11])];
 const before=urgent(await planJobs(who(),await snap(rows),new Date('2026-12-29T16:59:00Z')));
 const after=urgent(await planJobs(who(),await snap(rows,'2026-12-30'),new Date('2026-12-29T17:01:00Z')));
 assert.equal(before.length,1);assert.equal(after.length,1);assert.equal(before[0].key,after[0].key);
});
test('2: a new fault in the same shift alerts again; an identical record does not',async()=>{
 const base=[rec(T,'51','เช้า',[11])],keys=async r=>urgent(await planJobs(who(),await snap(r),MORNING)).map(j=>j.key);
 const a=await keys(base);assert.deepEqual(await keys([...base,rec(T,'51','เช้า',[11])]),a);
 const b=await keys([...base,rec(T,'51','เช้า',[42])]);assert.equal(b.length,1);assert.notEqual(b[0],a[0]);
});
test('3: bad records are skipped, reported and do not hide good ones',async()=>{
 const undated=rec(T,'51','เช้า');undated[0]='PRIVATE';const wrongCar=rec(Y,'99','เช้า',[11]);wrongCar[3]='PRIVATE CAR';
 const s=await snap([...fullDay(Y),rec(Y,'52','เช้า',[11]),wrongCar,undated,['short'],null,rec('2027-02-01','51','เช้า')],T,{
  repairs:[{car_id:'99',repair_id:'R1',created_at:T,status:'submitted'},null,{car_id:'53',repair_id:'R2',created_at:T,status:'submitted',priority:'critical'}],
  pm:{vehicles:[null,{car_id:'99'}],schedules:[{car_id:'51',id:'bad id!'}]}});
 assert.equal(s.notes.length,10);
 const jobs=await planJobs(who(),s,MORNING),d=daily(jobs);assert.equal(urgent(jobs).length,2);
 for(const x of ['ข้อมูลที่ระบบข้ามไป (10)','เลขรถไม่ถูกต้อง','รายการที่ 11 (วันที่ 28/12/2569)'])assert(d.body.includes(x));assert(!/PRIVATE/.test(d.html+d.body));
});
test('3: old bad records do not nag; notes follow recipient categories',async()=>{
 assert.equal((await snap([...fullDay(Y),rec('2026-12-20','99','เช้า')])).notes.length,0);
 const s=await snap([...fullDay(Y),rec(Y,'99','เช้า')]);assert(!daily(await planJobs(who({categories:['repair']}),s,MORNING)).body.includes('ข้ามไป'));
});
test('3: changed column layout still stops everything',async()=>{
 await assert.rejects(snapshotFromSources([{headers:[...HEADERS].reverse(),rows:[]}],{rows:[]},pm(),T));
 await assert.rejects(snapshotFromSources([month(fullDay(Y)),{headers:[],rows:[rec(T,'51','เช้า')]}],{rows:[]},pm(),T));
 await assert.rejects(snapshotFromSources([{headers:[],rows:[]}],{rows:[]},pm(),T));
});
test('1 January: reports 31 December and accepts an empty new month',async()=>{
 const J='2027-01-01';for(const h of [HEADERS,[],undefined]){
  const s=await snapshotFromSources([month(fullDay('2026-12-31').slice(1)),{headers:h,rows:[]}],{rows:[]},pm(J),J);
  const jobs=await planJobs(who(),s,new Date('2027-01-01T01:00:00Z'));assert.equal(jobs.length,1);
  assert(jobs[0].subject.includes('01/01/2570'));assert(jobs[0].body.includes('การตรวจรถเมื่อวาน (31/12/2569)'));assert(jobs[0].body.includes('- รถ 51: เวรเช้า\n'))}
});
test('4: sending is off unless the flag is exactly "true"',async()=>{
 for(const flag of ['','false','TRUE','1',undefined]){let claims=0;
  const env=k=>({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'s',SUPABASE_ANON_KEY:'a',GAS_API_URL:'https://script.google.com/macros/s/test/exec',GAS_ADMIN_ACCESS_KEY:'g',NOTIFY_WORKER_SECRET:'x'.repeat(40),NOTIFY_SENDER:'s@example.invalid',NOTIFY_ENABLE_SEND:flag})[k]||'';
  const ok=x=>new Response(JSON.stringify(x));
  const fetcher=async(url,init)=>{if(url.includes('notification_v172_delivery')){claims++;return ok([])}if(url.includes('notification_v172_settings'))return ok([{revision:0,settings:who()}]);
   const a=JSON.parse(init.body).action;return ok({status:'success',...({session_login:{role:'admin',session_token:'SES-'+'a'.repeat(64)},dashboard:month([rec(T,'51','เช้า',[11])]),maintenance_list:{rows:[]},pm_list:pm()})[a]})};
  const r=await createHandler(env,fetcher,()=>MORNING)(new Request('https://test.supabase.co/x',{method:'POST',headers:{'x-notification-worker':'x'.repeat(40)},body:JSON.stringify({action:'worker_plan',dryRun:false,sender:'s@example.invalid',capacity:10})}));
  const out=await r.json();assert.equal(out.mode,'dry_run');assert(out.planned>0);assert.equal(out.jobs.length,0);assert.equal(claims,0)}
});
test('6: daily report lists every unchecked vehicle and shift of yesterday only',async()=>{
 const rows=[...fullDay('2026-12-27'),...fullDay(T),rec(Y,'51','เช้า'),rec(Y,'51','เวรบ่าย'),rec(Y,'53','ดึก')];
 const d=daily(await planJobs(who(),await snap(rows),MORNING));
 for(const x of ['การตรวจรถเมื่อวาน (28/12/2569)','ไม่พบบันทึกตรวจ 6 จาก 9 เวร','- รถ 51: เวรดึก\n','- รถ 52: เวรเช้า, เวรบ่าย, เวรดึก\n','- รถ 53: เวรเช้า, เวรบ่าย\n'])assert(d.body.includes(x),x);
 assert.equal(d.html.split('✕ ไม่มีบันทึก').length-1,6);assert.equal(d.html.split('✓ ตรวจแล้ว').length-1,3);assert(d.subject.includes('ขาดตรวจ 6 เวร'));
});
test('6: complete day is stated; faults of other days stay out of the daily report',async()=>{
 const d=daily(await planJobs(who(),await snap([...fullDay(Y),rec('2026-12-27','51','เช้า',[11]),rec(T,'52','เช้า',[11])]),MORNING));
 assert(d.body.includes('ตรวจครบทุกคัน ทุกเวร'));assert(!d.body.includes('สัญญาณไซเรน'));assert(!d.subject.includes('ขาดตรวจ'));
});
test('6: recipients without the inspection category do not get the inspection grid',async()=>{
 assert(!daily(await planJobs(who({categories:['repair']}),await snap([]),MORNING)).html.includes('การตรวจรถเมื่อวาน'));
});
test('8: duty is the date in column A plus the shift in column C; the time is ignored',async()=>{
 const at=(ts,car,sh,bad)=>{const r=rec(Y,car,sh,bad);r[0]=ts;return r};
 const c=async rows=>daily(await planJobs(who(),await snap(rows),MORNING)).body;
 const rest={'เช้า':'เวรบ่าย, เวรดึก','บ่าย':'เวรเช้า, เวรดึก','ดึก':'เวรเช้า, เวรบ่าย'};
 for(const sh of SHIFTS)for(const pre of ['','เวร']){
  for(const ts of [Y,Y+' 00:00:00',Y+' 01:00:00',Y+' 06:45:00',Y+' 07:00:00',Y+' 19:54:40',Y+' 23:59:59','2026-12-27T18:30:00Z'])assert((await c([at(ts,'51',pre+sh)])).includes('- รถ 51: '+rest[sh]+'\n'),ts+sh);
  for(const ts of [T+' 00:00:00',T+' 01:00:00','2026-12-27 23:59:59','2026-12-28T17:00:00Z'])assert((await c([at(ts,'51',pre+sh)])).includes('- รถ 51: เวรเช้า, เวรบ่าย, เวรดึก\n'),ts+sh);
 }
 assert((await c([at(Y+' 01:00:00','51','ดึก',[11])])).includes('สัญญาณไซเรน | 28/12/2569'));
});
test('8: fault saved at 06:59 still gives an urgent mail with one stable key',async()=>{
 const r=rec(T,'51','ดึก',[11]);r[0]='2026-12-29 06:59:00';
 const a=urgent(await planJobs(who(),await snap([r]),new Date('2026-12-28T23:59:30Z'))),b=urgent(await planJobs(who(),await snap([r]),new Date('2026-12-29T00:05:00Z')));
 assert.equal(a.length,1);assert.equal(b.length,1);assert.equal(a[0].key,b[0].key);
});
test('8: daily report never goes out before 07:00',async()=>{
 const s=await snap([]);for(const [iso,n] of [['2026-12-28T23:59:00Z',0],['2026-12-29T00:00:00Z',1]])assert.equal((await planJobs({...who(),dailyHour:0},s,new Date(iso))).filter(j=>j.kind==='daily').length,n);
});
test('8: rows dropped by the sheet gateway are reported as counts',async()=>{
 const s=await snapshotFromSources([{...month(fullDay(Y)),meta:{unknownCars:2,skippedDates:3}}],{rows:[]},pm(),T),b=daily(await planJobs(who(),s,MORNING)).body;
 assert(b.includes('เลขรถไม่ถูกต้อง 2 แถว'));assert(b.includes('อ่านวันที่ไม่ได้ 3 แถว'));
});
test('8: Excel uses column A date and C shift at the December/January boundary',()=>{
 const r=rec('2027-01-01','51','ดึก'),p=rec('2026-12-31','51','ดึก'),q=rec('2026-12-01','51','ดึก');
 r[0]='2027-01-01 02:00:00';p[0]='2026-12-31 23:30:00';q[0]='2026-12-01 02:00:00';
 const c=monthlyCoverage([q,p,r],{year:2026,month:12,car:'51'},'2027-01-01');
 assert.equal(c.days.length,31);assert.equal(c.days[30].slots[2].state,'done');assert.equal(c.days[0].slots[2].state,'done');assert.equal(c.totals[0].done,2);
 const jan=monthlyCoverage([q,p,r],{year:2027,month:1,car:'51'},'2027-01-02');assert.equal(jan.days[0].slots[2].state,'done');assert.equal(jan.totals[0].done,1);
});
test('Excel normalizes timezone offsets like Edge and never shifts a date-only value',()=>{
 for(const [v,d] of [['2026-12-31','2026-12-31'],['2026-12-31T17:00:00Z','2027-01-01'],['2026-12-31T16:59:59Z','2026-12-31'],['2027-01-01T00:30:00+09:00','2026-12-31'],['2027-01-01T02:00:00+0700','2027-01-01'],['2027-01-01T02:00:00Z','2027-01-01']])assert.equal(dutyDate(v),d,v);
 assert.equal(dutyDate('2026-02-30'),'');assert.equal(dutyDate('bad date'),'');assert.equal(dutyDate('2026-12-31 invalid'),'');
 const bad=rec('2026-12-31','51','ดึก');bad[0]='2026-02-30';assert.throws(()=>buildXlsx([bad],{year:2026,month:12,car:'51'},'2027-01-01'),/วันที่ตรวจรถไม่ถูกต้อง/);
});
test('Excel excludes Bangkok today and future dates even before 07:00',()=>{
 assert.equal(dutyToday(new Date('2026-12-31T16:59:59Z')),'2026-12-31');
 assert.equal(dutyToday(new Date('2026-12-31T17:00:00Z')),'2027-01-01');
 const f={year:2027,month:1,car:'all'},rows=fullDay('2027-01-01');
 const c=monthlyCoverage(rows,f,dutyToday(new Date('2026-12-31T19:00:00Z')));assert.equal(c.days.length,0);assert.equal(c.totals[0].expected,0);
 assert.equal(monthlyCoverage(rows,f,'2027-01-02').totals[0].done,3);
});
test('Excel summary and raw vehicle XML use the same selected month and vehicle rows',()=>{
 const p=rec('2026-12-31','51','ดึก',[40]),q=rec('2027-01-01','51','ดึก'),other=rec('2026-12-31','52','ดึก'),z=rec('2027-01-01','51','บ่าย');p[0]='2026-12-31 23:30:00';q[0]='2027-01-01 02:00:00';z[0]='2027-01-01T00:30:00+09:00';
 p[1]='IN_DEC';q[1]='IN_JAN';other[1]='OTHER_CAR';z[1]='OFFSET_DEC';
 const rows=[p,q,other,z],f={year:2026,month:12,car:'51'},c=monthlyCoverage(rows,f,'2027-01-01');
 assert.equal(c.totals[0].done,2);assert.equal(c.days[30].slots[2].state,'abnormal');assert.equal(c.days[30].slots[1].state,'done');
 const bytes=buildXlsx(rows,f,'2027-01-01'),decoded=new TextDecoder().decode(bytes);
 assert(decoded.includes('IN_DEC'));assert(decoded.includes('OFFSET_DEC'));assert(!decoded.includes('IN_JAN'));assert(!decoded.includes('OTHER_CAR'));assert(!decoded.includes('07:00 น.'));
});
test('7: monthly report counts completed days only and separates missing from abnormal',()=>{
 const rows=[...fullDay('2026-12-01'),rec('2026-12-02','51','เช้า',[11]),rec('2026-12-02','51','เช้า'),...fullDay('2026-12-04')];
 const c=monthlyCoverage(rows,{year:2026,month:12,car:'all'},'2026-12-04');assert.equal(c.days.length,3);
 assert.deepEqual(c.totals.map(t=>[t.expected,t.done,t.missing]),[[9,4,5],[9,3,6],[9,3,6]]);assert.equal(c.days[1].slots[0].state,'abnormal');
 assert.equal(monthlyCoverage([],{year:2026,month:2,car:'52'},'2026-12-04').totals[0].expected,84);assert.equal(monthlyCoverage([],{year:2027,month:1,car:'all'},'2026-12-29').days.length,0);
});
test('9: daily report names the inspector of each checked shift, escaped and without duplicates',async()=>{
 const r=(car,sh,name,bad)=>{const x=rec(Y,car,sh,bad);x[1]=name;return x};
 const d=daily(await planJobs(who(),await snap([r('51','เช้า',' QA  <One>\n'),r('51','เช้า','QA Two'),r('51','เช้า','QA Two'),r('52','บ่าย',''),r('53','ดึก','QA Three',[11]),rec(T,'52','เช้า')]),MORNING));
 for(const x of ['โดย QA &lt;One&gt;, QA Two</div>','โดย ไม่ระบุชื่อ</div>','! พบผิดปกติ<div'])assert(d.html.includes(x),x);
 for(const x of ['- รถ 51 เวรเช้า โดย QA <One>, QA Two\n','- รถ 52 เวรบ่าย โดย ไม่ระบุชื่อ\n','- รถ 53 เวรดึก โดย QA Three\n'])assert(d.body.includes(x),x);
 assert(!d.html.includes('<One>'));assert.equal(d.html.split('>โดย ').length-1,3);
 const none=daily(await planJobs(who(),await snap([]),MORNING));assert(!none.body.includes('ผู้ตรวจ'));
});
