/** Separate Apps Script project, owned by approved sender. Do not install trigger until authorized.
 * Script Properties: NOTIFY_EDGE_URL, NOTIFY_PUBLIC_KEY, NOTIFY_WORKER_SECRET, NOTIFY_SENDER.
 * NOTIFY_ENABLE_SEND must remain absent/false until approval. Set NOTIFY_SEND_MODE=test, test_urgent or automatic; test modes require NOTIFY_TEST_RECIPIENT.
 */
function notificationWorkerV172() {
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(1000))return;
 try {
  const p=PropertiesService.getScriptProperties(), cfg={
   url:p.getProperty('NOTIFY_EDGE_URL'),key:p.getProperty('NOTIFY_PUBLIC_KEY'),
   secret:p.getProperty('NOTIFY_WORKER_SECRET'),sender:p.getProperty('NOTIFY_SENDER')
  };
  if(!/^https:\/\/[a-z0-9]+\.supabase\.co\/functions\/v1\/ambulance-notification-v172$/.test(cfg.url||'')||!cfg.key||!cfg.secret||cfg.secret.length<32||!cfg.sender)throw Error('Notification worker not configured');
  const effective=String(Session.getEffectiveUser().getEmail()||'').toLowerCase();
  const requestedMode=p.getProperty('NOTIFY_SEND_MODE')||'';
  const live=p.getProperty('NOTIFY_ENABLE_SEND')==='true'&&['test','test_urgent','automatic'].includes(requestedMode);
  const target=String(p.getProperty('NOTIFY_TEST_RECIPIENT')||'').trim().toLowerCase();
  const testMode=['test','test_urgent'].includes(requestedMode);
  if(live&&testMode&&!target)throw Error('Test recipient is not configured');
  if(live&&requestedMode==='automatic'&&Utilities.formatDate(new Date(),'Asia/Bangkok','yyyy-MM-dd HH:mm:ss')<'2026-12-31 07:00:00')throw Error('Automatic sending not permitted before start date');
  if(live&&effective!==cfg.sender.toLowerCase())throw Error('Trigger owner does not match approved sender');
  const ask=(action,params)=>{
   const res=UrlFetchApp.fetch(cfg.url,{method:'post',contentType:'application/json',headers:{apikey:cfg.key,'x-notification-worker':cfg.secret},payload:JSON.stringify({action,...params}),muteHttpExceptions:true});
   const out=JSON.parse(res.getContentText());if(res.getResponseCode()!==200||out.status!=='success')throw Error('Notification API rejected request');return out;
  };
  const capacity=live?Math.min(testMode?1:10,Math.max(0,MailApp.getRemainingDailyQuota())):0;
  const result=ask('worker_plan',{dryRun:!live,sender:effective,capacity,sendMode:requestedMode});
  if(!live||result.mode!=='live'){console.log(JSON.stringify({mode:'dry_run',planned:result.planned||0}));return}
  // Server returns only uniquely claimed authorized jobs. Never retry a claimed job automatically.
  if(result.sendMode!==requestedMode||!Array.isArray(result.jobs)||result.jobs.length>capacity)throw Error('Invalid job response');
  if(testMode&&result.jobs.some(j=>j.kind!==(requestedMode==='test_urgent'?'urgent':'daily')||j.email!==target||typeof j.subject!=='string'||!j.subject.startsWith('[TEST] ')))throw Error('Test scope mismatch');
  let sent=0,uncertain=0,finishFailed=0;
  for(const j of result.jobs){
   let status='uncertain';
   try{
    if(!/^[a-f0-9]{64}$/.test(j.key)||typeof j.claim!=='string'||typeof j.email!=='string'||/[\r\n,;]/.test(j.email)||typeof j.subject!=='string'||typeof j.body!=='string'||typeof j.html!=='string')throw Error('Invalid job');
    MailApp.sendEmail({to:j.email,subject:j.subject,body:j.body,htmlBody:j.html,name:'EMS Notification'});
    status='sent';sent++;
   }catch(e){/* Mail API may have accepted delivery even on error: uncertain, no retry. */}
   if(status==='uncertain')uncertain++;
   try{ask('worker_finish',{key:j.key,claim:j.claim,status})}catch(e){finishFailed++;console.log('Delivery outcome not confirmed; claim retained.')}
  }
  console.log(JSON.stringify({mode:requestedMode,claimed:result.jobs.length,sent,uncertain,finishFailed}));
 }finally{lock.releaseLock()}
}
// Manual dry-run invokes the same worker with live disabled. Only create triggers after review.
// Schedule this wrapper only; never schedule the test-capable worker itself.
function notificationScheduledV172(){
 const p=PropertiesService.getScriptProperties();
 if(p.getProperty('NOTIFY_ENABLE_SEND')!=='true'||p.getProperty('NOTIFY_SEND_MODE')!=='automatic')return;
 if(Utilities.formatDate(new Date(),'Asia/Bangkok','yyyy-MM-dd HH:mm:ss')<'2026-12-31 07:00:00')return;
 notificationWorkerV172();
}
