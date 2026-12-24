// Isolated preview -- no network writes, no real access keys, no browser storage.
const $=id=>document.getElementById(id);
const statusNames={submitted:'รอดำเนินการ',in_progress:'กำลังซ่อม',completed:'ซ่อมเสร็จ'};
const priorityNames={normal:'ปกติ',urgent:'เร่งด่วน',critical:'เร่งด่วนมาก'};
const categories=['เครื่องยนต์','ระบบไฟ','ยางและล้อ','ระบบเบรก','ระบบปรับอากาศ','อุปกรณ์การแพทย์','ตัวถัง','อื่นๆ'];
let tickets=[], selected=null, before=null, after=null;
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const date=()=>new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeZone:'Asia/Bangkok'}).format(new Date());
const id=()=> 'MR-'+crypto.randomUUID().replaceAll('-','');
function seed(){
 tickets=[{repair_id:'MR-DEMO-001',created_at:date(),car_id:'51',reporter:'ผู้แจ้งตัวอย่าง',category:'ระบบไฟ',description:'ตัวอย่าง: ไฟหรี่ด้านหน้าทำงานผิดปกติ',priority:'urgent',mileage:65000,status:'submitted',owned:false},
 {repair_id:'MR-DEMO-002',created_at:date(),car_id:'52',reporter:'ผู้แจ้งตัวอย่าง',category:'ระบบปรับอากาศ',description:'ตัวอย่าง: เครื่องปรับอากาศห้องคนขับไม่เย็น',priority:'normal',mileage:72000,status:'in_progress',owned:false},
 {repair_id:'MR-DEMO-003',created_at:date(),car_id:'53',reporter:'ผู้แจ้งตัวอย่าง',category:'ยางและล้อ',description:'ตัวอย่าง: ตรวจพบยางสึก',priority:'normal',mileage:83000,status:'completed',repair_note:'ตัวอย่าง: ดำเนินการเปลี่ยนยางแล้ว',repair_cost:0,owned:false}];
 render();
}
function render(){
 $('totalM').textContent=tickets.length;
 for(const [state,key] of [['submitted','waitingM'],['in_progress','workingM'],['completed','doneM']])$(key).textContent=tickets.filter(t=>t.status===state).length;
 const q=$('searchM').value.trim().toLowerCase(),car=$('filterCar').value,st=$('filterStatus').value;
 const rows=tickets.filter(t=>(car==='all'||t.car_id===car)&&(st==='all'||t.status===st)&&[t.repair_id,t.reporter,t.description,t.category].join(' ').toLowerCase().includes(q));
 $('listCount').textContent=rows.length+' รายการ';const list=$('ticketList');list.replaceChildren();
 if(!rows.length){const empty=node('div','empty-m');empty.append(node('strong','', 'ไม่พบรายการแจ้งซ่อม'),node('span','', 'เปลี่ยนตัวกรองหรือสร้างใบแจ้งซ่อมใหม่'));list.append(empty);}
 for(const t of rows){const card=node('article','ticket'),body=node('div'),badges=node('div','badges');badges.append(node('span','chip '+t.status,statusNames[t.status]),node('span','chip '+t.priority,priorityNames[t.priority]),node('span','chip','รถ '+t.car_id));if(t.owned)badges.append(node('span','chip','งานของคุณ'));body.append(badges,node('h3','ticket-title',t.category),node('div','ticket-meta',t.created_at+' · '+t.reporter+' · '+t.repair_id.slice(0,16)),node('p','ticket-desc',t.description));const actions=node('div','ticket-actions'),btn=node('button','btn secondary','ดูรายละเอียด');btn.onclick=()=>openDetail(t);actions.append(btn);card.append(body,actions);list.append(card);}
}
function clearPhoto(input,img){$(input).value='';$(img).hidden=true;$(img).removeAttribute('src');}
async function readPhoto(file){if(!file)return null;if(!['image/jpeg','image/png'].includes(file.type)||file.size>2097152)throw Error('กรุณาเลือกรูป JPG หรือ PNG ขนาดไม่เกิน 2 MB');return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error('ไม่สามารถอ่านรูปได้'));r.readAsDataURL(file);});}
function preview(input,img,error,target){$(input).addEventListener('change',async()=>{const file=$(input).files[0];target(null);$(img).hidden=true;$(img).removeAttribute('src');$(error).textContent='';try{const result=await readPhoto(file);if($(input).files[0]!==file)return;target(result);if(result){$(img).src=result;$(img).hidden=false;}}catch(e){$(error).textContent=e.message;$(input).value='';}});}
preview('beforePhoto','beforePreview','createError',v=>before=v);preview('afterPhoto','afterPreview','updateError',v=>after=v);
for(const c of categories){const o=node('option','',c);o.value=c;$('category').append(o);}
for(const key of ['filterCar','filterStatus','searchM'])$(key).addEventListener('input',render);
for(const btn of document.querySelectorAll('[data-close]'))btn.onclick=()=>$(btn.dataset.close).close();
$('newTicket').onclick=()=>{$('createForm').reset();before=null;clearPhoto('beforePhoto','beforePreview');$('createError').textContent='';$('createDialog').showModal();};
$('resetDemo').onclick=()=>{if(!confirm('ล้างรายการทดลองที่สร้างไว้ทั้งหมดในหน้านี้?'))return;$('filterCar').value='all';$('filterStatus').value='all';$('searchM').value='';seed();};
$('createForm').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const reporter=$('reporter').value.trim(),description=$('description').value.trim();if(!reporter||!description)throw Error('กรุณากรอกชื่อผู้แจ้งและรายละเอียด');const photo=await readPhoto($('beforePhoto').files[0]);tickets.unshift({repair_id:id(),created_at:date(),car_id:$('carId').value,reporter,category:$('category').value,description,priority:$('priority').value,mileage:$('mileage').value,inspection_id:$('inspection').value.trim(),image_before:photo,status:'submitted',owned:true});$('createDialog').close();$('filterCar').value='all';$('filterStatus').value='all';$('searchM').value='';render();openDetail(tickets[0]);}catch(err){$('createError').textContent=err.message;}finally{btn.disabled=false;}};
function info(grid,label,value){const a=node('div','info-cell');a.append(node('small','',label),node('div','',value==null||value===''?'—':String(value)));grid.append(a);}
function openDetail(t){selected=t;const content=$('detailContent');content.replaceChildren();const b=node('div','badges');b.append(node('span','chip '+t.status,statusNames[t.status]),node('span','chip '+t.priority,priorityNames[t.priority]));content.append(b);const timeline=node('div','timeline');const states=['submitted','in_progress','completed'],at=states.indexOf(t.status);states.forEach((s,i)=>timeline.append(node('div','step '+(i===at?'current':i<at?'finished':''),(i<at?'✓ ': '')+statusNames[s])));content.append(timeline);const grid=node('div','info-grid');for(const [k,v] of [['เลขใบแจ้งซ่อม',t.repair_id],['รถพยาบาล',t.car_id],['ผู้แจ้ง',t.reporter],['วันที่แจ้ง',t.created_at],['หมวดหมู่',t.category],['เลขไมล์',t.mileage],['รายละเอียด',t.description],['ผู้รับผิดชอบ',t.assigned_to],['ผลการซ่อม',t.repair_note],['ค่าใช้จ่าย (บาท)',t.repair_cost]])info(grid,k,v);content.append(grid);for(const [label,src] of [['ก่อนซ่อม',t.image_before],['หลังซ่อม',t.image_after]])if(src){const img=node('img','photo');img.src=src;img.alt=label;content.append(node('h3','',label),img);}
 const form=$('updateForm');form.reset();after=null;clearPhoto('afterPhoto','afterPreview');$('updateError').textContent='';form.hidden=!t.owned||t.status==='completed';
 if(!t.owned)content.append(node('p','','รายการตัวอย่างนี้เป็นงานของผู้แจ้งอื่น จึงดูรายละเอียดได้อย่างเดียว'));
 if(!form.hidden){const start=t.status==='submitted';$('updateHeading').textContent=start?'เริ่มดำเนินการซ่อม':'บันทึกผลและปิดงาน';$('updateSubmit').textContent=start?'เริ่มซ่อม':'บันทึกและปิดงาน';$('assignedWrap').hidden=!start;$('costWrap').hidden=start;$('afterWrap').hidden=start;$('repairNote').required=!start;}
 if(!$('detailDialogM').open)$('detailDialogM').showModal();
}
$('updateForm').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const t=selected;if(!t?.owned||t.status==='completed')throw Error('ไม่มีสิทธิ์แก้ไข');const note=$('repairNote').value.trim();if(t.status==='submitted'){t.assigned_to=$('assigned').value.trim();t.repair_note=note;t.status='in_progress';}else{if(!note)throw Error('กรุณาระบุผลการซ่อม');const photo=await readPhoto($('afterPhoto').files[0]);t.repair_note=note;t.repair_cost=$('repairCost').value;t.image_after=photo;t.status='completed';}render();openDetail(t);}catch(err){$('updateError').textContent=err.message;}finally{btn.disabled=false;}};
seed();
