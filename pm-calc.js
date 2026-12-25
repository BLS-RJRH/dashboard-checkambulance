export function addMonths(date,months){
 const [y,m,d]=String(date).split('-').map(Number);if(!y||m<1||m>12||d<1||d>31||!Number.isInteger(Number(months)))return null;
 const t=new Date(Date.UTC(y,m-1+Number(months),1));const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
 t.setUTCDate(Math.min(d,last));return t.toISOString().slice(0,10);
}
const valid=n=>n!==''&&n!=null&&Number.isFinite(Number(n));
export function scheduleStatus(s,latest,today){
 const dueDate=s.last_date&&Number(s.interval_months)>0?addMonths(s.last_date,Number(s.interval_months)):null;
 const dueKm=valid(s.last_mileage)&&Number(s.interval_km)>0?Number(s.last_mileage)+Number(s.interval_km):null;
 const days=dueDate?Math.round((Date.parse(dueDate)-Date.parse(today))/86400000):null;
 const km=dueKm!=null&&valid(latest?.mileage)?dueKm-Number(latest.mileage):null;
 // Unknown if a configured mileage limit cannot be evaluated; overdue on either known axis takes precedence.
 let state='unknown';if((days!=null&&days<0)||(km!=null&&km<0))state='overdue';
 else if((days!=null&&days<=30)||(km!=null&&km<=1000))state='soon';
 else if((dueKm==null||km!=null)&&(dueDate!=null||dueKm!=null))state='ok';
 return {state,dueDate,dueKm,days,km};
}
