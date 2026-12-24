// V1.7.4 isolated identity pilot. No GAS credentials, no production data.
const url = Deno.env.get("SUPABASE_URL")!;
const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
const originAllowed = (o:string) => o === "https://bls-rjrh.github.io" || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o);
const uuid = (v:unknown) => typeof v==="string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const nameOK = (v:unknown) => typeof v==="string" && /^[a-z0-9][a-z0-9_.-]{2,31}$/.test(v);
const passwordOK = (v:unknown) => typeof v==="string" && v.length>=12 && new TextEncoder().encode(v).length<=72 && /[a-z]/.test(v) && /[A-Z]/.test(v) && /\d/.test(v) && /[^a-zA-Z0-9]/.test(v);
const roleOK = (v:unknown) => v==="admin"||v==="staff";
class Failure extends Error { status:number; code:string; constructor(status:number,code:string){super(code);this.status=status;this.code=code;} }
const fail=(status:number,code:string):never=>{throw new Failure(status,code)};
async function call(path:string, method="GET", body?:unknown, token=key, apiKey=key, extra:Record<string,string>={}) {
 const r=await fetch(url+path,{method,headers:{apikey:apiKey,Authorization:"Bearer "+token,"Content-Type":"application/json",...extra},...(body===undefined?{}:{body:JSON.stringify(body)})});
 if(!r.ok) throw new Failure(r.status>=500?502:400,"upstream_failed");
 if(r.status===204)return null;
 const raw=await r.text();return raw?JSON.parse(raw):null;
}
const rest=(path:string,method="GET",body?:unknown,extra:Record<string,string>={})=>call("/rest/v1/"+path,method,body,key,key,extra);
const profileFields="user_id,username,display_name,role_code,is_active,must_change_password,updated_at,domain,login_identifier";
const getProfile=async (id:string)=>(await rest("profiles?user_id=eq."+id+"&select="+profileFields+",password_operation"))[0];
const patch=async (id:string,body:unknown,condition="")=>(await rest("profiles?user_id=eq."+id+condition,"PATCH",body,{Prefer:"return=representation"}));
async function audit(actor:any,action:string,id:string,details:unknown={},outcome="success") {
 await rest("audit_logs","POST",{actor_id:actor.user_id,actor_username:actor.username,actor_role:actor.role_code,action,target_type:"profile",target_id:id,outcome,details});
}
function randomPassword(){
 const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#%";
 const bytes=crypto.getRandomValues(new Uint8Array(24));
 return "Aa9!"+Array.from(bytes,b=>alphabet[b%alphabet.length]).join("");
}
function claims(token:string){
 try {const p=token.split(".")[1].replace(/-/g,"+").replace(/_/g,"/");return JSON.parse(atob(p.padEnd(Math.ceil(p.length/4)*4,"=")));}catch{return {};}
}
async function authenticate(req:Request){
 const token=req.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
 if(!token)fail(401,"sign_in_required");
 let user:any;try{user=await call("/auth/v1/user","GET",undefined,token,anon);}catch{fail(401,"invalid_session");}
 const c=claims(token);
 if(!uuid(user?.id)||c.sub!==user.id||c.is_anonymous===true||!uuid(c.session_id))fail(401,"invalid_session");
 if(!await rest("rpc/ambulance_pilot_session_valid","POST",{p_user:user.id,p_session:c.session_id}))fail(401,"session_revoked");
 const p=await getProfile(user.id);if(!p?.is_active||p.password_operation)fail(403,"account_inactive");
 return {p,user,token};
}
async function requireDomain(value:unknown){
 const domain=typeof value==="string"?value.trim().toLowerCase():"";
 if(!domain||domain.length>120)fail(400,"invalid_domain");
 const available=await rest("domains?domain=eq."+encodeURIComponent(domain)+"&is_active=eq.true&select=domain");
 if(available.length!==1)fail(400,"invalid_domain");
 return domain;
}
const requireSuper=(p:any)=>{if(p.must_change_password||p.role_code!=="super_admin")fail(403,"forbidden");};
async function changePassword(actor:any,target:any,password:string,action:string,mustChange:boolean){
 // Lock before calling external Auth. If upstream/commit fails, leave the account locked
 // for explicit operator recovery: do not reopen a potentially compromised account.
 const operation=crypto.randomUUID();
 const started=await patch(target.user_id,{password_operation:operation,must_change_password:true,sessions_valid_after:new Date().toISOString()},"&password_operation=is.null&updated_at=eq."+encodeURIComponent(target.updated_at));
 if(started.length!==1)fail(409,"account_busy");
 try{
  await call("/auth/v1/admin/users/"+target.user_id,"PUT",{password});
  // Obtain a new session with the new credential and revoke all Auth sessions.
  // The DB cutoff also blocks old app sessions even if JWT expiry has not elapsed.
  const auth=await call("/auth/v1/token?grant_type=password","POST",{email:target.username+"@rjrh.example",password},anon,anon);
  if(auth?.user?.id!==target.user_id||!auth.access_token)fail(502,"revoke_failed");
  await call("/auth/v1/logout?scope=global","POST",undefined,auth.access_token,anon);
  await rest("rpc/ambulance_pilot_finish_password","POST",{p_target:target.user_id,p_operation:operation,p_actor:actor.user_id,p_action:action,p_must_change:mustChange});
 }catch{
  try{await audit(actor,action,target.user_id,{operation_locked:true},"error");}catch{}
  fail(502,"password_operation_locked");
 }
}
Deno.serve(async(req:Request)=>{
 const origin=req.headers.get("origin")||"";
 const headers:Record<string,string>={"Content-Type":"application/json","Cache-Control":"no-store","Vary":"Origin","Access-Control-Allow-Headers":"authorization,apikey,content-type,x-client-info","Access-Control-Allow-Methods":"POST,OPTIONS"};
 if(originAllowed(origin))headers["Access-Control-Allow-Origin"]=origin;
 const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
 if(origin&&!originAllowed(origin))return reply({error:"origin_denied"},403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
 if(req.method!=="POST")return reply({error:"method_not_allowed"},405);
 try{
  const {p,user}=await authenticate(req);
  const raw=await req.text();if(raw.length>8192)fail(413,"request_too_large");
  const data=JSON.parse(raw);
  const action=data?.action;
  if(action==="me"){
   const {password_operation,...profile}=p;
   const grants=p.must_change_password?[]:await rest("role_permissions?role_code=eq."+p.role_code+"&select=permission_code");
   return reply({profile,permissions:grants.map((x:any)=>x.permission_code)});
  }
  if(action==="change_password"){
   if(!passwordOK(data.new_password)||typeof data.current_password!=="string"||data.current_password===data.new_password||new TextEncoder().encode(data.current_password).length>72)fail(400,"password_requirements");
   let auth:any;
   try{auth=await call("/auth/v1/token?grant_type=password","POST",{email:user.email,password:data.current_password},anon,anon);}catch{fail(400,"invalid_current_password");}
   if(auth?.user?.id!==p.user_id||!auth.access_token)fail(401,"invalid_current_password");
   // Fresh password proof; remove only the temporary verification session.
   await call("/auth/v1/logout?scope=local","POST",undefined,auth.access_token,anon);
   await changePassword(p,p,data.new_password,"password.change",false);
   return reply({ok:true,relogin:true});
  }
  requireSuper(p);
  if(action==="list_users")return reply({users:await rest("profiles?select="+profileFields+"&order=username.asc&limit=200"),domains:await rest("domains?select=domain,label&is_active=eq.true&order=domain.asc")});
  if(action==="audit")return reply({logs:await rest("audit_logs?select=occurred_at,actor_username,actor_role,action,target_type,target_id,outcome&order=occurred_at.desc&limit=100")});
  if(action==="create_user"){
   const username=typeof data.username==="string"?data.username.trim().toLowerCase():"";
   const display=typeof data.display_name==="string"?data.display_name.trim():"";
   if(!nameOK(username)||!display||display.length>100||!roleOK(data.role_code))fail(400,"invalid_user");
   if((await rest("profiles?username=eq."+encodeURIComponent(username)+"&select=user_id")).length)fail(409,"username_unavailable");
   const domain=await requireDomain(data.domain);
   const password=randomPassword();
   const u=await call("/auth/v1/admin/users","POST",{email:username+"@rjrh.example",password,email_confirm:true});
   if(!uuid(u?.id))fail(502,"user_create_failed");
   try{
    await rest("profiles","POST",{user_id:u.id,username,display_name:display,domain,role_code:data.role_code,is_active:true,must_change_password:true});
    await audit(p,"user.create",u.id,{role_code:data.role_code,domain});
   }catch{
    // A profile-less Auth user has no pilot access. Do not auto-delete accounts.
    try{await patch(u.id,{is_active:false});}catch{}
    fail(502,"user_provision_incomplete");
   }
   return reply({ok:true,temporary_password:password});
  }
  if(!uuid(data.user_id)||data.user_id===p.user_id)fail(400,"invalid_target");
  const target=await getProfile(data.user_id);
  if(!target||target.role_code==="super_admin")fail(403,"protected_account");
  if(target.password_operation)fail(409,"account_busy");
  if(action==="reset_password"){
   if(!target.is_active)fail(400,"account_inactive");
   const password=randomPassword();await changePassword(p,target,password,"password.reset",true);
   return reply({ok:true,temporary_password:password});
  }
  if(action==="update_user"){
   const display=typeof data.display_name==="string"?data.display_name.trim():"";
   if(!display||display.length>100||!roleOK(data.role_code)||typeof data.is_active!=="boolean")fail(400,"invalid_user");
   const domain=await requireDomain(data.domain);
   const changes:any={display_name:display,domain,role_code:data.role_code,is_active:data.is_active};
   if(!data.is_active||target.is_active!==data.is_active||target.role_code!==data.role_code)changes.sessions_valid_after=new Date().toISOString();
   // Disable if audit cannot be written: conservative recovery by Super Admin.
   const updated=await patch(target.user_id,changes,"&password_operation=is.null&updated_at=eq."+encodeURIComponent(target.updated_at));
   if(updated.length!==1)fail(409,"account_busy");
   try{await audit(p,"user.update",target.user_id,{role_before:target.role_code,role_after:data.role_code,active_before:target.is_active,active_after:data.is_active,domain_before:target.domain,domain_after:domain});}
   catch{await patch(target.user_id,{is_active:false});fail(502,"audit_failed_account_disabled");}
   return reply({ok:true});
  }
  fail(400,"unknown_action");
 }catch(e){return reply({error:e instanceof Failure?e.code:"request_failed"},e instanceof Failure?e.status:400);}
});
