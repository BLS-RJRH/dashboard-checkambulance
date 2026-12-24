import {$} from './utils.js';
import {model} from './session.js';
import {setRole,setBusy} from './permissions.js';
import {notice} from './ui.js';
import {render} from './dashboard-v15.js';
import {loginSession,clearSession,revokeSession} from './session-v15.js';
let loggingIn=false;
export function openAccessDialog(){
 $('accessKey').value='';$('connectError').textContent='';$('disconnect').hidden=!model.key;
 if(!$('configDialog').open)$('configDialog').showModal();$('accessKey').focus();
}
export function clearDashboardSession(){const token=model.key;model.requestId++;model.key='';model.state=null;setRole('');model.selectedDay=null;model.page=1;setBusy(false);clearSession();render();$('maintenanceLink').hidden=true;$('detailDialog').close();$('detailGrid').replaceChildren();$('detailSub').textContent='';$('mode').textContent='ยังไม่เชื่อมต่อ';return token}
export function bindAuth(search){
 $('settings').onclick=openAccessDialog;$('cancelConfig').onclick=()=>{if(!loggingIn)$('configDialog').close()};
 $('configDialog').addEventListener('close',()=>{$('accessKey').value='';$('connectError').textContent=''});
 $('disconnect').onclick=()=>{if(loggingIn)return;const token=clearDashboardSession();$('configDialog').close();notice('ออกจากระบบแล้ว');void revokeSession(token).then(ok=>{if(!ok&&!model.key)notice('ออกจากระบบบนเบราว์เซอร์แล้ว · ไม่สามารถยืนยันการยกเลิก Session ฝั่งเซิร์ฟเวอร์ได้','error')})};
 $('connect').onclick=async()=>{
  if(loggingIn)return;const entered=$('accessKey').value.trim();if(!entered){$('connectError').textContent='กรุณากรอก Dashboard access key';return}
  loggingIn=true;$('accessKey').value='';$('connect').disabled=true;$('disconnect').disabled=true;$('connectError').textContent='กำลังยืนยันสิทธิ์…';
  try{const s=await loginSession(entered);model.requestId++;model.key=s.token;model.state=null;setRole('');model.selectedDay=null;model.page=1;$('detailDialog').close();$('detailGrid').replaceChildren();$('detailSub').textContent='';render();$('configDialog').close();await search()}
  catch(e){$('connectError').textContent=e.message}finally{loggingIn=false;$('connect').disabled=false;$('disconnect').disabled=false;}
 };
 $('accessKey').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('connect').click()}});
 $('configDialog').addEventListener('cancel',e=>{if(loggingIn)e.preventDefault()});
}
