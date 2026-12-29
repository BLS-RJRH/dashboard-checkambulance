import {loginUrl} from './auth-navigation.js';
import {HEADERS,MONTHS} from './config.js';
import {$,fmt,pad} from './utils.js';
import {model} from './session.js';
import {setBusy,roleLabel} from './permissions.js';
import {notice} from './ui.js';
import {fillFilters,defaults,filters} from './filters.js';
import {render,bindDashboard} from './dashboard-v15.js';
import {bindFleet,renderFleet} from './fleet.js';
import {buildXlsx} from './export.js';
import {readSession,me,gateway,revokeSession} from './session-v15.js?v=174-remember';
let signedIn=false;
function validate(out){if(!Array.isArray(out.rows)||out.rows.some(r=>!Array.isArray(r)||r.length!==43||typeof r[0]!=='string')||JSON.stringify(out.headers)!==JSON.stringify(HEADERS))throw Error("ข้อมูล A–AQ ไม่ตรงกัน")}
function clear(){model.state=null;model.selectedDay=null;model.page=1;if($('detailDialog').open)$('detailDialog').close();$('detailGrid').replaceChildren();$('detailSub').textContent='';render();renderFleet();$('publicBars').replaceChildren()}
function menus(){const g=model.grants||[];for(const [id,perm] of Object.entries({maintenanceLink:'repair.read',pmLink:'pm.read',notificationsLink:'notifications.read'}))$(id).hidden=!signedIn||!g.includes(perm);const superSettings=signedIn&&model.roleCode==='super_admin'&&g.includes('users.manage');$('identityLink').hidden=!signedIn||!g.includes('password.change_self');$('identityLink').textContent=superSettings?'ตั้งค่า':'บัญชีของฉัน';$('settings').textContent=signedIn?'ออกจากระบบ':'เข้าสู่ระบบ';$('mode').textContent=roleLabel();for(const id of ['privateFleet','privateCalendar','privateHistory'])$(id).hidden=!signedIn;$('publicShifts').hidden=signedIn;setBusy(model.busy)}
function guestSummary(s,f){if(!s||!['total','days','cars','issues'].every(k=>Number.isInteger(s[k])&&s[k]>=0))throw Error("ข้อมูลสรุปไม่ถูกต้อง");for(const k of ['total','days','cars','issues'])$(k).textContent=fmt(s[k]);$('period').textContent=MONTHS[f.month-1]+' '+(f.year+543);const max=Math.max(1,...Object.values(s.shifts));$('publicBars').replaceChildren();for(const sh of ['เช้า','บ่าย','ดึก']){const n=Number(s.shifts[sh]||0),line=document.createElement('div'),label=document.createElement('div'),track=document.createElement('div'),fill=document.createElement('div');label.className='bar-label';label.textContent='เวร'+sh+' · '+fmt(n)+' ครั้ง';track.className='track';fill.className='fill';fill.style.width=Math.max(0,Math.min(100,n/max*100))+'%';track.append(fill);line.append(label,track);$('publicBars').append(line)}}
async function search(background=false){
 if(model.busy)return;const f=background&&model.state?model.state.filter:filters(),id=++model.requestId;setBusy(true);if(!background){clear();notice('กำลังโหลดข้อมูลจาก Google Sheets…')}
 try{const out=await gateway(signedIn?'dashboard':'public_dashboard',f);if(id!==model.requestId)return;if(signedIn){validate(out);if(out.role_code!==model.roleCode)throw Error('สิทธิ์เปลี่ยนแปลง กรุณาโหลดหน้าใหม่');model.state={...out,filter:f};model.fleetUpdatedAt=new Date();render();renderFleet();notice('เชื่อมต่อข้อมูลสำเร็จ · '+fmt(out.rows.length)+' รายการ','success')}else{guestSummary(out.summary,f);notice('Viewer · แสดงเฉพาะข้อมูลสรุป','success')}}
 catch(e){if(id===model.requestId){clear();if(e.code==='UNAUTHORIZED'){signedIn=false;model.role='';model.roleCode='';model.grants=[];menus()}notice(e.message,'error')}}finally{if(id===model.requestId)setBusy(false)}
}
$('filters').onsubmit=e=>{e.preventDefault();void search()};
$('reset').onclick=()=>{model.requestId++;setBusy(false);defaults();clear();notice('ล้างตัวกรองและผลการค้นหาแล้ว')};
$('settings').onclick=async()=>{if(!signedIn){location.href=loginUrl('index.html');return}model.requestId++;clear();await revokeSession();location.reload()};
$('export').onclick=async()=>{if(model.busy||model.roleCode!=='super_admin'||!model.state?.can_export)return;setBusy(true);try{const f=model.state.filter,out=await gateway('export',f);validate(out);if(out.role_code!=='super_admin'||!out.can_export)throw Error('ไม่มีสิทธิ์ส่งออก');const n=f.month===12?{...f,year:f.year+1,month:1}:{...f,month:f.month+1};let next={rows:[]};if(n.year+'-'+pad(n.month)+'-01'<=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())){next=await gateway('export',n);validate(next)}const bytes=buildXlsx(out.rows,f,undefined,next.rows),url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));const a=document.createElement('a');a.href=url;a.download='Ambulance_'+f.year+'-'+pad(f.month)+'_'+f.car+'.xlsx';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);notice('สร้าง Excel สำเร็จ','success')}catch(e){notice(e.message,'error')}finally{setBusy(false)}};
$('fleetRefresh').onclick=()=>void search(true);bindDashboard();bindFleet();fillFilters();menus();clear();
(async()=>{if(readSession()){try{const result=await me();if(result.profile.must_change_password){location.href=loginUrl('index.html');return}signedIn=true;model.roleCode=result.profile.role_code;model.role=model.roleCode==='staff'?'viewer':'admin';model.grants=result.permissions;model.key='pilot'}catch(e){notice(e.message,'error');if(!readSession()){menus();void search()}return}}menus();void search()})();
setInterval(()=>{if(signedIn&&!readSession()){model.requestId++;signedIn=false;model.role='';model.roleCode='';model.grants=[];model.key='';setBusy(false);clear();menus();notice('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');return}if(signedIn&&$('fleetAuto').checked&&!document.hidden&&!$('detailDialog').open&&model.state&&!model.busy&&JSON.stringify(filters())===JSON.stringify(model.state.filter))void search(true)},60000);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});


