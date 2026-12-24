import {$} from './utils.js';
import {model} from './session.js';
import {setRole,setBusy} from './permissions.js';
import {notice} from './ui.js';
import {render} from './modules/dashboard.js';
export function openAccessDialog(){
 $('accessKey').value='';$('connectError').textContent='';
 $('disconnect').hidden=!model.key;
 // Keep the entered key in page memory only, never in localStorage or source.
 if(!$('configDialog').open)$('configDialog').showModal();
 $('accessKey').focus();
}

export function bindAuth(search){
$('settings').onclick=openAccessDialog;
$('cancelConfig').onclick=()=>$('configDialog').close();
$('configDialog').addEventListener('close',()=>{$('accessKey').value='';$('connectError').textContent=''});
$('disconnect').onclick=()=>{
 model.requestId++;model.key='';model.state=null;setRole('');model.selectedDay=null;model.page=1;setBusy(false);render();
 $('mode').textContent='ยังไม่เชื่อมต่อ';$('configDialog').close();$('detailDialog').close();
 $('detailGrid').innerHTML='';$('detailSub').textContent='';
 notice('ออกจากระบบแล้ว · กรุณากรอกรหัสเข้าถึงใหม่');
};
$('connect').onclick=()=>{
 const entered=$('accessKey').value.trim();
 if(!entered){$('connectError').textContent='กรุณากรอก Dashboard access key';return}
 model.key=entered;$('detailDialog').close();$('detailGrid').innerHTML='';$('detailSub').textContent='';model.state=null;setRole('');model.selectedDay=null;model.page=1;render();$('accessKey').value='';$('configDialog').close();search();
};
$('accessKey').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('connect').click()}});
}
