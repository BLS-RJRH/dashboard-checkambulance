import {HEADERS,CAR_NAMES,MONTHS} from './config.js';
import {$,pad,fmt,carCode,shift,dateLabel} from './utils.js';
import {model} from './session.js';
import {setBusy} from './permissions.js';
import {notice} from './ui.js';
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
// Export the authenticated search snapshot as an actual .xlsx workbook.
// All 43 columns, separate vehicle tabs, no API/Drive export dependency.
function xml(v){
 return String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function col(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s}
// Same calendar-date contract as notification-edge.mjs. Naive timestamps are Bangkok local.
function validDate(v){
 if(!/^\d{4}-\d{2}-\d{2}$/.test(v))return false;
 const t=Date.parse(v+'T00:00:00Z');return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===v;
}
function bangkokLocalTime(v){
 const m=String(v??'').match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?(Z|[+-]\d{2}:?\d{2})?$/);
 if(!m||!validDate(m[1]))return null;
 if(m[2]===undefined)return Date.parse(m[1]+'T00:00:00Z');
 const zone=m[5]?m[5].replace(/^([+-]\d{2})(\d{2})$/,'$1:$2'):'+07:00';
 const t=Date.parse(m[1]+'T'+m[2]+':'+m[3]+':'+(m[4]||'00')+zone)+7*3600000;
 return Number.isFinite(t)?t:null;
}
function excelDate(v){
 const t=bangkokLocalTime(v);
 return t===null?null:(t-Date.UTC(1899,11,30))/86400000;
}
function mileageValue(v){
 if(v===null||v===undefined||v==='')return '';
 const t=String(v).trim(),normalized=t.replace(/,/g,'');
 // Only numeric values are converted; preserve non-numeric source text.
 return /^[+-]?\d+(?:\.\d+)?$/.test(normalized)&&Number.isFinite(Number(normalized))?Number(normalized):t;
}
const REPORT_SHIFTS=['เช้า','บ่าย','ดึก'];
// Column A calendar date (Bangkok) + column C shift; never subtract seven hours.
export function dutyDate(v){const t=bangkokLocalTime(v);return t===null?'':new Date(t).toISOString().slice(0,10)}
export const dutyToday=(now=new Date())=>new Date(now.getTime()+7*3600000).toISOString().slice(0,10);
function reportRows(rows,f){
 const ids=f.car==='all'?Object.keys(CAR_NAMES):[f.car],prefix=f.year+'-'+pad(f.month)+'-';
 // The same validated month/vehicle rows feed the summary and individual vehicle tabs.
 // If a returned row has no valid date, reject the export instead of silently reporting missing inspections.
 return rows.filter(r=>{
  if(!ids.includes(carCode(r[3])))return false;
  const d=dutyDate(r[0]);
  if(!d)throw Error('พบวันที่ตรวจรถไม่ถูกต้อง กรุณาตรวจสอบข้อมูลต้นทางก่อน Export');
  return d.startsWith(prefix);
 });
}
// Which vehicle/shift had no inspection record. Counts completed days only, so today and future days are never "missing".
export function monthlyCoverage(rows,f,today=dutyToday()){
 const ids=f.car==='all'?Object.keys(CAR_NAMES):[f.car],prefix=f.year+'-'+pad(f.month)+'-',length=new Date(Date.UTC(f.year,f.month,0)).getUTCDate(),seen=new Map();
 for(const r of reportRows(rows,f)){const day=dutyDate(r[0]),key=day+'|'+carCode(r[3])+'|'+shift(r[2]);seen.set(key,seen.get(key)||r.slice(5,43).some(v=>String(v??'').trim()==='ผิดปกติ'))}
 const days=Array.from({length},(_,i)=>prefix+pad(i+1)).filter(d=>d<today).map(date=>({date,slots:ids.flatMap(car=>REPORT_SHIFTS.map(sh=>{const key=date+'|'+car+'|'+sh;return {car,shift:sh,state:!seen.has(key)?'missing':seen.get(key)?'abnormal':'done'}}))}));
 const totals=ids.map(car=>{const all=days.flatMap(d=>d.slots.filter(s=>s.car===car)),missing=all.filter(s=>s.state==='missing');return {car,expected:all.length,done:all.length-missing.length,missing:missing.length,byShift:REPORT_SHIFTS.map(sh=>missing.filter(s=>s.shift===sh).length)}});
 return {ids,days,totals};
}
function sheetXml(ns,cells,{widths,merges=[],freeze=0,filter=''}){
 const body=cells.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((c,j)=>{if(c==null)return '';const [v,s=0]=Array.isArray(c)?c:[c],at=col(j+1)+(i+1);return typeof v==='number'?'<c r="'+at+'" s="'+s+'"><v>'+v+'</v></c>':'<c r="'+at+'" s="'+s+'" t="inlineStr"><is><t xml:space="preserve">'+xml(v)+'</t></is></c>'}).join('')+'</row>').join('');
 return '<worksheet xmlns="'+ns+'"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><sheetViews><sheetView showGridLines="0" workbookViewId="0">'+(freeze?'<pane ySplit="'+freeze+'" topLeftCell="A'+(freeze+1)+'" activePane="bottomLeft" state="frozen"/>':'')+'</sheetView></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData>'+(filter?'<autoFilter ref="'+filter+'"/>':'')+(merges.length?'<mergeCells count="'+merges.length+'">'+merges.map(m=>'<mergeCell ref="'+m+'"/>').join('')+'</mergeCells>':'')+'<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
}
// Style numbers: 3 title, 4 done, 5 missing, 6 abnormal, 7 plain bordered, 8 percent, 9 header.
function summarySheet(ns,f,c){
 const H=9,P=7,head=['รถ','เวรที่ต้องตรวจ','ตรวจแล้ว','ไม่มีบันทึก','ตรวจแล้ว (%)',...REPORT_SHIFTS.map(s=>'ขาดเวร'+s)],period=MONTHS[f.month-1]+' '+(f.year+543);
 const last=c.days.length?dateLabel(c.days[c.days.length-1].date):'';
 const cells=[[['สรุปการตรวจเช็ครถพยาบาล '+period,3]],[last?'นับถึงวันที่ '+last+' | ตรวจ 3 เวร/วัน | นับวันที่ในคอลัมน์ A และเวรในคอลัมน์ C (ไม่รวมวันนี้)':'ยังไม่มีวันที่ครบกำหนดในเดือนนี้'],[],head.map(x=>[x,H]),
  ...c.totals.map(t=>[[CAR_NAMES[t.car],P],[t.expected,P],[t.done,P],[t.missing,P],[t.expected?t.done/t.expected:'—',8],...t.byShift.map(n=>[n,P])]),[],
  [['วันที่',H],...c.ids.flatMap(car=>[[CAR_NAMES[car],H],['',H],['',H]])],[['',H],...c.ids.flatMap(()=>REPORT_SHIFTS.map(s=>['เวร'+s,H]))]];
 const top=cells.length-1,text={done:['ตรวจแล้ว',4],missing:['ไม่มีบันทึก',5],abnormal:['พบผิดปกติ',6]};
 for(const d of c.days)cells.push([[dateLabel(d.date),P],...d.slots.map(s=>text[s.state])]);
 return sheetXml(ns,cells,{widths:[20,...Array(Math.max(7,c.ids.length*3)).fill(15)],merges:['A'+top+':A'+(top+1),...c.ids.map((_,i)=>col(2+i*3)+top+':'+col(4+i*3)+top)]});
}
function missingSheet(ns,c){
 const list=c.days.flatMap(d=>d.slots.filter(s=>s.state==='missing').map(s=>[[dateLabel(d.date),7],[CAR_NAMES[s.car],7],['เวร'+s.shift,7],['ไม่มีบันทึกตรวจ',5]]));
 return sheetXml(ns,[['วันที่','รถ','เวร','สถานะ'].map(x=>[x,9]),...list],{widths:[16,20,14,20],freeze:1,filter:'A1:D'+(list.length+1)});
}
export function buildXlsx(rows,f,today){
 const ids=f.car==='all'?Object.keys(CAR_NAMES):[f.car];
 if(!ids.length||ids.some(c=>!Object.hasOwn(CAR_NAMES,c)))throw Error('ไม่พบรหัสรถสำหรับ Export');
 const selectedRows=reportRows(rows,f),coverage=monthlyCoverage(selectedRows,f,today),names=['สรุปการตรวจ','เวรที่ขาด',...ids.map(c=>CAR_NAMES[c])];
 const files={},ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',
 rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',
 pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 files['[Content_Types].xml']='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']='<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+names.map((c,i)=>'<sheet name="'+xml(c)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(names.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>';
 files['xl/styles.xml']='<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="6"><font><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FF142C4B"/><sz val="15"/><name val="Arial"/></font><font><color rgb="FF17663A"/><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFB42318"/><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FF93560A"/><sz val="11"/><name val="Arial"/></font></fonts><fills count="6"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142C4B"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFECFDF3"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEE4E2"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFEF0C7"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD0D7E2"/></left><right style="thin"><color rgb="FFD0D7E2"/></right><top style="thin"><color rgb="FFD0D7E2"/></top><bottom style="thin"><color rgb="FFD0D7E2"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="10"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/><xf numFmtId="0" fontId="2" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="3" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="4" fillId="4" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="5" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="9" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 files['xl/worksheets/sheet1.xml']=summarySheet(ns,f,coverage);
 files['xl/worksheets/sheet2.xml']=missingSheet(ns,coverage);
 ids.forEach((c,i)=>{
  const matrix=[HEADERS,...selectedRows.filter(r=>carCode(r[3])===c)];
  const sheetRows=matrix.map((r,ri)=>'<row r="'+(ri+1)+'"'+(ri===0?' ht="72" customHeight="1"':'')+'>'+r.map((v,j)=>{
   const addr=col(j+1)+(ri+1);
   if(ri>0&&j===0){const d=excelDate(v);if(d!==null&&Number.isFinite(d))return '<c r="'+addr+'" s="2"><v>'+d+'</v></c>'}
   if(ri>0&&j===4)v=mileageValue(v);
   if(ri>0&&typeof v==='number'&&Number.isFinite(v))return '<c r="'+addr+'"><v>'+v+'</v></c>';
   return '<c r="'+addr+'" t="inlineStr"'+(ri===0?' s="1"':'')+'><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  files['xl/worksheets/sheet'+(i+3)+'.xml']='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="15" customWidth="1"/><col min="2" max="2" width="28" customWidth="1"/><col min="3" max="3" width="12" customWidth="1"/><col min="4" max="4" width="32" customWidth="1"/><col min="5" max="43" width="16" customWidth="1"/></cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:AQ'+matrix.length+'"/></worksheet>';
 });
 return zipStore(files);
}
function zipStore(files){
 const te=new TextEncoder(),chunks=[],central=[];let offset=0;
 const crc=b=>{let c=0xffffffff;for(const x of b){c^=x;for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)}return(c^0xffffffff)>>>0};
 for(const [name,content] of Object.entries(files)){
  const n=te.encode(name),b=te.encode(content),sum=crc(b),h=new Uint8Array(30+n.length),v=new DataView(h.buffer);
  v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x0800,true);v.setUint32(14,sum,true);v.setUint32(18,b.length,true);v.setUint32(22,b.length,true);v.setUint16(26,n.length,true);h.set(n,30);chunks.push(h,b);
  const d=new Uint8Array(46+n.length),dv=new DataView(d.buffer);
  dv.setUint32(0,0x02014b50,true);dv.setUint16(4,20,true);dv.setUint16(6,20,true);dv.setUint16(8,0x0800,true);dv.setUint32(16,sum,true);dv.setUint32(20,b.length,true);dv.setUint32(24,b.length,true);dv.setUint16(28,n.length,true);dv.setUint32(42,offset,true);d.set(n,46);central.push(d);offset+=h.length+b.length;
 }
 const size=central.reduce((s,x)=>s+x.length,0),end=new Uint8Array(22),e=new DataView(end.buffer);
 e.setUint32(0,0x06054b50,true);e.setUint16(8,central.length,true);e.setUint16(10,central.length,true);e.setUint32(12,size,true);e.setUint32(16,offset,true);
 const out=new Uint8Array(offset+size+22);let at=0;
 for(const b of [...chunks,...central,end]){out.set(b,at);at+=b.length}
 return out;
}

export function bindExport(){
$('export').onclick=()=>{
 if(model.role!=='admin'||model.state?.role!=='admin'||model.state?.can_export!==true||model.busy||!model.key)return;
 setBusy(true);
 try{
  notice('กำลังสร้าง Excel จากข้อมูลที่ค้นหา…');
  const f=model.state.filter,bytes=buildXlsx(model.state.rows,f);
  const filename='Ambulance_'+f.year+'-'+pad(f.month)+'_'+f.car+'.xlsx';
  download(bytes,filename);
  notice('สร้างไฟล์ Excel แล้ว · '+fmt(model.state.rows.length)+' รายการจากผลค้นหาทั้งเดือน','success');
 }catch(e){notice('Export ไม่สำเร็จ: '+e.message,'error')}
 finally{setBusy(false)}
};
}

