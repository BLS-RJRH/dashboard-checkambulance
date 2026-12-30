import assert from 'node:assert/strict';
import {test} from 'node:test';
import {validateSettings,snapshotFromSources,renderMail,planJobs,createHandler,HEADERS} from './notification-edge.mjs';
import {createHandler as createQAHandler} from './notification-edge-qa-candidate.mjs';
const now=new Date('2026-12-29T02:00:00Z'),day='2026-12-29',user='11111111-1111-4111-8111-111111111111',session='22222222-2222-4222-8222-222222222222';
const token='fake.'+Buffer.from(JSON.stringify({sub:user,session_id:session,is_anonymous:false})).toString('base64url')+'.sig';
const key='dev-only-'+'x'.repeat(32), sender='sender@example.invalid';
const config={dailyHour:8,recipients:[{email:'alpha@example.invalid',enabled:true,daily:true,urgent:true,categories:['inspection','pm']},{email:'beta@example.invalid',enabled:true,daily:true,urgent:false,categories:['repair']}]};
function fixture(dayOverride=day){
 const day=dayOverride;
 const row=Array(43).fill('ปกติ');Object.assign(row,{0:day+'T08:00:00+07:00',1:'DO NOT EXPOSE PERSON',2:'เช้า',3:'RJR 51',4:20000,5:'ผิดปกติ'});
 return {inspection:{status:'success',rows:[row],headers:HEADERS},repair:{status:'success',rows:[{car_id:'52',repair_id:'REP-123',created_at:day,status:'submitted',priority:'critical',category:'DO NOT EXPOSE REPAIR',description:'SECRET'}]},
 pm:{status:'success',today:day,vehicles:[{car_id:'51',status:'active'}],schedules:[{car_id:'53',id:'PMS-123',item:'DO NOT EXPOSE PM',last_mileage:10000,interval_km:1000}],latest:{53:{mileage:12500}}}};
}
function mock(options={}){
 let stored={revision:0,settings:structuredClone(config)},claims=[],role=options.role||'super_admin',calls=[],f=fixture(options.day||day);
 const env=k=>({SUPABASE_URL:'https://test.supabase.co',SUPABASE_SERVICE_ROLE_KEY:'fake-service',SUPABASE_ANON_KEY:'fake-public',GAS_API_URL:'https://script.google.com/macros/s/test/exec',GAS_ADMIN_ACCESS_KEY:'fake-admin',NOTIFY_WORKER_SECRET:key,NOTIFY_ENABLE_SEND:options.live?'true':'false',NOTIFY_SEND_MODE:options.sendMode||'',NOTIFY_TEST_RECIPIENT:options.target||'',NOTIFY_SENDER:sender})[k]||'';
 const response=x=>new Response(JSON.stringify(x),{status:200});
 async function fetcher(url,init){const u=new URL(url),b=init.body?JSON.parse(init.body):null;calls.push({path:u.pathname,action:b?.action});
  if(u.hostname==='script.google.com'){if(b.action==='session_login')return response({status:'success',role:'admin',session_token:'SES-'+'a'.repeat(64)});if(b.action==='session_logout')return response({status:'success'});if(b.action==='dashboard')return response(options.badSource?{status:'success',rows:[],headers:[]}:f.inspection);if(b.action==='maintenance_list')return response(f.repair);if(b.action==='pm_list')return response(f.pm);throw Error('Unexpected GAS write')}
  if(u.pathname==='/auth/v1/user')return response({id:user});
  if(u.pathname.endsWith('ambulance_pilot_session_valid'))return response(!options.revoked);
  if(u.pathname.endsWith('profiles'))return response([{user_id:user,username:'super',role_code:role,is_active:!options.inactive,must_change_password:!!options.mustChange,password_operation:options.passwordOperation||null}]);
  if(u.pathname.endsWith('role_permissions'))return response(options.noPermission?[]:[{permission_code:'notifications.read'}]);
  if(u.pathname.endsWith('notification_v172_settings'))return response([stored]);
  if(u.pathname.endsWith('notification_v172_save')){if(b.p_revision!==stored.revision)return response(false);stored={revision:stored.revision+1,settings:b.p_settings};return response(true)}
  if(u.pathname.endsWith('notification_v172_delivery')){
   if(init.method==='POST'){if(claims.some(x=>x.dedupe_key===b.dedupe_key))return response([]);claims.push(b);return response([b])}
   if(init.method==='PATCH'){let x=claims.find(x=>u.searchParams.get('dedupe_key')==='eq.'+x.dedupe_key&&u.searchParams.get('claim_id')==='eq.'+x.claim_id&&x.status==='claimed');if(!x)return response([]);Object.assign(x,b);return response([x])}return response(claims.map(x=>({kind:x.kind,status:x.status})));
  }throw Error('Unexpected URL '+u.pathname);
 }
 const handler=(options.qa?createQAHandler:createHandler)(env,fetcher,()=>options.now||now);
 const invoke=async(action,params={},headers={Authorization:'Bearer '+token})=>{const r=await handler(new Request('https://test.supabase.co/functions/v1/ambulance-notification-v172',{method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify({action,...params})}));return {status:r.status,body:await r.json()}};
 return {invoke,calls,claims};
}
test('real V1.7 rules produce safe sanitized summary and category isolation',async()=>{
 const f=fixture(),s=await snapshotFromSources([f.inspection],f.repair,f.pm,day);
 assert(s.alerts.some(a=>a.category==='inspection'&&a.severity==='urgent'));assert(s.alerts.some(a=>a.category==='repair'));assert(s.alerts.some(a=>a.category==='pm'&&a.severity==='urgent'));
 const report=renderMail('daily',day,s.alerts);assert(!/DO NOT EXPOSE|SECRET|REP-123|PMS-123/.test(report.html+report.body));
 const jobs=await planJobs(validateSettings(config),s,now);assert(jobs.length>=4);
 assert(jobs.filter(j=>j.email==='beta@example.invalid').every(j=>j.kind==='daily'&&!j.body.includes('เกินกำหนดบำรุงรักษา')));
 const repeat=await planJobs(validateSettings(config),s,now);assert.deepEqual(jobs.map(x=>x.key),repeat.map(x=>x.key));
});
test('invalid settings and duplicate recipients rejected',()=>{
 assert.throws(()=>validateSettings({...config,recipients:[config.recipients[0],config.recipients[0]]}));assert.throws(()=>validateSettings({...config,recipients:[{...config.recipients[0],email:'a@example.invalid,b@example.invalid'}]}));
});
test('role and active session gates',async()=>{
 for(const o of [{role:'staff'},{role:'admin'},{inactive:true},{mustChange:true},{passwordOperation:'pending'},{noPermission:true}])assert.equal((await mock(o).invoke('get')).status,403);
 assert.equal((await mock({revoked:true}).invoke('get')).status,401);assert.equal((await mock().invoke('get',{},{})).status,401);
 assert.equal((await mock().invoke('get',{}, {Origin:'https://evil.invalid',Authorization:'Bearer '+token})).status,403);
 assert.equal((await mock().invoke('get')).status,200);
});
test('save settings optimistic revision and explicit conflict',async()=>{
 const m=mock();assert.equal((await m.invoke('save',{revision:0,settings:config})).status,200);assert.equal((await m.invoke('save',{revision:0,settings:config})).status,409);
});
test('dry run preview fetches only read actions, logs out, does not claim',async()=>{
 const m=mock(),r=await m.invoke('preview',{settings:config});assert.equal(r.status,200);assert.equal(r.body.mode,'dry_run');assert(r.body.planned>0);assert.equal(m.claims.length,0);assert(m.calls.some(x=>x.action==='session_logout'));assert(!/DO NOT EXPOSE/.test(r.body.report.html));
});
test('failed source blocks preview and still logs out',async()=>{
 const m=mock({badSource:true});assert.equal((await m.invoke('preview',{settings:config})).status,502);assert(m.calls.some(x=>x.action==='session_logout'));assert.equal(m.claims.length,0);
});
test('worker secret required, disabled live flag fails closed',async()=>{
 const m=mock();assert.equal((await m.invoke('worker_plan',{dryRun:false,sender,capacity:10},{})).status,401);
 const x=await m.invoke('worker_plan',{dryRun:false,sender,capacity:10},{'x-notification-worker':key});assert.equal(x.body.mode,'dry_run');assert.equal(x.body.jobs.length,0);assert.equal(m.claims.length,0);
});
test('simulated live uses exact sender, capacity, unique claims; no auto retry',async()=>{
 const m=mock({live:true,sendMode:'automatic',day:'2027-01-01',now:new Date('2027-01-01T02:00:00Z')}),h={'x-notification-worker':key};
 assert.equal((await m.invoke('worker_plan',{dryRun:false,sender:'wrong@example.invalid',capacity:10,sendMode:'automatic'},h)).status,403);
 const x=await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'automatic'},h);assert.equal(x.status,200);assert(x.body.jobs.length>0);
 const again=await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'automatic'},h);assert.equal(again.body.jobs.length,0);
 const job=x.body.jobs[0];assert.equal((await m.invoke('worker_finish',{key:job.key,claim:session,status:'sent'},h)).status,409);
 assert.equal((await m.invoke('worker_finish',{key:job.key,claim:job.claim,status:'uncertain'},h)).status,200);
 assert.equal((await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'automatic'},h)).body.jobs.length,0);
});

