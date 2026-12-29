# AI handoff — 29 ธันวาคม 2569
Repo: BLS-RJRH/dashboard-checkambulance
main ตรวจจาก GitHub: 710c137f7b6cb3f2d18ee9e99afc233fc20ffc11
GPT branch: gpt/v174-qa-coordination (docs only)
## สิ่งที่เจ้าของงานส่งต่อจาก Claude
- Notification Edge ตัวล่าสุด live=false; Dry Run HTTP 200 ส่ง 0 ฉบับ (รายงาน Claude)
- notification-settings.html/.mjs อยู่ main commit 710c137; ยังไม่ทดสอบ Super Admin
- Claude local-only: notification-edge.mjs/test 26/26 simulated, export.js/dashboard-app.js (Excel)
- Claude จะปรับ GAS checkDuplicate; ทดสอบส่งจริงและเปิดอัตโนมัติเฉพาะหลังอนุมัติ
- วันปฏิบัติการ 07:00 ถึงก่อน 07:00 ของวันถัดไป (Bangkok); daily mail เฉพาะเมื่อวาน 3 คัน × 3 เวร
## สิ่งที่ GPT ยืนยัน
- main SHA ตรงตาม Claude แจ้ง
- การทดสอบ Worker ก่อนส่งต่องาน: HTTP 200 dry_run, Gmail quota 100, planned=0, jobs=0, sent=0
- ไม่ทดสอบซ้ำ/ไม่แก้ระบบที่ Claude ล็อก
- ตรวจ source main: Remember me เลือก localStorage; ไม่เลือกใช้ sessionStorage; เมนูอิง permission
- Calendar/fleet ยังอิงวันปฏิทิน; ออกแบบใน DASHBOARD-07H-DESIGN.md เท่านั้น
- QA บัญชีจริง: รอตรวจหน้า production และให้เจ้าของเข้าแต่ละ role ผ่าน login ที่ปลอดภัย
- รีวิวโค้ด Claude: รอ branch/commit และ diff จาก Claude; 26/26 เป็นผลที่ Claude รายงาน ไม่ใช่ผลซ้ำโดย GPT
## แบบฟอร์มส่งต่องาน (คัดลอกต่อรอบ)
- เวลา (Asia/Bangkok):
- Owner / reviewer:
- Base branch + SHA:
- Working branch + commit SHA:
- Compare URL:
- เป้าหมาย/ขอบเขต:
- ไฟล์ที่เปลี่ยน/บริการที่ deploy:
- สิ่งที่ยัง LOCK หรือห้ามแก้:
- ผลทดสอบ: static / simulated / integration / live (แยก PASS/FAIL/NOT_RUN):
- หลักฐานสรุป (ไม่ใส่ข้อมูลลับ):
- Known risks / blockers:
- Rollback:
- Next owner + next action:
- สิ่งที่ต้องรอเจ้าของอนุมัติ:
