import {googleAppsScriptUrl,HEADERS} from './config.js';
import {readSession,clearSession,revokeSession} from './session-v15.js';
import {bangkokDate,monthsForWindow,inspectionAlerts,repairAlerts,pmAlerts,sortAlerts,validDate} from './notification-rules-v17.js';
const $=id=>document.getElementById(id),n=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const severity={urgent:'เร่งด่วน',warn:'เฝ้าระวัง',info:'ทั่วไป'},pill={urgent:'danger',warn:'warn',info:'info'},links={inspection:'./',repair:'./maintenance.html',pm:'./pm.html'};
const sources=[['inspection','ตรวจเช็ค / ความพร้อม'],['repair','แจ้งซ่อม'],['pm','บำรุงรักษา']];
let token='',revision=0,busy=false,items=[],status={};
function gate(msg){revision++;token='';busy=false;items=[];status={};for(const id of ['sources','stats','list'])$(id).replaceChildren();$('content').hidden=true;document.querySelectorAll('[data-admin]').forEach(el=>el.hidden=true);$('role').textContent='ยังไม่เชื่อมต่อ';$('notice').textContent=msg;$('notice').classList.add('error')}
function sessionError(){return Object.assign(Error('Session หมดอายุ กรุณากลับ Dashboard'),{code:'UNAUTHORIZED'})}
async function request(action,params={},key=token){if(!key||readSession()?.token!==key)throw sessionError();const c=new AbortController(),timer=setTimeout(()=>c.abort(),100000);
 try{const res=await fetch(googleAppsScriptUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...params,action,access_key:key}),cache:'no-store',redirect:'follow',signal:c.signal});if(!res.ok)throw Error('HTTP '+res.status);const out=await res.json();if(out?.status!=='success')throw Object.assign(Error(out?.message||'API error'),{code:out?.code});if(readSession()?.token!==key)throw sessionError();if(out.role!=='admin')throw Object.assign(Error('เฉพาะ Admin เท่านั้น'),{code:'FORBIDDEN'});return out}finally{clearTimeout(timer)}}