test('preview counts only the daily report, and selected recipient categories are isolated',async()=>{
 const m=mock(),r=await m.invoke('preview',{settings:config,previewRecipient:1});
 assert.equal(r.status,200);assert.deepEqual(r.body.previewCategories,['repair']);
 assert.equal(r.body.reportDate,'2026-12-28');assert.equal(r.body.dailyClosed,true);
 assert.equal(r.body.counts.urgent,1);assert.equal(r.body.urgentCandidates,1);
 assert(!r.body.report.html.includes('การตรวจรถเมื่อวาน'));assert.equal(m.claims.length,0);
 const all=await m.invoke('preview',{settings:config});assert.equal(all.body.counts.urgent,2);assert.equal(all.body.urgentCandidates,3);
 assert.equal((await m.invoke('preview',{settings:config,previewRecipient:50})).status,400);
});
test('preview labels day open before 07 and eligibility at 08; QA candidate remains locked',async()=>{
 for(const [time,closed,eligible] of [['2026-12-28T23:59:59Z',false,false],['2026-12-29T00:00:00Z',true,false],['2026-12-29T01:00:00Z',true,true]]){
  const m=mock({now:new Date(time),qa:true,live:true,sendMode:'test',target:'alpha@example.invalid'});
  const r=await m.invoke('preview',{settings:config});assert.equal(r.status,200);assert.equal(r.body.dailyClosed,closed);assert.equal(r.body.dailyEligible,eligible);
  const w=await m.invoke('worker_plan',{dryRun:false,sender,capacity:1,sendMode:'test'},{'x-notification-worker':key});
  assert.equal(w.body.mode,'dry_run');assert.equal(w.body.jobs.length,0);assert.equal(m.claims.length,0);
 }
});
test('explicit one-off test is locked to one daily recipient and cannot send twice',async()=>{
 const m=mock({live:true,sendMode:'test',target:'alpha@example.invalid'}),h={'x-notification-worker':key};
 assert.equal((await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'automatic'},h)).status,403);
 const dry=await m.invoke('worker_plan',{dryRun:true,sender,capacity:30,sendMode:'test'},h);assert.equal(dry.body.jobs.length,0);
 const w=await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'test'},h);
 assert.equal(w.body.sendMode,'test');assert.equal(w.body.jobs.length,1);assert.equal(w.body.jobs[0].email,'alpha@example.invalid');assert.equal(w.body.jobs[0].kind,'daily');assert(w.body.jobs[0].subject.startsWith('[TEST] '));
 assert.equal((await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'test'},h)).body.jobs.length,0);assert.equal(m.claims.length,1);
});
test('automatic mode before approved start and unconfigured mode are fail closed',async()=>{
 for(const options of [{live:true,sendMode:'automatic'},{live:true},{live:true,sendMode:'test'}]){
  const m=mock(options),w=await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:options.sendMode},{'x-notification-worker':key});
  assert.equal(w.body.mode,'dry_run');assert.equal(w.body.jobs.length,0);assert.equal(m.claims.length,0);
 }
});

