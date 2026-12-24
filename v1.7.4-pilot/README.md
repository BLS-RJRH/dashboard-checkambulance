# Ambulance Identity Pilot V1.7.4

สถานะ: ทดลองแยกจาก production; ห้าม merge เป็นระบบ Login จริงจนกว่าจะอนุมัติและทดสอบครบ

## ไฟล์
- index.html — หน้า Login, เปลี่ยนรหัสผ่าน, จัดการผู้ใช้, Audit Log
- pilot.css — สไตล์ responsive
- pilot.js — session และ API
- edge-function.ts — Supabase Edge Function ambulance-auth-pilot (Deploy แล้ว)
- session-security.sql — migration สำหรับ session invalidation (Apply แล้ว)
- edge.test.mjs — ทดสอบจำลองด้วย Node.js 24: node --test edge.test.mjs

## ทดสอบในเครื่อง
เปิด terminal ในโฟลเดอร์นี้ แล้วรัน python -m http.server 8000 จากนั้นเปิด http://localhost:8000/ (ห้ามเปิด file:// โดยตรง)
ใช้บัญชีที่ได้รับจากผู้ดูแลเท่านั้น. รหัสใหม่อย่างน้อย 8 ตัวอักษร มีตัวอักษรภาษาอังกฤษและตัวเลข ไม่บังคับอักขระพิเศษ.
การเปลี่ยนรหัสผ่านสำเร็จจะออกจากระบบ; เข้าด้วยรหัสใหม่อีกครั้ง. Super Admin เท่านั้นที่เพิ่ม/แก้ Admin และ Staff หรือรีเซ็ตรหัสผ่าน.
ห้ามใช้ข้อมูลจริงในการทดสอบ. ไม่มีการฝังรหัสผ่านหรือ secret key ใน frontend.

## ก่อนเปิดจริง
- ทดสอบ login, เปลี่ยนรหัสครั้งแรก, reset, บัญชี inactive, session เดิมถูกปฏิเสธ, roles และ audit แบบ end-to-end
- เชื่อม GAS ผ่าน backend ที่ตรวจสิทธิ์จาก token และปิดช่องทาง bypass ด้วย key เดิมเมื่ออนุมัติ cutover
- ปิด public signups, ตรวจนโยบาย password, rate limits และ MFA สำหรับ Super Admin
- กู้คืนบัญชี Super Admin ผ่านเจ้าของ Supabase project: ใช้ Auth Admin API รีเซ็ตรหัสผ่านและ revoke session; ตรวจสถานะ profile และ audit ก่อนปลด password_operation lock โดยผู้ดูแลที่ได้รับอนุญาต. อย่าล้าง lock โดยไม่ตรวจผล Auth
- ทบทวน UI/session storage และนโยบาย CSP / XSS ก่อนใช้ข้อมูลจริง

ไม่มีการเปลี่ยน GAS หรือเว็บ V1.7.0. สิทธิ์ Export อยู่เฉพาะ Super Admin ในระบบใหม่; ยังไม่บังคับใช้กับ GAS จริง.

## Domain (การจัดกลุ่มหน่วยงาน)
Super Admin เลือก Domain สำหรับแต่ละบัญชีจาก rjrh.com, er.com, ems.com. ผู้ใช้ Login ด้วย Username เดียว ไม่ต้องพิมพ์ @. Domain เป็นข้อมูลภายในและไม่ใช่ที่อยู่อีเมลสำหรับส่งข้อความ; Auth ใช้ alias @rjrh.example เดิม. การเปลี่ยน Domain ไม่เปลี่ยน Username หรือรหัสผ่าน.

## V1.7.4 RC — เชื่อมระบบงานเดิม (staging เท่านั้น)

- `index.html` เปลี่ยนเป็น Dashboard; `identity.html` คือ Login/บัญชี/ผู้ใช้/Audit Log เดิม
- `dashboard-app.js`, `session-v15.js`, `gateway.ts` เป็นตัวกลางใหม่; โมดูลแจ้งซ่อม PM และแจ้งเตือนอยู่ในโฟลเดอร์เดียวกัน
- Dashboard สาธารณะรับเพียงจำนวนสรุป ไม่ส่งข้อมูลรายบุคคลหรือแถวตรวจรถออกจาก API
- Staff ดูข้อมูลละเอียด/แจ้งซ่อม, Admin จัดการซ่อม/PM/แจ้งเตือน, Super Admin เท่านั้นมีสิทธิ์ Export และจัดการบัญชี
- Export Dashboard สร้าง Excel จากผลที่ตรวจสิทธิ์ซ้ำ ณ เวลาส่งออก; audit บันทึกการอนุญาตให้ส่งออก ไม่ใช่หลักฐานดาวน์โหลดสำเร็จที่เครื่อง
- ไม่เปิดการเขียนข้อมูลจริงและไม่เปิด public dashboard โดยค่าเริ่มต้น

### Deploy สำหรับทดสอบ
1. สร้าง Edge Function แยกชื่อ `ambulance-data-pilot` จาก `gateway.ts` (verify JWT ที่ function เอง เพราะรองรับ guest endpoint; private ทุก action ตรวจ JWT/session/profile/permissions)
2. ตั้ง Secrets ฝั่ง Supabase เท่านั้น: `GAS_API_URL` (deployment GAS /exec), `GAS_ADMIN_ACCESS_KEY`, `GAS_VIEWER_ACCESS_KEY`. ห้ามใส่ค่าใน GitHub/JavaScript. คง `GAS_PUBLIC_DASHBOARD=false` และ `GAS_WRITES_ENABLED=false` จนอนุมัติ.
3. ทดสอบกับ staging แยกจาก main. ใช้ GAS/Sheet ทดสอบสำหรับการสร้าง แก้ ลบ และเอกสารแนบ ก่อนเปิดการเขียน. ทดสอบไฟล์ 10 MB จริงเพื่อตรวจ runtime limit.
4. ทดสอบ Login / change password / revoke / inactive / staff vs admin vs super admin / Export ทั้งสองหน้า / ประวัติ audit / data read / attachment / PM / alerts.
5. เปิด public dashboard เมื่ออนุมัติข้อมูลสรุปสำหรับผู้ไม่ Login และทดสอบผลจริง. ตรวจ rate limit ฝั่ง backend, อายุ session, CSP และ password breach protection.
6. เมื่ออนุมัติ cutover ให้ปิดทางผ่าน access key เดิมสำหรับผู้ใช้ทั่วไป, rotate keys, ตรวจ GAS และสิทธิ์ Sheet/Drive โดยไม่กระทบระบบแบบฟอร์มตรวจรถ. เก็บ rollback. ไม่ merge main จาก branch นี้โดยตรงก่อนตรวจ diff และอนุมัติ.

### Test
`node --experimental-transform-types --test edge.test.mjs gateway.test.mjs` (Node 24, mock HTTP). การผ่าน unit test ไม่ได้ยืนยันว่า GAS จริงและ browser ผ่านแล้ว.