function render(){const scope=sortAlerts(items.filter(x=>($('car').value==='all'||x.car===$('car').value)&&($('category').value==='all'||x.category===$('category').value)));
 const complete=sources.every(([k])=>status[k]?.ok);const failures=sources.filter(([k])=>!status[k]?.ok).length;
 $('sources').replaceChildren();for(const [key,label] of sources){const card=n('div','source-card');card.append(n('strong','',label),n('span','pill '+(status[key]?.ok?'ok':'danger'),status[key]?.ok?'เชื่อมต่อสำเร็จ':'ข้อมูลไม่พร้อม'),n('small','',status[key]?.message||'ยังไม่ได้โหลด'));$('sources').append(card)}
 $('stats').replaceChildren();for(const key of ['urgent','warn','info']){const card=n('div','notice-stat '+key);card.append(n('span','',severity[key]),n('b','',String(scope.filter(x=>x.severity===key).length)),n('small','',complete?'รายการที่พบ':'จากแหล่งที่โหลดได้'));$('stats').append(card)}
 const shown=scope.filter(x=>$('severity').value==='all'||x.severity===$('severity').value);$('count').textContent=shown.length+' รายการ'+(complete?'':' · ข้อมูลไม่ครบ '+failures+' แหล่ง');
 $('list').replaceChildren();if(!shown.length){$('list').append(n('div','empty',complete?'ไม่พบการแจ้งเตือนตามตัวกรอง':'ยังสรุปไม่ได้ครบถ้วน กรุณารีเฟรชแหล่งที่เชื่อมต่อไม่สำเร็จ'));return}
 for(const x of shown){const el=n('article','alert-row '+x.severity),body=n('div'),meta=n('div','alert-meta'),link=n('a','alert-link','เปิด '+x.source);link.href=links[x.category];meta.append(n('span','pill '+pill[x.severity],severity[x.severity]),n('span','','รถพยาบาล '+x.car));if(x.date)meta.append(n('span','',x.date));body.append(meta,n('h3','',x.title),n('p','',x.detail));el.append(body,link);$('list').append(el)}
}
async function load(){if(busy)return;busy=true;const id=++revision,key=token;items=[];status={};$('content').hidden=true;$('notice').classList.remove('error');$('notice').textContent='กำลังตรวจสอบสิทธิ์และโหลดข้อมูลล่าสุด…';$('refresh').disabled=true;
 try{const auth=await request('pm_status',{},key);if(auth.version!=='1.6')throw Object.assign(Error('API PM ยังไม่พร้อม'),{code:'FORBIDDEN'});
 const today=bangkokDate(),jobs=[
 ['inspection',async()=>{const data=await Promise.all(monthsForWindow(today).map(f=>request('dashboard',f,key)));for(const v of data)if(!Array.isArray(v.rows)||JSON.stringify(v.headers)!==JSON.stringify(HEADERS))throw Error('รูปแบบข้อมูลตรวจรถไม่ตรง');return inspectionAlerts(data.flatMap(v=>v.rows),today)}],
 ['repair',async()=>{const v=await request('maintenance_list',{car:'all'},key);if(!Array.isArray(v.rows))throw Error('รูปแบบข้อมูลแจ้งซ่อมไม่ตรง');return repairAlerts(v.rows,today)}],
 ['pm',async()=>{const v=await request('pm_list',{},key);if(!Array.isArray(v.vehicles)||!Array.isArray(v.schedules)||!v.latest||!validDate(v.today))throw Error('รูปแบบข้อมูล PM ไม่ตรง');return pmAlerts(v,v.today)}]
 ];
 const results=await Promise.allSettled(jobs.map(([,job])=>job()));if(id!==revision)return;
 if(readSession()?.token!==key)throw sessionError();
 for(const r of results)if(r.status==='rejected'&&['UNAUTHORIZED','FORBIDDEN'].includes(r.reason?.code))throw r.reason;
 results.forEach((r,i)=>{const name=jobs[i][0];status[name]=r.status==='fulfilled'?{ok:true,message:r.value.length+' รายการแจ้งเตือน'}:{ok:false,message:'โหลดไม่สำเร็จ · ลองรีเฟรช'};if(r.status==='fulfilled')items.push(...r.value)});
 $('role').textContent='Admin · V1.7.0';document.querySelectorAll('[data-admin]').forEach(el=>el.hidden=false);$('content').hidden=false;const complete=results.every(r=>r.status==='fulfilled');$('notice').textContent=(complete?'อัปเดตข้อมูลสำเร็จ':'โหลดได้บางส่วน · ห้ามตีความว่าไม่มีปัญหา')+' · '+new Date().toLocaleString('th-TH',{timeZone:'Asia/Bangkok'});$('notice').classList.toggle('error',!complete);render()
 }catch(e){if(id!==revision)return;if(e.code==='UNAUTHORIZED')clearSession();gate(e.code==='FORBIDDEN'?'หน้านี้เปิดให้ Admin เท่านั้น':e.code==='UNAUTHORIZED'?'Session หมดอายุ กรุณากลับ Dashboard':'เชื่อมต่อไม่ได้ กรุณากลับ Dashboard แล้วลองใหม่')}
 finally{if(id===revision){busy=false;$('refresh').disabled=false}}
}
for(const id of ['car','severity','category'])$(id).addEventListener('change',render);
$('refresh').onclick=load;$('logout').onclick=()=>{const k=token;clearSession();gate('ออกจากระบบแล้ว');void revokeSession(k)};
const s=readSession();if(s){token=s.token;void load()}else gate('กรุณาเข้าสู่ระบบผ่าน Dashboard ก่อน');
setInterval(()=>{if(token&&readSession()?.token!==token)gate('Session หมดอายุ กรุณากลับ Dashboard')},5000);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
