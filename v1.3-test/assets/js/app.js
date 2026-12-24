import {HEADERS} from './config.js';
import {$,fmt} from './utils.js';
import {model} from './session.js';
import {api} from './api.js';
import {setBusy,setRole,roleLabel} from './permissions.js';
import {notice} from './ui.js';
import {fillFilters,defaults,filters} from './filters.js';
import {render,bindDashboard} from './modules/dashboard.js';
import {openAccessDialog,bindAuth} from './auth.js';
import {bindExport} from './modules/export.js';
async function search(){
 if(!model.key){notice('กรุณากรอก Access key เพื่อค้นหาข้อมูลจริง');openAccessDialog();return}
 const id=++model.requestId,f=filters();
 setBusy(true);model.state=null;model.selectedDay=null;model.page=1;render();
 $('mode').textContent='กำลังเชื่อมต่อ';notice('กำลังค้นหาข้อมูลจาก Google Sheets…');
 try{
  const result=await api('dashboard',f);
  if(id!==model.requestId)return;
  if(!Array.isArray(result.rows)||result.rows.some(r=>!Array.isArray(r)||r.length!==43||typeof r[0]!=='string')||JSON.stringify(result.headers)!==JSON.stringify(HEADERS))throw Error('โครงสร้างข้อมูล API ไม่ตรงกับ A–AQ');
  if(!['admin','viewer'].includes(result.role)||typeof result.can_export!=='boolean'||result.can_export!==(result.role==='admin'))throw Error('API ยังไม่รองรับสิทธิ์ V1.2 กรุณา Deploy Code.gs ใหม่');
  model.state={...result,filter:f};setRole(result.role);render();
  const meta=result.meta||{};
  $('mode').textContent=roleLabel();
  notice('เชื่อมต่อ GAS สำเร็จ · พบ '+fmt(result.rows.length)+' รายการ'+(meta.skippedDates?' · พบแถววันที่ไม่ถูกต้องในฐานข้อมูล '+meta.skippedDates+' แถว':'')+(meta.unknownCars?' · ไม่รู้จักรหัสรถในเดือนนี้ '+meta.unknownCars+' แถว':''),'success');
 }catch(e){
  if(id===model.requestId){
   model.state=null;setRole('');render();
   if(e.code==='UNAUTHORIZED')model.key='';
   $('mode').textContent='เชื่อมต่อไม่สำเร็จ';
   notice('ค้นหาไม่สำเร็จ: '+e.message+' — ตรวจสอบการ Deploy และ Access key','error');
  }
 }finally{if(id===model.requestId)setBusy(false)}
}
$('filters').onsubmit=e=>{e.preventDefault();search()};
$('reset').onclick=()=>{model.requestId++;setBusy(false);defaults();model.state=null;model.selectedDay=null;model.page=1;render();$('mode').textContent=roleLabel();notice('ล้างตัวกรองและผลการค้นหาแล้ว · ข้อมูลในชีตไม่ถูกลบ')};

bindDashboard();bindAuth(search);bindExport();
fillFilters();render();openAccessDialog();
