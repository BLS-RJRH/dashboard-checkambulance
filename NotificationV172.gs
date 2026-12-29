/**
 * Notification V1.7.1 / V1.7.2 — development foundation for V1.7.4.
 * Standalone Apps Script worker. Never install into production until reviewed.
 * No recipient, sender, token, or production data belongs in source control.
 * Script Properties: NOTIFY_SETTINGS (JSON), NOTIFY_SENDER, NOTIFY_ENABLE_SEND.
 * Input contract: trusted server-side snapshot with complete=true, date YYYY-MM-DD
 * (Bangkok), generatedAt ISO timestamp, alerts [{category,severity,car,date,title}].
 * Delivery uses only allowlisted categories, severity and fleet identifiers.
 */
const NOTIFY_CATEGORIES = ['inspection','repair','pm'];
const NOTIFY_SEVERITIES = ['urgent','warn','info'];
const NOTIFY_LABELS = {inspection:'ตรวจเช็ครถ',repair:'แจ้งซ่อม',pm:'บำรุงรักษา',urgent:'เร่งด่วน',warn:'เฝ้าระวัง',info:'ทั่วไป'};
const NOTIFY_EMAIL = /^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/;
function notifyDate(now) {
  return new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);
}
function notifySettings(raw) {
  if (!raw || !Array.isArray(raw.recipients) || raw.recipients.length > 30) throw Error('Invalid recipients');
  const seen = new Set();
  const recipients = raw.recipients.map(r => {
    const email = String(r.email || '').trim().toLowerCase();
    if (!NOTIFY_EMAIL.test(email) || seen.has(email) || email.length > 254) throw Error('Invalid or duplicate recipient');
    seen.add(email);
    if (!Array.isArray(r.categories) || !r.categories.length || r.categories.some(c=>!NOTIFY_CATEGORIES.includes(c))) throw Error('Invalid categories');
    return {email,enabled:r.enabled===true,daily:r.daily===true,urgent:r.urgent===true,categories:[...new Set(r.categories)]};
  });
  return {recipients,dailyHour:Number.isInteger(raw.dailyHour)&&raw.dailyHour>=0&&raw.dailyHour<=23?raw.dailyHour:8};
}
function notifySnapshot(input, now) {
  if (!input || input.complete!==true || !Array.isArray(input.alerts) || input.date!==notifyDate(now)) throw Error('Incomplete or stale snapshot');
  const age=now.getTime()-Date.parse(input.generatedAt);
  if (!Number.isFinite(age)||age<0||age>30*60000) throw Error('Snapshot freshness failed');
  if (input.alerts.length>2000) throw Error('Too many alerts');
  return input.alerts.map(a=>{
    if (!NOTIFY_CATEGORIES.includes(a.category)||!NOTIFY_SEVERITIES.includes(a.severity)||!['51','52','53'].includes(String(a.car))||!/^\d{4}-\d{2}-\d{2}$/.test(String(a.date))) throw Error('Unexpected alert schema');
    // ID must be stable and opaque, assigned by the trusted adapter, never include private repair text.
    if (!/^[A-Za-z0-9_.:-]{1,120}$/.test(String(a.id))) throw Error('Missing stable event ID');
    return {category:a.category,severity:a.severity,car:String(a.car),date:String(a.date),id:String(a.id)};
  });
}
function notifyEscape(x){return String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function notifyRender(kind,date,alerts) {
  const counts=Object.fromEntries(NOTIFY_SEVERITIES.map(s=>[s,alerts.filter(a=>a.severity===s).length]));
  const title=kind==='urgent'?'แจ้งเตือนเร่งด่วน':'สรุปการตรวจรถพยาบาลประจำวัน';
  const subject='[EMS] '+title+' · '+date;
  const rows=alerts.slice(0,100).map(a=>'<tr><td style="padding:8px;border-bottom:1px solid #e5e7eb">'+notifyEscape(a.car)+'</td><td>'+NOTIFY_LABELS[a.category]+'</td><td>'+NOTIFY_LABELS[a.severity]+'</td><td>'+notifyEscape(a.date)+'</td></tr>').join('');
  const summary=NOTIFY_SEVERITIES.map(s=>NOTIFY_LABELS[s]+': '+counts[s]).join(' | ');
  const note='รายการนี้สรุปจากข้อมูลที่บันทึก ไม่ใช่การรับรองความพร้อมของรถพยาบาล';
  const body=subject+'\n'+summary+'\n'+alerts.slice(0,100).map(a=>a.car+' | '+NOTIFY_LABELS[a.category]+' | '+NOTIFY_LABELS[a.severity]+' | '+a.date).join('\n')+'\n'+(alerts.length>100?'แสดง 100 จาก '+alerts.length+' รายการ\n':'')+note;
  const html='<div style="font-family:Arial,sans-serif;max-width:680px;margin:auto;color:#172b4d"><div style="background:#12345b;color:white;padding:24px"><b>EMS · RUAMJAIRAK HOSPITAL</b><h2>'+title+'</h2>'+notifyEscape(date)+'</div><div style="padding:16px;background:#f0f5fa"><b>'+summary+'</b></div><table style="width:100%;border-collapse:collapse;text-align:left"><thead><tr><th>รถ</th><th>ประเภท</th><th>ระดับ</th><th>วันที่</th></tr></thead><tbody>'+rows+'</tbody></table><p>'+(alerts.length>100?'แสดง 100 จาก '+alerts.length+' รายการ · ':'')+note+'</p></div>';
  return {subject,body,html};
}
function notifyPlan(settings,input,now,hasClaim,hash){
  const date=notifyDate(now), alerts=notifySnapshot(input,now), jobs=[];
  const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Bangkok',hour:'2-digit',hourCycle:'h23'}).format(now));
  for(const r of settings.recipients.filter(r=>r.enabled)){
    const scope=alerts.filter(a=>r.categories.includes(a.category));
    const dailyKey=hash('daily|'+date+'|'+r.email);
    if(r.daily&&hour>=settings.dailyHour&&!hasClaim(dailyKey))jobs.push({key:dailyKey,email:r.email,kind:'daily',report:notifyRender('daily',date,scope)});
    if(r.urgent){
      const seen=new Set();
      for(const a of scope.filter(a=>a.severity==='urgent')){
        const key=hash('urgent|'+r.email+'|'+a.category+'|'+a.id);
        if(seen.has(key)||hasClaim(key))continue;
        seen.add(key); jobs.push({key,email:r.email,kind:'urgent',report:notifyRender('urgent',date,[a])});
      }
    }
  }
  return jobs;
}
// Production adapter intentionally absent. Implement with the existing GAS server-side
// sources and notification-rules-v17.js; never call a public browser endpoint with a stored user session.
function fetchTrustedNotificationSnapshot_(){
  throw Error('Trusted inspection/repair/PM adapter not configured');
}
function notificationWorker(){
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(1000))return {status:'busy'};
  try{
    const p=PropertiesService.getScriptProperties();
    const settings=notifySettings(JSON.parse(p.getProperty('NOTIFY_SETTINGS')||'{"recipients":[]}'));
    const now=new Date();
    const live=p.getProperty('NOTIFY_ENABLE_SEND')==='true';
    const sender=String(p.getProperty('NOTIFY_SENDER')||'').toLowerCase();
    // Actual launch additionally requires approved deployment and trusted adapter.
    if(live)throw Error('Live delivery disabled in development build');
    const hash=x=>Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,x).map(b=>(b&255).toString(16).padStart(2,'0')).join('');
    const snapshot=fetchTrustedNotificationSnapshot_();
    const jobs=notifyPlan(settings,snapshot,now,key=>!!p.getProperty('notify_claim_'+key),hash);
    // Dry run deliberately never claims jobs or contacts MailApp.
    console.log(JSON.stringify({status:'dry_run',planned:jobs.length,date:notifyDate(now)}));
    return {status:'dry_run',planned:jobs.length,senderConfigured:NOTIFY_EMAIL.test(sender)};
  }finally{lock.releaseLock();}
}
