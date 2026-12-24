import {HEADERS,CAR_NAMES} from '../config.js';
import {$,pad,fmt,carCode} from '../utils.js';
import {model} from '../session.js';
import {setBusy} from '../permissions.js';
import {notice} from '../ui.js';
function download(bytes,name){const url=URL.createObjectURL(new Blob([bytes],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)}
// Export the authenticated search snapshot as an actual .xlsx workbook.
// All 43 columns, separate vehicle tabs, no API/Drive export dependency.
function xml(v){
 return String(v??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
}
function col(n){let s='';while(n){n--;s=String.fromCharCode(65+n%26)+s;n=Math.floor(n/26)}return s}
function excelDate(s){
 const m=String(s??'').match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/);
 if(!m)return null;
 return (Date.UTC(+m[1],+m[2]-1,+m[3],+(m[4]||0),+(m[5]||0),+(m[6]||0))-Date.UTC(1899,11,30))/86400000;
}
function mileageValue(v){
 if(v===null||v===undefined||v==='')return '';
 const t=String(v).trim(),normalized=t.replace(/,/g,'');
 // Only numeric values are converted; preserve non-numeric source text.
 return /^[+-]?\d+(?:\.\d+)?$/.test(normalized)&&Number.isFinite(Number(normalized))?Number(normalized):t;
}
export function buildXlsx(rows,f){
 const ids=f.car==='all'?Object.keys(CAR_NAMES):[f.car];
 if(!ids.length||ids.some(c=>!Object.hasOwn(CAR_NAMES,c)))throw Error('ไม่พบรหัสรถสำหรับ Export');
 const files={},ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main',
 rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships',
 pkg='http://schemas.openxmlformats.org/package/2006/relationships';
 files['[Content_Types].xml']='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'+ids.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>';
 files['_rels/.rels']='<Relationships xmlns="'+pkg+'"><Relationship Id="rId1" Type="'+rel+'/officeDocument" Target="xl/workbook.xml"/></Relationships>';
 files['xl/workbook.xml']='<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+ids.map((c,i)=>'<sheet name="'+xml(CAR_NAMES[c])+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>';
 files['xl/_rels/workbook.xml.rels']='<Relationships xmlns="'+pkg+'">'+ids.map((_,i)=>'<Relationship Id="rId'+(i+1)+'" Type="'+rel+'/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'<Relationship Id="rId'+(ids.length+1)+'" Type="'+rel+'/styles" Target="styles.xml"/></Relationships>';
 files['xl/styles.xml']='<styleSheet xmlns="'+ns+'"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF142C4B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
 ids.forEach((c,i)=>{
  const matrix=[HEADERS,...rows.filter(r=>carCode(r[3])===c)];
  const sheetRows=matrix.map((r,ri)=>'<row r="'+(ri+1)+'"'+(ri===0?' ht="72" customHeight="1"':'')+'>'+r.map((v,j)=>{
   const addr=col(j+1)+(ri+1);
   if(ri>0&&j===0){const d=excelDate(v);if(d!==null&&Number.isFinite(d))return '<c r="'+addr+'" s="2"><v>'+d+'</v></c>'}
   if(ri>0&&j===4)v=mileageValue(v);
   if(ri>0&&typeof v==='number'&&Number.isFinite(v))return '<c r="'+addr+'"><v>'+v+'</v></c>';
   return '<c r="'+addr+'" t="inlineStr"'+(ri===0?' s="1"':'')+'><is><t xml:space="preserve">'+xml(v)+'</t></is></c>';
  }).join('')+'</row>').join('');
  files['xl/worksheets/sheet'+(i+1)+'.xml']='<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="15" customWidth="1"/><col min="2" max="2" width="28" customWidth="1"/><col min="3" max="3" width="12" customWidth="1"/><col min="4" max="4" width="32" customWidth="1"/><col min="5" max="43" width="16" customWidth="1"/></cols><sheetData>'+sheetRows+'</sheetData><autoFilter ref="A1:AQ'+matrix.length+'"/></worksheet>';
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
