// Isolated preview -- no network writes, no real access keys, no browser storage.
const $=id=>document.getElementById(id);
const statusNames={submitted:'รอดำเนินการ',in_progress:'กำลังซ่อม',completed:'ซ่อมเสร็จ'};
const priorityNames={normal:'ปกติ',urgent:'เร่งด่วน',critical:'เร่งด่วนมาก'};
const categories=['เครื่องยนต์','ระบบไฟ','ยางและล้อ','ระบบเบรก','ระบบปรับอากาศ','อุปกรณ์การแพทย์','ตัวถัง','อื่นๆ'];
let tickets=[], selected=null, before=[], after=[];
const node=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e};
const date=()=>new Intl.DateTimeFormat('th-TH',{dateStyle:'medium',timeZone:'Asia/Bangkok'}).format(new Date());
const id=()=> 'MR-'+crypto.randomUUID().replaceAll('-','');
function seed(){
 tickets.forEach(t=>['image_before','image_after'].forEach(stage=>filesOf(t,stage).forEach(a=>URL.revokeObjectURL(a.url))));clearAttachments('before');clearAttachments('after');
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
const MAX_ATTACHMENTS=10, MAX_BYTES=10*1024*1024;
const MIME_TYPES=['image/jpeg','image/png','application/pdf'];
function filesOf(ticket,stage){return ticket?.[stage]||[];}
function remaining(ticket){return MAX_ATTACHMENTS-filesOf(ticket,'image_before').length-filesOf(ticket,'image_after').length;}
function verifyFiles(files,max){
 if(files.length>max)throw Error('เหลือพื้นที่แนบได้อีก '+max+' ไฟล์ (สูงสุด 10 ไฟล์ต่อใบแจ้งซ่อม)');
 for(const file of files) {
  if(!MIME_TYPES.includes(file.type))throw Error('รองรับ JPG, PNG และ PDF เท่านั้น: '+file.name);
  if(file.size<=0||file.size>MAX_BYTES)throw Error('ไฟล์ต้องมีขนาดไม่เกิน 10 MB: '+file.name);
 }
}
function clearAttachments(stage){const input=stage==='before'?'beforePhoto':'afterPhoto',preview=stage==='before'?'beforePreview':'afterPreview';const old=stage==='before'?before:after;old.forEach(a=>URL.revokeObjectURL(a.url));if(stage==='before')before=[];else after=[];$(input).value='';$(preview).replaceChildren();}
function attachmentGrid(container,items,remove){
 container.replaceChildren();
 items.forEach((a,i)=>{
  const card=node('div','attachment');const media=node('a','attachment-media');media.href=a.url;media.target='_blank';media.rel='noopener noreferrer';media.setAttribute('aria-label','เปิด '+a.file.name);
  if(a.file.type.startsWith('image/')){const img=node('img');img.src=a.url;img.alt=a.file.name;media.append(img);}else{media.append(node('span','pdf-icon','PDF'));}
  const details=node('div','attachment-info');details.append(node('strong','attachment-name',a.file.name),node('small','', (a.file.size/1048576).toFixed(2)+' MB'));card.append(media,details);
  if(remove){const button=node('button','attachment-remove','ลบ');button.type='button';button.onclick=()=>remove(i);card.append(button);}
  container.append(card);
 });
}
function renderPending(stage){
 const items=stage==='before'?before:after, max=stage==='before'?MAX_ATTACHMENTS:remaining(selected);const preview=stage==='before'?'beforePreview':'afterPreview';
 attachmentGrid($(preview),items,i=>{URL.revokeObjectURL(items[i].url);items.splice(i,1);renderPending(stage);});
 if(stage==='after')$('afterLimit').textContent='แนบได้อีก '+Math.max(0,max-items.length)+' ไฟล์ · 10 MB ต่อไฟล์';
 const input=$(stage==='before'?'beforePhoto':'afterPhoto');input.disabled=items.length>=max;
}
function bindAttachments(stage){
 const input=$(stage==='before'?'beforePhoto':'afterPhoto'),error=$(stage==='before'?'createError':'updateError');
 input.addEventListener('change',()=>{const items=stage==='before'?before:after,files=Array.from(input.files),max=stage==='before'?MAX_ATTACHMENTS:remaining(selected);
 error.textContent='';try{verifyFiles(files,max-items.length);files.forEach(file=>items.push({file,url:URL.createObjectURL(file)}));}catch(e){error.textContent=e.message;}finally{input.value='';renderPending(stage);}
 });
}
bindAttachments('before');bindAttachments('after');
for(const c of categories){const o=node('option','',c);o.value=c;$('category').append(o);}
for(const key of ['filterCar','filterStatus','searchM'])$(key).addEventListener('input',render);
for(const btn of document.querySelectorAll('[data-close]'))btn.onclick=()=>$(btn.dataset.close).close();
$('newTicket').onclick=()=>{$('createForm').reset();clearAttachments('before');renderPending('before');$('createError').textContent='';$('createDialog').showModal();};
$('resetDemo').onclick=()=>{if(!confirm('ล้างรายการทดลองที่สร้างไว้ทั้งหมดในหน้านี้?'))return;$('filterCar').value='all';$('filterStatus').value='all';$('searchM').value='';seed();};
$('createForm').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const reporter=$('reporter').value.trim(),description=$('description').value.trim();if(!reporter||!description)throw Error('กรุณากรอกชื่อผู้แจ้งและรายละเอียด');verifyFiles(before.map(a=>a.file),MAX_ATTACHMENTS);const attachments=before.slice();before=[];tickets.unshift({repair_id:id(),created_at:date(),car_id:$('carId').value,reporter,category:$('category').value,description,priority:$('priority').value,mileage:$('mileage').value,inspection_id:$('inspection').value.trim(),image_before:attachments,image_after:[],status:'submitted',owned:true});$('createDialog').close();$('filterCar').value='all';$('filterStatus').value='all';$('searchM').value='';render();openDetail(tickets[0]);}catch(err){$('createError').textContent=err.message;}finally{btn.disabled=false;}};
function info(grid,label,value){const a=node('div','info-cell');a.append(node('small','',label),node('div','',value==null||value===''?'—':String(value)));grid.append(a);}
function deleteTicket(ticket){
 const count=filesOf(ticket,'image_before').length+filesOf(ticket,'image_after').length;
 if(!tickets.includes(ticket))return;
 if(!confirm('ยืนยันลบใบแจ้งซ่อม '+ticket.repair_id+' และไฟล์แนบทั้งหมด '+count+' ไฟล์? (ข้อมูลทดลองเท่านั้น)'))return;
 ['image_before','image_after'].forEach(stage=>filesOf(ticket,stage).forEach(a=>URL.revokeObjectURL(a.url)));
 clearAttachments('after');tickets=tickets.filter(t=>t!==ticket);selected=null;
 $('detailContent').replaceChildren();$('updateForm').hidden=true;$('detailDialogM').close();render();
 $('deleteNotice').textContent='ลบใบแจ้งซ่อมและไฟล์แนบ '+count+' ไฟล์ออกจากหน้าเดโมแล้ว';
}
function openDetail(t){selected=t;const content=$('detailContent');content.replaceChildren();const b=node('div','badges');b.append(node('span','chip '+t.status,statusNames[t.status]),node('span','chip '+t.priority,priorityNames[t.priority]));content.append(b);const timeline=node('div','timeline');const states=['submitted','in_progress','completed'],at=states.indexOf(t.status);states.forEach((s,i)=>timeline.append(node('div','step '+(i===at?'current':i<at?'finished':''),(i<at?'✓ ': '')+statusNames[s])));content.append(timeline);const grid=node('div','info-grid');for(const [k,v] of [['เลขใบแจ้งซ่อม',t.repair_id],['รถพยาบาล',t.car_id],['ผู้แจ้ง',t.reporter],['วันที่แจ้ง',t.created_at],['หมวดหมู่',t.category],['เลขไมล์',t.mileage],['รายละเอียด',t.description],['ผู้รับผิดชอบ',t.assigned_to],['ผลการซ่อม',t.repair_note],['ค่าใช้จ่าย (บาท)',t.repair_cost]])info(grid,k,v);content.append(grid);for(const [label,items] of [['ก่อนซ่อม',filesOf(t,'image_before')],['หลังซ่อม',filesOf(t,'image_after')]])if(items.length){const area=node('div','attachments');attachmentGrid(area,items);content.append(node('h3','', 'ไฟล์'+label+' ('+items.length+')'),area);} content.append(node('p','file-hint','ไฟล์แนบทั้งหมด '+(MAX_ATTACHMENTS-remaining(t))+' / '+MAX_ATTACHMENTS+' ไฟล์'));
 const form=$('updateForm');form.reset();clearAttachments('after');renderPending('after');$('updateError').textContent='';form.hidden=!t.owned||t.status==='completed';
 if(!t.owned)content.append(node('p','','รายการตัวอย่างนี้เป็นงานของผู้แจ้งอื่น จึงแก้ไขสถานะไม่ได้ (Admin สามารถลบรายการได้)'));
 if(!form.hidden){const start=t.status==='submitted';$('updateHeading').textContent=start?'เริ่มดำเนินการซ่อม':'บันทึกผลและปิดงาน';$('updateSubmit').textContent=start?'เริ่มซ่อม':'บันทึกและปิดงาน';$('assignedWrap').hidden=!start;$('costWrap').hidden=start;$('afterWrap').hidden=start;$('repairNote').required=!start;}
 const deleteArea=node('div','delete-zone');const deleteText=node('div');deleteText.append(node('strong','','ลบใบแจ้งซ่อม'),node('small','','ลบรายการและไฟล์แนบทั้งหมดของเรื่องนี้ (Admin เท่านั้น)'));const deleteBtn=node('button','btn danger','ลบใบแจ้งซ่อม');deleteBtn.type='button';deleteBtn.onclick=()=>deleteTicket(t);deleteArea.append(deleteText,deleteBtn);content.append(deleteArea);
 if(!$('detailDialogM').open)$('detailDialogM').showModal();
}
$('updateForm').onsubmit=async e=>{e.preventDefault();const btn=e.submitter;btn.disabled=true;try{const t=selected;if(!t?.owned||t.status==='completed')throw Error('ไม่มีสิทธิ์แก้ไข');const note=$('repairNote').value.trim();if(t.status==='submitted'){t.assigned_to=$('assigned').value.trim();t.repair_note=note;t.status='in_progress';}else{if(!note)throw Error('กรุณาระบุผลการซ่อม');verifyFiles(after.map(a=>a.file),remaining(t));const attachments=after.slice();after=[];t.repair_note=note;t.repair_cost=$('repairCost').value;t.image_after=attachments;t.status='completed';}render();openDetail(t);}catch(err){$('updateError').textContent=err.message;}finally{btn.disabled=false;}};
seed();
