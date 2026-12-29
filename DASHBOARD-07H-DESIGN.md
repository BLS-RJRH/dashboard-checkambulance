# Dashboard: ออกแบบ Operational Day 07:00
วันที่ 29 ธันวาคม 2569 · DESIGN ONLY — ห้ามใช้เป็นคำสั่งแก้ไฟล์ที่ Claude ล็อก
ตรวจ source ณ main 710c137f7b6cb3f2d18ee9e99afc233fc20ffc11
## Contract
เขตเวลา Asia/Bangkok. วันปฏิบัติการ D = [D 07:00:00, D+1 07:00:00).
เวลา 30 ธ.ค. 01:00 เป็นวันที่ 29 ธ.ค.; 07:00 เป็นวันที่ 30 ธ.ค.
ใช้ timestamp จริงที่มี timezone/offset ชัดเจน ไม่คำนวณจาก timezone เครื่อง, ไม่เดาจากชื่อเวร.
เก็บ timestamp เดิมเพื่อ audit และแสดงเวลาจริงในรายละเอียด; operationalDate เป็น field ที่คำนวณ/ยืนยันโดย service.
หากข้อมูลเดิมมีเพียงวันที่หรือ timestamp กำกวม ให้ flag unresolved ไม่สมมติว่า 00:00; ต้องตรวจ data contract กับ Claude.
## จุดที่ตรวจพบใน main (อ่านเท่านั้น)
- dashboard-v15.js: render() นับ days ด้วย row[0].slice(0,10), renderCalendar()/renderTable() ใช้ startsWith(date). ทั้ง 3 ต้องใช้ operationalDate เดียวกัน
- utils.js: today/current อิงวันปฏิทิน Bangkok; เพิ่ม operationalToday แยกจากวันที่จริง ไม่เปลี่ยน dateLabel เดิมโดยไม่ทบทวนผู้เรียกใช้
- fleet.js: bangkokDate(), fleetSummary() สร้าง slot จาก slice(0,10), cutoff เมื่อวาน, ปุ่มวันนี้/วันในอนาคต; ต้องใช้ operationalDay และ 9 slots ต่อวันเมื่อเลือก 3 คัน
- filters.js: month/year defaults ใช้เดือนปฏิทิน; default report month ควรใช้ operationalToday (01 ม.ค. 06:59 ยังเป็น ธ.ค.)
- dashboard-app.js (Claude LOCK): query gateway ตาม month/year; public_dashboard summary มาจาก service. ห้ามแก้โดย GPT. ต้องประสาน backend ให้ query ตาม operational range ไม่ใช่กรอง client อย่างเดียว
- export.js, notification-*, GAS checkDuplicate (Claude LOCK): ใช้ contract เดียวกัน; ไม่ปรับซ้ำคนละสูตร
## UX
หัว Calendar: "วันที่ปฏิบัติการ (07:00–06:59 น.)"; tooltip วันและช่วงเวลา; Today = operationalToday.
แต่ละช่องแสดงจำนวนการบันทึก และถ้าต้องการแสดงความครบถ้วนใช้ distinct (day, car, shift) เทียบ expected.
เลือกวัน 29 แล้วตารางรวม 29 07:00 ถึง 30 06:59; แสดงวันที่/เวลาเกิดจริงแยกจากวันที่ปฏิบัติการ.
วันปัจจุบันแสดง "กำลังดำเนินการ" ไม่ขึ้นขาดเวรทั้งวันก่อนปิดวัน; วันอนาคตไม่คิดเป็นขาด.
รายงานอีเมลประจำวันใช้เฉพาะวันปฏิบัติการก่อนหน้าที่ปิดแล้วตามกติกาเจ้าของ.
## Query / correctness
เดือน ธ.ค. = 1 ธ.ค. 07:00 ถึงก่อน 1 ม.ค. 07:00; ต้องดึงช่วงชั่วโมงแรกของเดือนถัดไป.
แนะนำให้ gateway/GAS รับช่วงเวลาแบบ half-open ตรงกัน; หาก API เดิมรับเดือนเท่านั้นและได้รับอนุมัติ อาจรวมเดือนถัดไป, normalize/dedupe ตาม record ID, กรองช่วงจริงจาก timestamps; ไม่โหลดข้อมูลข้ามสิทธิ์. Viewer summary คำนวณฝั่ง service เท่านั้น.
รักษา row schema A–AQ และ raw timestamp; ถ้าต้องเพิ่ม field ให้ version contract ไม่ดัดแปลง row เดิมจนพัง.
9 slots/day = 3 vehicles × 3 shifts ตามกติกาที่แจ้ง; duplicate records นับเป็นหลายบันทึกแต่ไม่เพิ่ม distinct coverage. Shift ไม่รู้จักแยก unresolved.
## Acceptance matrix (expected, not executed)
| Bangkok timestamp | Operational day |
|---|---|
| 2026-12-29 06:59:59 | 2026-12-28 |
| 2026-12-29 07:00:00 | 2026-12-29 |
| 2026-12-29 23:59:59 | 2026-12-29 |
| 2026-12-30 00:00:00 | 2026-12-29 |
| 2026-12-30 01:00:00 | 2026-12-29 |
| 2026-12-30 06:59:59 | 2026-12-29 |
| 2026-12-30 07:00:00 | 2026-12-30 |
| 2027-01-01 06:59:59 | 2026-12-31 |
| 2027-01-01 07:00:00 | 2027-01-01 |
| 2028-03-01 06:59:59 | 2028-02-29 |
เพิ่ม tests: invalid/date-only, duplicated car/shift, missing shift, abnormal, selected car, month/year transition, all roles, timezone client ต่างจาก Bangkok; calendar/table/fleet/export/mail ต้องตรงกัน.
ห้ามตีความ missed inspection เป็นรถเสีย; ต้องคง flag quality กับ status รถแยกกัน.
## Rollout
Claude ตรวจ timestamp และ API first; owner อนุมัติ design + owner ของไฟล์; ทำ feature branch, mock boundaries, real read-only QA เทียบเดือนข้ามปี; ตรวจผลกับ Excel/mail; merge หลังอนุมัติ.
