// V1.7.4 staging gateway. All GAS credentials are server-only.
const env=(k:string)=>Deno.env.get(k)||"";
const root=env("SUPABASE_URL"), service=env("SUPABASE_SERVICE_ROLE_KEY"), anon=env("SUPABASE_ANON_KEY");
const actions:Record<string,string>={dashboard:"dashboard.read",export:"export.xlsx",maintenance_status:"repair.read",maintenance_list:"repair.read",maintenance_image:"repair.read",maintenance_create:"repair.create",maintenance_attach:"repair.create",maintenance_update:"repair.manage",maintenance_delete:"repair.delete",pm_status:"pm.read",pm_list:"pm.read",pm_file:"pm.read",pm_vehicle_save:"pm.manage",pm_schedule_save:"pm.manage",pm_record_save:"pm.manage",pm_archive:"pm.manage",pm_attach:"pm.manage",pm_export:"export.xlsx"};
const writes=new Set(["maintenance_create","maintenance_attach","maintenance_update","maintenance_delete","pm_vehicle_save","pm_schedule_save","pm_record_save","pm_archive","pm_attach"]);
const uuid=(s:any)=>typeof s==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
class Fail extends Error{constructor(public code:string,public status=400){super(code)}}
async function rest(path:string,method="GET",body?:unknown,token=service,apikey=service){
 const r=await fetch(root+path,{method,headers:{apikey,Authorization:"Bearer "+token,"Content-Type":"application/json"},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(!r.ok)throw new Fail("AUTH_BACKEND_ERROR",502);
 return r.status===204?null:JSON.parse(await r.text()||"null");
}
async function identity(req:Request){
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];if(!token)throw new Fail("UNAUTHORIZED",401);
 let u:any,c:any;try{u=await rest("/auth/v1/user","GET",undefined,token,anon);const p=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");c=JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,"=")))}catch{throw new Fail("UNAUTHORIZED",401)}
 if(!uuid(u?.id)||c.sub!==u.id||c.is_anonymous===true||!uuid(c.session_id))throw new Fail("UNAUTHORIZED",401);
 if(!await rest("/rest/v1/rpc/ambulance_pilot_session_valid","POST",{p_user:u.id,p_session:c.session_id}))throw new Fail("UNAUTHORIZED",401);
 const [p]=await rest("/rest/v1/profiles?user_id=eq."+u.id+"&select=user_id,username,display_name,role_code,is_active,must_change_password,password_operation");
 if(!p?.is_active||p.must_change_password||p.password_operation||!["staff","admin","super_admin"].includes(p.role_code))throw new Fail("FORBIDDEN",403);
 const grants=await rest("/rest/v1/role_permissions?role_code=eq."+p.role_code+"&select=permission_code");
 return {...p,permissions:grants.map((x:any)=>x.permission_code)};
}
function filters(d:any){const month=Number(d.month),year=Number(d.year),car=String(d.car??"all");if(!Number.isInteger(month)||month<1||month>12||!Number.isInteger(year)||!((year>=2000&&year<=2100)||(year>=2543&&year<=2643))||!["all","51","52","53"].includes(car))throw new Fail("INVALID_FILTER");return {month,year,car}}
function aggregate(rows:any[]){
 const dates=new Set(),cars=new Set(),shifts:Record<string,number>={"เช้า":0,"บ่าย":0,"ดึก":0};let issues=0;
 for(const row of rows){if(!Array.isArray(row)||row.length!==43)throw new Fail("INVALID_UPSTREAM",502);const day=String(row[0]).slice(0,10);if(/^\d{4}-\d\d-\d\d$/.test(day))dates.add(day);const car=String(row[3]).match(/(?:51|52|53)\b/);if(car)cars.add(car[0]);const sh=String(row[2]).trim().replace(/^เวร\s*/,"");if(Object.hasOwn(shifts,sh))shifts[sh]++;if([...row.slice(5,37),row[42]].some((v:any)=>String(v).trim()==="ผิดปกติ"))issues++}
 return {total:rows.length,days:dates.size,cars:cars.size,issues,shifts};
}
const options:Record<string,string[]>={maintenance_list:["car"],maintenance_image:["repair_id","stage","index"],maintenance_create:["repair_id","repair_token","car_id","reporter","category","priority","mileage","inspection","description"],maintenance_attach:["repair_id","repair_token","stage","attachment_id","file"],maintenance_update:["repair_id","status","assigned_to","repair_note","repair_cost"],maintenance_delete:["repair_id","confirm_delete"],pm_file:["id","file_id"],pm_archive:["kind","id"],pm_attach:["id","file"],pm_vehicle_save:["data"],pm_schedule_save:["data"],pm_record_save:["data"],pm_export:["car"]};
const reserved=new Set(["action","access_key","role","role_code","actor_id","session_token","__proto__","constructor","prototype"]);
function clean(v:any,depth=0):any{if(depth>5)throw new Fail("INVALID_DATA");if(Array.isArray(v))return v.map(x=>clean(x,depth+1));if(v&&typeof v==="object")return Object.fromEntries(Object.entries(v).filter(([k])=>!reserved.has(k)).map(([k,x])=>[k,clean(x,depth+1)]));return v}
async function gas(action:string,params:any,credential:string){
 const target=env("GAS_API_URL");if(!/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(target)||!credential)throw new Fail("GAS_NOT_CONFIGURED",503);
 const r=await fetch(target,{method:"POST",headers:{"Content-Type":"text/plain;charset=UTF-8"},body:JSON.stringify({...params,action,access_key:credential}),redirect:"follow",signal:AbortSignal.timeout(90000)});
 if(!r.ok)throw new Fail("GAS_ERROR",502);const out=await r.json();if(out?.status!=="success")throw new Fail("GAS_REJECTED",502);return out;
}
async function legacy(action:string,params:any,admin:boolean){
 const credential=env(admin?"GAS_ADMIN_ACCESS_KEY":"GAS_VIEWER_ACCESS_KEY");
 const session=await gas("session_login",{},credential);
 if(session.role!==(admin?"admin":"viewer")||typeof session.session_token!=="string"||!/^SES-[a-f0-9]{64}$/.test(session.session_token))throw new Fail("GAS_SESSION_INVALID",502);
 try{return await gas(action,params,session.session_token)}
 finally{try{await gas("session_logout",{},session.session_token)}catch{}}
}
async function audit(p:any,action:string,d:any,outcome:string,operation:string){await rest("/rest/v1/audit_logs","POST",{actor_id:p.user_id,actor_username:p.username,actor_role:p.role_code,action:"gas."+action+(outcome==="started"?".start":""),target_type:"gas",target_id:String(d.repair_id||d.id||d.data?.id||operation).slice(0,120),outcome:outcome==="started"?"success":outcome,details:{operation}})}
const cache=new Map<string,{expires:number,value:any}>();
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"",allow=origin==="https://bls-rjrh.github.io"||/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
 const h={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Headers":"authorization,apikey,content-type","Access-Control-Allow-Methods":"POST,OPTIONS",...(allow?{"Access-Control-Allow-Origin":origin}:{})};
 const reply=(body:any,status=200)=>new Response(JSON.stringify(body),{status,headers:h});
 if(origin&&!allow)return reply({code:"ORIGIN_DENIED"},403);if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});if(req.method!=="POST")return reply({code:"METHOD_NOT_ALLOWED"},405);
 try{
  if(Number(req.headers.get("content-length")||0)>14500000)throw new Fail("TOO_LARGE",413);
  const raw=await req.text();if(raw.length>14500000)throw new Fail("TOO_LARGE",413);const d=JSON.parse(raw),action=d?.action;
  if(action==="public_dashboard"){
   if(env("GAS_PUBLIC_DASHBOARD")!=="true")throw new Fail("PUBLIC_NOT_ENABLED",503);
   const f=filters(d),k=JSON.stringify(f),old=cache.get(k);if(old&&old.expires>Date.now())return reply(old.value);
   const out=await legacy("dashboard",f,false);if(!Array.isArray(out.rows))throw new Fail("INVALID_UPSTREAM",502);
   const value={status:"success",summary:aggregate(out.rows)};if(cache.size>=100)cache.clear();cache.set(k,{expires:Date.now()+60000,value});return reply(value)
  }
  if(typeof action!=="string"||!Object.hasOwn(actions,action))throw new Fail("UNKNOWN_ACTION");
  const p=await identity(req),admin=p.role_code!=="staff",superAdmin=p.role_code==="super_admin";
  if(!p.permissions.includes(actions[action])||(["export","pm_export"].includes(action)&&!superAdmin)||(action.startsWith("pm_")&&!admin))throw new Fail("FORBIDDEN",403);
  if(action==="maintenance_attach"&&d.stage==="after"&&!p.permissions.includes("repair.manage"))throw new Fail("FORBIDDEN",403);
  if(action==="maintenance_attach"&&!admin&&(!d.repair_token||d.stage!=="before"))throw new Fail("FORBIDDEN",403);
  if(writes.has(action)&&env("GAS_WRITES_ENABLED")!=="true")throw new Fail("STAGING_READ_ONLY",403);
  const params=action==="dashboard"||action==="export"?filters(d):Object.fromEntries((options[action]||[]).filter(k=>Object.hasOwn(d,k)).map(k=>[k,clean(d[k])]));
  if(action==="maintenance_create")params.reporter=p.display_name;
  if(["maintenance_attach","pm_attach"].includes(action)){const file=params.file;if(!file||!["image/jpeg","image/png","application/pdf"].includes(file.mime)||typeof file.base64!=="string"||file.base64.length>13981016||typeof file.name!=="string"||file.name.length>250)throw new Fail("INVALID_FILE")}
  const tracked=writes.has(action)||["export","pm_export"].includes(action),op=crypto.randomUUID();
  if(tracked)await audit(p,action,d,"started",op);
  try{
   // Legacy GAS controls remain active. Staff never receive the admin credential.
   const out=await legacy(action==="export"?"dashboard":action,params,admin);
   if(tracked)await audit(p,action,d,"success",op);
   return reply({...out,role:admin?"admin":"viewer",role_code:p.role_code,can_export:superAdmin&&p.permissions.includes("export.xlsx")});
  }catch(e){if(tracked)try{await audit(p,action,d,"error",op)}catch{}throw e}
 }catch(e){return reply({status:"error",code:e instanceof Fail?e.code:"REQUEST_FAILED"},e instanceof Fail?e.status:400)}
});
