const URL="https://fmpogxynweztnakqblkw.supabase.co",KEY="sb_publishable_ekJeMRFozuQes2CIsXBRxA_M_kNsehB",SLOT="ambulance_identity_v174";
// Remember me is opt-in. Test and production use separate storage keys.
let refreshPending;
function parse(storage){try{const s=JSON.parse(storage.getItem(SLOT)||"null");return s?.access_token&&s?.refresh_token?s:null}catch{return null}}
function record(){const temporary=parse(sessionStorage);if(temporary)return {value:temporary,remember:false};const persistent=parse(localStorage);return persistent?{value:persistent,remember:true}:null}
export function readSession(){const r=record();return r?{...r.value,token:"pilot"}:null}
function remove(storage,key){try{storage.removeItem(key)}catch{}}
export function clearSession(){remove(sessionStorage,SLOT);remove(localStorage,SLOT);remove(sessionStorage,"ambulance_repair_prefill")}
function same(a,b){return !!a&&!!b&&(a.session_id&&b.session_id?a.session_id===b.session_id:a.refresh_token===b.refresh_token)}
export function isCurrentSession(s){return same(s,readSession())}
function fromAuth(data,id){if(!data.access_token||!data.refresh_token)throw Error("invalid_session");return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:Date.now()+Number(data.expires_in||3600)*1000,session_id:id||crypto.randomUUID()}}
export function startSession(data,remember=false){const s=fromAuth(data);clearSession();(remember?localStorage:sessionStorage).setItem(SLOT,JSON.stringify(s));return s}
async function auth(path,body,token){const r=await fetch(URL+"/auth/v1/"+path,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json",...(token?{Authorization:"Bearer "+token}:{})},body:JSON.stringify(body||{})});if(!r.ok)throw Object.assign(Error("invalid_session"),{code:"UNAUTHORIZED"});return r.status===204?null:r.json()}
export const signIn=(username,password)=>auth("token?grant_type=password",{email:username+"@rjrh.example",password});
async function doRefresh(original){
  const current=record();if(!current||!same(original,current.value))throw Object.assign(Error("invalid_session"),{code:"UNAUTHORIZED"});
  const s=current.value;if(s.expires_at>Date.now()+60000)return s;
  try{
    const data=await auth("token?grant_type=refresh_token",{refresh_token:s.refresh_token});
    const latest=record();if(!latest||!same(s,latest.value))throw Error("invalid_session");
    if(latest.value.refresh_token!==s.refresh_token)return latest.value;
    const n=fromAuth(data,s.session_id);
    (current.remember?localStorage:sessionStorage).setItem(SLOT,JSON.stringify(n));return n;
  }catch(e){const latest=record();if(latest&&same(s,latest.value)&&latest.value.refresh_token!==s.refresh_token)return latest.value;if(isCurrentSession(s))clearSession();throw e}
}
export async function freshSession(){const s=readSession();if(!s)throw Object.assign(Error("invalid_session"),{code:"UNAUTHORIZED"});if(s.expires_at>Date.now()+60000)return s;
  if(!refreshPending){const work=()=>doRefresh(s);refreshPending=(navigator.locks?.request?navigator.locks.request(SLOT+"-refresh",work):work()).finally(()=>refreshPending=null)}
  return refreshPending;
}
export async function revokeSession(){const s=readSession();clearSession();try{if(s)await auth("logout?scope=local",{},s.access_token);return true}catch{return false}}
// Invalidate other open remembered tabs on logout or account change, not token rotation.
if(typeof window!=="undefined")window.addEventListener("storage",e=>{if(e.key!==SLOT||e.storageArea!==localStorage||parse(sessionStorage)||!e.oldValue)return;try{const old=JSON.parse(e.oldValue),next=JSON.parse(e.newValue||"null");if(!next||!same(old,next))location.reload()}catch{location.reload()}})
export async function loginSession(){location.href="./identity.html";throw Error("เข้าสู่ระบบด้วย Username")}
const messages={UNAUTHORIZED:"กรุณาเข้าสู่ระบบใหม่",FORBIDDEN:"คุณไม่มีสิทธิ์ หรือยังไม่ได้เปลี่ยนรหัสผ่าน",GAS_NOT_CONFIGURED:"ยังไม่ได้เชื่อม GAS สำหรับ V1.7.4",PUBLIC_NOT_ENABLED:"Dashboard สาธารณะยังไม่เปิดในรอบทดสอบ",GAS_REJECTED:"GAS ไม่อนุญาตหรือยังไม่พร้อม",STAGING_READ_ONLY:"ระบบระงับการบันทึกข้อมูลชั่วคราว กรุณาติดต่อผู้ดูแล",GAS_SESSION_INVALID:"GAS Session ไม่ตรงสิทธิ์"};
async function call(fn,action,params={},guest=false){const s=guest?null:await freshSession();const r=await fetch(URL+"/functions/v1/"+fn,{method:"POST",headers:{apikey:KEY,"Content-Type":"application/json",...(s?{Authorization:"Bearer "+s.access_token}:{})},body:JSON.stringify({...params,action}),cache:"no-store"});const out=await r.json().catch(()=>({}));if(!r.ok||out.error||out.status==="error"){if(!guest&&s&&isCurrentSession(s)&&(r.status===401||['session_revoked','account_inactive'].includes(out.code||out.error)))clearSession();const code=out.code||out.error||"REQUEST_FAILED";throw Object.assign(Error(messages[code]||"เชื่อมต่อไม่สำเร็จ ("+code+")"),{code})}if(!guest&&!isCurrentSession(s))throw Object.assign(Error("ออกจากระบบแล้ว"),{code:"UNAUTHORIZED"});return out}
export const gateway=(action,params={})=>call("ambulance-data-pilot",action,params,action==="public_dashboard");
export const me=()=>call("ambulance-auth-pilot","me");

