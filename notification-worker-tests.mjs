import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const worker=readFileSync(new URL('./NotificationWorkerV172.gs',import.meta.url),'utf8');
const draft=readFileSync(new URL('./NotificationDuplicateDraftV172.gs',import.meta.url),'utf8');
const owner='owner@example.invalid',sender='sender@example.invalid';
function run(opts={}){
 const calls=[],mails=[],props={NOTIFY_EDGE_URL:'https://qa.supabase.co/functions/v1/ambulance-notification-v172',NOTIFY_PUBLIC_KEY:'mock',NOTIFY_WORKER_SECRET:'x'.repeat(40),NOTIFY_SENDER:sender,NOTIFY_ENABLE_SEND:'true',NOTIFY_SEND_MODE:'test',NOTIFY_TEST_RECIPIENT:owner,...opts.props};
 const job={key:'a'.repeat(64),claim:'mock-claim',email:owner,kind:'daily',subject:'[TEST] Example',body:'mock',html:'<p>mock</p>',...opts.job};
 const ctx={LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})},PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]})},Session:{getEffectiveUser:()=>({getEmail:()=>opts.sender||sender})},
 Utilities:{formatDate:()=>opts.date||'2026-12-30'},MailApp:{getRemainingDailyQuota:()=>opts.quota??10,sendEmail:x=>{mails.push(x);if(opts.mailFails)throw Error('mock failure')}},
 UrlFetchApp:{fetch:(url,o)=>{const data=JSON.parse(o.payload);calls.push(data);let body=data.action==='worker_plan'?{status:'success',mode:data.dryRun?'dry_run':'live',sendMode:data.sendMode,jobs:data.capacity?[job]:[]}:opts.finishFails?{status:'error'}:{status:'success'};return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)}}},console:{log:()=>{}}};
 let error;try{vm.runInNewContext(worker+'\n'+(opts.scheduled?'notificationScheduledV172()':'notificationWorkerV172()'),ctx)}catch(e){error=e.message}
 return {calls,mails,error}
}
test('worker dry run never sends, even with synthetic enabled settings',()=>{const x=run({props:{NOTIFY_ENABLE_SEND:'false'}});assert.equal(x.mails.length,0);assert.equal(x.calls[0].dryRun,true)});
test('one-off mode uses capacity one and finishes after one fake delivery',()=>{const x=run();assert.equal(x.error,undefined);assert.equal(x.calls[0].capacity,1);assert.equal(x.mails.length,1);assert.equal(x.calls[1].status,'sent')});
test('worker rejects unexpected test recipient or sender, and zero quota does not send',()=>{for(const x of [run({job:{email:'other@example.invalid'}}),run({sender:'other@example.invalid'}),run({quota:0})])assert.equal(x.mails.length,0)});
test('worker blocks automatic mode before approved start',()=>{const x=run({props:{NOTIFY_SEND_MODE:'automatic'}});assert.match(x.error,/before start date/);assert.equal(x.mails.length,0);assert.equal(x.calls.length,0)});
test('uncertain delivery is reported once; failed finish is not retried',()=>{const a=run({mailFails:true});assert.equal(a.calls[1].status,'uncertain');assert.equal(a.mails.length,1);const b=run({finishFails:true});assert.equal(b.mails.length,1);assert.equal(b.calls.length,2)});
test('duplicate-date draft agrees with 07:00 Bangkok, including month/year boundary',()=>{
 const context={Date};vm.runInNewContext(draft,context);
 const f=context.dutyDayForDuplicateV172;
 for(const [ts,day] of [['2026-12-29T06:59:59+07:00','2026-12-28'],['2026-12-29T07:00:00+07:00','2026-12-29'],['2027-01-01T01:00:00+07:00','2026-12-31'],['2027-01-01T07:00:00+07:00','2027-01-01']])assert.equal(f(new Date(ts)),day);
 assert.throws(()=>f('2026-12-29'));assert.throws(()=>f(new Date(NaN)));
});

test('urgent test worker only sends one synthetic urgent to approved test recipient',()=>{
 const props={NOTIFY_SEND_MODE:'test_urgent'},job={kind:'urgent'};
 const x=run({props,job});assert.equal(x.error,undefined);assert.equal(x.mails.length,1);assert.equal(x.calls[0].capacity,1);
 for(const y of [run({props,job:{kind:'daily'}}),run({props,job:{kind:'urgent',email:'other@example.invalid'}}),run({props,job:{kind:'urgent',subject:'Missing test marker'}})]) assert.equal(y.mails.length,0);
});
test('scheduled worker never runs in a test mode or before Dec 31 07:00',()=>{
 for(const [mode,date] of [['test_urgent','2026-12-31 08:00:00'],['automatic','2026-12-31 06:59:59']]){
  const r=run({scheduled:true,props:{NOTIFY_SEND_MODE:mode},date});assert.equal(r.calls.length,0);assert.equal(r.mails.length,0);
 }
 const r=run({scheduled:true,props:{NOTIFY_SEND_MODE:'automatic'},date:'2026-12-31 07:00:00'});assert.equal(r.error,undefined);assert.equal(r.mails.length,1);
});
