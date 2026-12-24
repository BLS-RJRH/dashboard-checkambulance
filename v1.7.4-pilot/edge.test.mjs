import {test} from 'node:test';
import assert from 'node:assert/strict';
let handler, profile, valid, calls;
const uid="11111111-1111-4111-8111-111111111111", sid="22222222-2222-4222-8222-222222222222";
globalThis.Deno={env:{get:k=>k==="SUPABASE_URL"?"https://mock.invalid":"mock-key"},serve:f=>handler=f};
await import("./edge-function.ts");
const token="a."+Buffer.from(JSON.stringify({sub:uid,session_id:sid})).toString("base64url")+".a";
const result=v=>new Response(JSON.stringify(v),{status:200});
globalThis.fetch=async (u,o)=>{calls.push([u,o.method]);if(u.endsWith("/auth/v1/user"))return result({id:uid,email:"test@rjrh.example"});if(u.includes("rpc/ambulance_pilot_session_valid"))return result(valid);if(u.includes("profiles?user_id="))return result([profile]);if(u.includes("role_permissions"))return result([{permission_code:"dashboard.read"}]);if(u.includes("profiles?username=eq."))return result([]);if(u.includes("profiles?select="))return result([profile]);if(u.includes("domains?"))return result(u.includes("domain=eq.")?[]:[{domain:"er.com",label:"ER"},{domain:"ems.com",label:"EMS"},{domain:"rjrh.com",label:"RJRH"}]);throw Error("unexpected call "+u);};
const reset=(role="staff",must=false)=>{profile={user_id:uid,username:"test",role_code:role,is_active:true,must_change_password:must,password_operation:null};valid=true;calls=[]};
const req=(action,params={},auth=true,origin="https://bls-rjrh.github.io")=>handler(new Request("https://mock.invalid",{method:"POST",headers:{Origin:origin,...(auth?{Authorization:"Bearer "+token}:{})},body:JSON.stringify({action,...params})}));
test("reject missing authentication before upstream calls",async()=>{reset();assert.equal((await req("list_users",{},false)).status,401);assert.equal(calls.length,0);});
test("reject revoked session",async()=>{reset();valid=false;assert.equal((await req("me")).status,401);});
test("temporary password user can see own profile, no permissions",async()=>{reset("super_admin",true);const r=await req("me");assert.deepEqual((await r.json()).permissions,[]);assert.equal((await req("list_users")).status,403);});
test("staff cannot reset or list or audit",async()=>{reset();for(const a of ["reset_password","list_users","audit","update_user","create_user"])assert.equal((await req(a)).status,403);});
test("admin cannot reset or list or audit",async()=>{reset("admin");for(const a of ["reset_password","list_users","audit","update_user","create_user"])assert.equal((await req(a)).status,403);});
test("super admin may list users",async()=>{reset("super_admin");assert.equal((await req("list_users")).status,200);});
test("super admin cannot promote account or reset own account via admin endpoint",async()=>{reset("super_admin");assert.equal((await req("create_user",{username:"valid",display_name:"Test",role_code:"super_admin"})).status,400);assert.equal((await req("reset_password",{user_id:uid})).status,400);});
test("reject weak new password",async()=>{reset("super_admin",true);assert.equal((await req("change_password",{current_password:"old",new_password:"weak"})).status,400);});
test("reject unexpected origin before any network calls",async()=>{reset();assert.equal((await req("me",{},true,"https://untrusted.invalid")).status,403);assert.equal(calls.length,0);});

test("reject unknown Domain before creating Auth account",async()=>{reset("super_admin");const r=await req("create_user",{username:"newuser",display_name:"Test",role_code:"staff",domain:"unknown.example"});assert.equal(r.status,400);assert.equal((await r.json()).error,"invalid_domain");assert.equal(calls.some(([u])=>u.includes("/auth/v1/admin/users")),false);});

test("8-character password with letters and digits reaches current-password proof",async()=>{for(const password of ["test1234","TEST1234","Abcd1234","T3st!abc"]){reset("super_admin",true);const r=await req("change_password",{current_password:"old",new_password:password});assert.equal((await r.json()).error,"invalid_current_password");assert(calls.some(([u])=>u.includes("/auth/v1/token?grant_type=password")));}});
test("reject short, letters-only, digits-only, unchanged, and too-long passwords before proof",async()=>{for(const password of ["abc1234","abcdefgh","12345678","same1234","a".repeat(72)+"1"]){reset("super_admin",true);const r=await req("change_password",{current_password:"same1234",new_password:password});assert.equal((await r.json()).error,"password_requirements");assert(!calls.some(([u])=>u.includes("/auth/v1/token?grant_type=password")));}});
