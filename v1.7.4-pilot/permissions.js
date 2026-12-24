import {$} from './utils.js';
import {model} from './session.js';
export function syncExport(){
 const allowed=model.roleCode==='super_admin'&&model.grants?.includes('export.xlsx');
 $('export').hidden=!allowed;
 $('export').disabled=!allowed||model.busy||!model.state||model.state.role!=='admin'||model.state.can_export!==true;
 $('filters').classList.toggle('viewer-layout',!allowed);
 $('introText').textContent=allowed?'ติดตามประวัติการตรวจและส่งออกรายงานประจำเดือน':'ติดตามประวัติการตรวจประจำเดือน';
}
export function setRole(value){model.role=value==='admin'||value==='viewer'?value:'';syncExport()}
export function roleLabel(){return ({super_admin:'Super Admin',admin:'Admin',staff:'Staff'}[model.roleCode]||'Viewer')}
export function setBusy(v){model.busy=v;$('filters').querySelector('button[type=submit]').disabled=v;$('settings').disabled=v;syncExport()}

