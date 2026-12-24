import {googleAppsScriptUrl} from './config.js';
import {model} from './session.js';
export async function api(action,f){
 if(!model.key)throw Error('กรุณากรอกรหัสเข้าถึง Dashboard');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),100000);
 try{
  const response=await fetch(googleAppsScriptUrl,{method:'POST',headers:{'Content-Type':'text/plain;charset=UTF-8'},body:JSON.stringify({...f,action,access_key:model.key}),redirect:'follow',signal:controller.signal,cache:'no-store'});
  if(!response.ok)throw Error('HTTP '+response.status);
  let data;try{data=await response.json()}catch{throw Error('API ไม่ได้ส่ง JSON กลับมา กรุณาตรวจสอบการ Deploy Web App')}
  if(!data||data.status!=='success')throw Object.assign(Error(data?.message||'API error'),{code:data?.code});
  return data;
 }catch(e){if(e.name==='AbortError')throw Error('หมดเวลารอการตอบกลับจาก GAS');throw e}
 finally{clearTimeout(timer)}
}
