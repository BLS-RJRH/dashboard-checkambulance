import {HEADERS} from './config.js';
import {$,fmt} from './utils.js';
import {model} from './session.js';
import {api} from './api.js';
import {setBusy,setRole,roleLabel} from './permissions.js';
import {notice} from './ui.js';
import {fillFilters,defaults,filters} from './filters.js';
import {render,bindDashboard} from './dashboard-v15.js';
import {openAccessDialog,bindAuth,clearDashboardSession} from './auth-v15.js';
import {readSession,clearSession,saveFilters,loadFilters} from './session-v15.js';
import {bindExport} from './modules/export.js';
import {bindFleet,renderFleet} from './modules/fleet.js';

let pmCheckedToken='',pmAllowed=false;
function syncNotifications(){const link=$('notificationsLink');if(link)link.hidden=!(model.role==='admin'&&pmAllowed&&pmCheckedToken===model.key)}
function renderAll(){render();renderFleet();$('maintenanceLink').hidden=!['admin','viewer'].includes(model.role);$('pmLink').hidden=!(model.role==='admin'&&pmAllowed&&pmCheckedToken===model.key);syncNotifications()}
async function checkPM(){
 if(model.role!=='admin'||!model.key){pmAllowed=false;pmCheckedToken='';$('pmLink').hidden=true;syncNotifications();return}
 const token=model.key;if(pmCheckedToken===token)return;pmCheckedToken=token;pmAllowed=false;
 try{const x=await api('pm_status',{});if(model.key===token&&model.role==='admin'&&readSession()?.token===token){pmAllowed=x.role==='admin'&&x.version==='1.6';$('pmLink').hidden=!pmAllowed;syncNotifications()}}catch{if(pmCheckedToken===token){pmAllowed=false;pmCheckedToken='';$('pmLink').hidden=true;syncNotifications()}}
}
function validResult(result){
 if(!Array.isArray(result.rows)||result.rows.some(r=>!Array.isArray(r)||r.length!==43||typeof r[0]!=='string')||JSON.stringify(result.headers)!==JSON.stringify(HEADERS))throw Error('โครงสร้างข้อมูล API ไม่ตรงกับ A–AQ');
 if(!['admin','viewer'].includes(result.role)||typeof result.can_export!=='boolean'||result.can_export!==(result.role==='admin'))throw Error('API ยังไม่รองรับสิทธิ์ V1.2 กรุณา Deploy Code.gs ใหม่');
}
async function search({background=false}={}){
 if(model.key&&readSession()?.token!==model.key){clearDashboardSession();renderAll();notice('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');if(!background)openAccessDialog();return}
 if(!model.key){if(!background){notice('กรุณากรอกรหัสเข้าถึง Dashboard');openAccessDialog()}return}
 if(background&&(!model.state||model.busy))return;
 const id=++model.requestId,f=background?model.state.filter:filters();if(!background)saveFilters(f);
 setBusy(true);
 if(!background){model.state=null;model.selectedDay=null;model.page=1;renderAll();$('mode').textContent='กำลังเชื่อมต่อ';notice('กำลังค้นหาข้อมูลจาก Google Sheets…')}
 else $('fleetUpdated').textContent='กำลังอัปเดต…';
 try{
  const result=await api('dashboard',f);
  if(id!==model.requestId)return;
  validResult(result);
  model.state={...result,filter:f};model.fleetUpdatedAt=new Date();setRole(result.role);renderAll();void checkPM();
  const meta=result.meta||{};$('mode').textContent=roleLabel();
  notice('เชื่อมต่อ GAS สำเร็จ · พบ '+fmt(result.rows.length)+' รายการ'+(meta.skippedDates?' · พบแถววันที่ไม่ถูกต้องในฐานข้อมูล '+meta.skippedDates+' แถว':'')+(meta.unknownCars?' · ไม่รู้จักรหัสรถในเดือนนี้ '+meta.unknownCars+' แถว':''),'success');
 }catch(e){
  if(id===model.requestId){
   // Fail closed on all API/schema/permission failures. Never retain authorized data after a failed check.
   model.state=null;setRole('');renderAll();$('detailDialog').close();$('detailGrid').innerHTML='';$('detailSub').textContent='';
   if(e.code==='UNAUTHORIZED'||/access key|รหัสเข้าถึง/i.test(e.message)){clearSession();model.key='';openAccessDialog();}
   $('mode').textContent='เชื่อมต่อไม่สำเร็จ';notice('ค้นหาไม่สำเร็จ: '+e.message+' — ตรวจสอบการเชื่อมต่อและ Access key','error');
  }
 }finally{if(id===model.requestId)setBusy(false)}
}
$('filters').onsubmit=e=>{e.preventDefault();search()};
$('reset').onclick=()=>{model.requestId++;setBusy(false);defaults();saveFilters(filters());model.state=null;model.selectedDay=null;model.page=1;renderAll();$('mode').textContent=roleLabel();notice('ล้างตัวกรองและผลการค้นหาแล้ว · ข้อมูลในชีตไม่ถูกลบ')};
bindDashboard();bindAuth(search);bindExport();bindFleet();
// Existing auth handler clears the session first; clear new fleet DOM immediately as well.
$('disconnect').addEventListener('click',()=>{renderFleet();$('maintenanceLink').hidden=true;$('pmLink').hidden=true;pmAllowed=false;pmCheckedToken='';syncNotifications()});
$('fleetRefresh').onclick=()=>{if(!model.busy&&model.state)search({background:true})};
setInterval(()=>{
 if(!$('fleetAuto').checked||document.hidden||model.busy||!model.state||!model.key||$('configDialog').open||$('detailDialog').open)return;
 // Do not change pending user filter edits; refresh only the displayed result.
 const f=filters(),s=model.state.filter;
 if(f.month!==s.month||f.year!==s.year||f.car!==s.car)return;
 search({background:true});
},60000);
fillFilters();const saved=loadFilters();if(saved){if(Number.isInteger(saved.month)&&saved.month>=1&&saved.month<=12)$('month').value=saved.month;const y=String(Number(saved.year)+543);if(Array.from($('year').options).some(x=>x.value===y))$('year').value=y;if(['all','51','52','53'].includes(saved.car))$('car').value=saved.car}
for(const id of ['month','year','car'])$(id).addEventListener('change',()=>saveFilters(filters()));
const oldExport=$('export').onclick;$('export').onclick=e=>{if(!model.key||readSession()?.token!==model.key){clearDashboardSession();renderAll();openAccessDialog();return}oldExport?.(e)};
const session=readSession();renderAll();if(session){model.key=session.token;search()}else openAccessDialog();
setInterval(()=>{if(model.key&&readSession()?.token!==model.key){clearDashboardSession();renderAll();notice('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่');openAccessDialog()}},15000);
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});

