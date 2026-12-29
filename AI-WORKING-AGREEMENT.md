# GPT / Claude — ข้อตกลงทำงานร่วมกัน
วันที่ 29 ธันวาคม 2569 (Asia/Bangkok) · เจ้าของโครงการเป็นผู้อนุมัติสุดท้าย
Repository: BLS-RJRH/dashboard-checkambulance · ฐานที่ตรวจแล้ว: main @ 710c137f7b6cb3f2d18ee9e99afc233fc20ffc11

## ขอบเขตและ lock
| งาน | เจ้าของงาน | GPT ทำได้ |
|---|---|---|
| Notification V1.7.1–1.7.2, Worker, Edge, GAS เช็ครถ และ GAS Notification | Claude | อ่าน/รีวิวเมื่อส่ง branch เท่านั้น |
| Excel รายเดือน, export.js, dashboard-app.js | Claude | อ่าน/ออกแบบ/รีวิวเท่านั้น |
| V1.7.4 Remember me, เมนู Staff/Admin/Super Admin | GPT | QA แบบไม่เปลี่ยนข้อมูลธุรกิจ |
| วันปฏิบัติการเริ่ม 07:00, Dashboard Calendar | GPT | ออกแบบเท่านั้น ยังไม่แก้ไฟล์ |
| เอกสารประสานงานและผล QA | GPT | branch gpt/v174-qa-coordination |

ห้าม GPT แก้ notification-*, NotificationWorkerV172.gs, export.js, dashboard-app.js,
Edge Function ambulance-notification-v172, Apps Script เช็ครถ และ RJRH EMS Notification - Dry Run.
ห้าม deploy Edge จาก branch feature/v1.7.1-1.7.2-notifications ทับตัวที่ใช้อยู่ตามข้อมูลส่งต่อจาก Claude.
ห้ามเปลี่ยน main หรือ deploy production ก่อนเจ้าของงานอนุมัติ; ไม่ force-push, reset, cherry-pick งานข้าม owner เอง.
ตั้งแต่ 1 มกราคม 2570 เป็นวันเป้าหมาย ไม่ใช่สิทธิ์เปิดส่งจริงอัตโนมัติ ต้องขออนุมัติอีกครั้ง.

## กระบวนการ
1. ก่อนเริ่ม อ่าน main HEAD, AI-HANDOFF.md ล่าสุดของทั้งสองฝ่าย, และชื่อ branch/commit ที่ได้รับจริง
2. ระบุ owner, scope, ไฟล์ที่ล็อก, base SHA, วิธีทดสอบ, rollback; ถ้าทับกันให้หยุดและถามเจ้าของ
3. แก้เฉพาะ branch ของตน; commit ขนาดเล็ก ไม่รวม secret หรือข้อมูลผู้รับ/บัญชี/ข้อมูลตรวจรถจริง
4. ทำ static review, unit test, integration test และ real user QA ให้แยกสถานะกัน
5. ส่ง handoff พร้อม exact SHA, compare link, test evidence สรุป, ความเสี่ยง, blocker และคำขออนุมัติ
6. ผู้รีวิวอ่าน diff เทียบ base SHA และตรวจ dependency, auth, RLS, date boundary และ regression
7. เจ้าของอนุมัติ merge/deploy/send ทีละขอบเขตตามความเหมาะสม; ล็อก send=false จนได้รับอนุมัติ
8. หากงานในเครื่องยังไม่ขึ้น GitHub ให้สถานะ LOCAL_ONLY ไม่สรุปว่าทดสอบ production แล้ว

## Security
Repo เป็น public: ห้ามใส่รหัสผ่าน, access/refresh token, service role key, worker secret,
อีเมลผู้รับจริง,ข้อมูลบุคลากร หรือรายการตรวจรถที่เปิดเผยข้อมูลส่วนตัว ใช้ตัวเลขรวมและข้อมูลสมมติ.
การทดสอบบัญชีจริงต้องให้เจ้าของบัญชีกรอกผ่านหน้าล็อกอิน ไม่ส่งรหัสผ่านในแชต.
