export const $=id=>document.getElementById(id);
export const carCode=v=>(String(v??'').match(/RJR\s*(51|52|53)\b/i)||String(v??'').match(/^(?:รถพยาบาล\s*)?(51|52|53)$/)||[])[1]||'';
export const shift=v=>String(v??'').trim().replace(/^เวร\s*/,'');
export const checkCols=Array.from({length:32},(_,i)=>i+5).concat(42);
export const abnormal=r=>checkCols.some(i=>String(r[i]).trim()==='ผิดปกติ');
export const unconfirmed=r=>checkCols.some(i=>String(r[i]??'').trim()!=='ปกติ'&&String(r[i]??'').trim()!=='ผิดปกติ');
export const escapeHTML=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export const pad=n=>String(n).padStart(2,'0');
export const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date()).reduce((o,x)=>(o[x.type]=x.value,o),{});
export const current={month:Number(today.month),year:Number(today.year)};
export const fmt=n=>Number(n).toLocaleString('th-TH');
export const mileageLabel=v=>String(v??'').trim().replace(/,/g,'')||'—';
export const dateLabel=s=>{const m=String(s??'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+'/'+m[2]+'/'+(Number(m[1])+543):String(s??'').split(/[ T]/)[0]||'—'};