test('urgent test is synthetic, single approved target, independent of time and source, deduped',async()=>{
 const m=mock({live:true,sendMode:'test_urgent',target:'alpha@example.invalid',now:new Date('2026-12-30T00:00:00+07:00'),badSource:true}),h={'x-notification-worker':key};
 const param={dryRun:false,sender,capacity:30,sendMode:'test_urgent'};
 assert.equal((await m.invoke('worker_plan',{...param,dryRun:true},h)).body.jobs.length,0);
 assert.equal((await m.invoke('worker_plan',{...param,sendMode:'automatic'},h)).status,403);
 assert.equal((await m.invoke('worker_plan',{...param,sender:'wrong@example.invalid'},h)).status,403);
 const w=await m.invoke('worker_plan',param,h);assert.equal(w.status,200);assert.equal(w.body.jobs.length,1);const j=w.body.jobs[0];
 assert.equal(j.email,'alpha@example.invalid');assert.equal(j.kind,'urgent');assert.match(j.subject,/^\[TEST\]/);assert.match(j.body,/ไม่ใช่เหตุการณ์จริง/);
 assert.equal(m.calls.some(c=>c.action==='dashboard'),false);
 assert.equal((await m.invoke('worker_plan',param,h)).body.jobs.length,0);
 assert.equal(m.claims.length,1);
 const wrong=mock({live:true,sendMode:'test_urgent',target:'beta@example.invalid'});
 assert.equal((await wrong.invoke('worker_plan',param,h)).body.jobs.length,0);
});
test('automatic starts precisely at 07:00 Bangkok on Dec 30, daily not before 08:00',async()=>{
 for(const [t,live,daily] of [['2026-12-30T06:59:59+07:00',false,false],['2026-12-30T07:00:00+07:00',true,false],['2026-12-30T08:00:00+07:00',true,true]]){
  const m=mock({live:true,sendMode:'automatic',day:'2026-12-30',now:new Date(t)});
  const w=await m.invoke('worker_plan',{dryRun:false,sender,capacity:30,sendMode:'automatic'},{'x-notification-worker':key});
  assert.equal(w.status,200);assert.equal(w.body.mode,live?'live':'dry_run');
  assert.equal(w.body.jobs.some(j=>j.kind==='daily'),daily);
  assert.equal(w.body.jobs.some(j=>j.kind==='urgent'),live);
 }
});
