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
ใช้บัญชีที่ได้รับจากผู้ดูแลเท่านั้น. รหัสใหม่อย่างน้อย 12 ตัวอักษร มีตัวเล็ก ตัวใหญ่ ตัวเลข และสัญลักษณ์.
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
