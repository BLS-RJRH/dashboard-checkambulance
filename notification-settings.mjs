import {freshSession,me,isCurrentSession,clearSession} from './session-v15.js?v=174-remember';
const URL='https://fmpogxynweztnakqblkw.supabase.co/functions/v1/ambulance-notification-v172';
const KEY='sb_publishable_ekJeMRFozuQes2CIsXBRxA_M_kNsehB'; // existing public client key
const $=id=>document.getElementById(id), node=(tag,txt)=>{const e=document.createElement(tag);if(txt!=null)e.textContent=txt;return e};
const cats={inspection:'ตรวจรถ',repair:'แจ้งซ่อม',pm:'PM'},sev={urgent:'เร่งด่วน',warn:'เฝ้าระวัง',info:'ทั่วไป'};
let revision, busy=false, session, authorized=false;
function message(text,error=false){$('notice').textContent=text;$('notice').classList.toggle('error',error)}
function gate(text){authorized=false;session=null;$('private').hidden=true;$('recipients').replaceChildren();$('history').replaceChildren();$('previewData').hidden=true;$('mail').srcdoc='';$('mode').textContent='ไม่สามารถเข้าถึง';message(text,true)}
async function api(action,params={}){
 const s=await freshSession();if(!session||!isCurrentSession(session))throw Object.assign(Error('Session หมดอายุ'),{code:'UNAUTHORIZED'});
 const r=await fetch(URL,{method:'POST',headers:{apikey:KEY,'Content-Type':'application/json',Authorization:'Bearer '+s.access_token},body:JSON.stringify({action,...params}),cache:'no-store'});
 const out=await r.json().catch(()=>({}));if(!isCurrentSession(s))throw Object.assign(Error('Session หมดอายุ'),{code:'UNAUTHORIZED'});
 if(!r.ok||out.status!=='success')throw Object.assign(Error(out.code==='VERSION_CONFLICT'?'มีการแก้ไขจากอีกหน้าต่าง กรุณาโหลดใหม่':out.code==='SOURCE_INVALID'?'ข้อมูลจากระบบต้นทางไม่ครบหรือรูปแบบไม่ตรง':out.code==='GAS_ERROR'?'GAS ไม่พร้อม กรุณาลองใหม่':'เชื่อมต่อไม่สำเร็จ ('+(out.code||r.status)+')'),{code:out.code||'REQUEST_FAILED',http:r.status});
 return out;
}
function addRow(r={email:'',enabled:true,daily:true,urgent:false,categories:Object.keys(cats)}){
 if($('recipients').children.length>=30){message('สูงสุด 30 ผู้รับ',true);return}
 const row=node('div');row.className='recipient';const email=node('input');email.type='email';email.placeholder='อีเมลผู้รับ';email.required=true;email.value=r.email;email.setAttribute('aria-label','อีเมลผู้รับ');row.append(email);
 for(const [k,t] of Object.entries({enabled:'เปิดใช้',daily:'รายวัน',urgent:'เร่งด่วน'})){const l=node('label',t),c=node('input');c.type='checkbox';c.dataset.key=k;c.checked=r[k];l.prepend(c);row.append(l)}
 const group=node('div');group.className='cats';for(const [k,t] of Object.entries(cats)){const l=node('label',t),c=node('input');c.type='checkbox';c.dataset.category=k;c.checked=r.categories.includes(k);l.prepend(c);group.append(l)}row.append(group);
 const remove=node('button','ลบ');remove.type='button';remove.onclick=()=>row.remove();row.append(remove);$('recipients').append(row);
}
function collect(){return {dailyHour:Number($('hour').value),recipients:Array.from($('recipients').children,r=>{const email=r.querySelector('input[type=email]');if(!/^[^\s@,;<>]+@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email.value.trim()))throw Error('กรุณาระบุอีเมลที่ถูกต้อง');const o={email:email.value};for(const el of r.querySelectorAll('[data-key]'))o[el.dataset.key]=el.checked;o.categories=Array.from(r.querySelectorAll('[data-category]:checked'),c=>c.dataset.category);if(!o.categories.length)throw Error('เลือกประเภทการแจ้งเตือนอย่างน้อยหนึ่งรายการ');return o})}}
function displayHistory(rows){$('history').replaceChildren();if(!rows.length){const tr=node('tr'),td=node('td','ยังไม่มีรายการส่ง');td.colSpan=3;tr.append(td);$('history').append(tr)}for(const r of rows){const tr=node('tr');for(const x of [new Date(r.created_at).toLocaleString('th-TH',{timeZone:'Asia/Bangkok'}),r.kind==='daily'?'รายวัน':'เร่งด่วน',({claimed:'รอยืนยันผล',sent:'ส่งสำเร็จ',failed:'ล้มเหลว',uncertain:'ไม่แน่ชัด'})[r.status]||r.status])tr.append(node('td',x));$('history').append(tr)}}
function display(out){revision=out.revision;$('hour').value=out.settings.dailyHour;$('recipients').replaceChildren();out.settings.recipients.forEach(addRow);if(out.history)displayHistory(out.history);if(typeof out.live==='boolean')$('mode').textContent=out.live?'เปิดส่งจริง (เซิร์ฟเวอร์)':'โหมดทดสอบ · ไม่ส่งจริง';}
async function run(fn){if(busy||!authorized)return;busy=true;document.querySelectorAll('#private button,#private input,#private select').forEach(e=>e.disabled=true);try{await fn()}catch(e){if(e.http===401||e.code==='UNAUTHORIZED'){clearSession();gate('กรุณาเข้าสู่ระบบใหม่')}else if(e.http===403)gate('ไม่มีสิทธิ์เข้าถึง');else message(e.message,true)}finally{busy=false;document.querySelectorAll('#private button,#private input,#private select').forEach(e=>e.disabled=false)}}
for(let i=0;i<24;i++){const o=node('option',String(i).padStart(2,'0')+':00');o.value=i;$('hour').append(o)}
$('add').onclick=()=>addRow();$('reload').onclick=()=>run(async()=>{display(await api('get'));message('โหลดการตั้งค่าแล้ว')});
$('save').onclick=()=>run(async()=>{display(await api('save',{settings:collect(),revision}));message('บันทึกแล้ว · ยังไม่ได้ส่งอีเมล')});
$('preview').onclick=()=>run(async()=>{$('previewData').hidden=true;$('mail').srcdoc='';const out=await api('preview',{settings:collect()});$('counts').replaceChildren();for(const k of Object.keys(sev)){const a=node('article');a.append(node('span',sev[k]),node('strong',out.counts[k]));$('counts').append(a)}$('plan').textContent='ข้อมูล ณ '+out.date+' · งานที่เข้าเงื่อนไข '+out.planned+' รายการ ก่อนตรวจประวัติซ้ำ · ตัวอย่างรวมทุกหมวด';$('subject').textContent=out.report.subject;$('mail').srcdoc=out.report.html;$('previewData').hidden=false;displayHistory(out.history);message('ทดสอบสำเร็จ · ไม่ได้ส่งอีเมล')});
(async()=>{try{session=await freshSession();const user=await me();if(user.profile.role_code!=='super_admin'||user.profile.is_active!==true||user.profile.must_change_password||!user.permissions.includes('notifications.read'))throw Error('เฉพาะ Super Admin');const out=await api('get');display(out);authorized=true;$('private').hidden=false;message('เชื่อมต่อการตั้งค่าแล้ว')}catch(e){gate(e.message||'กรุณาเข้าสู่ระบบจาก Dashboard')}})();
setInterval(()=>{if(authorized&&!isCurrentSession(session))gate('Session หมดอายุ กรุณาเข้าสู่ระบบใหม่')},5000);window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
