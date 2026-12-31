# V1.9 Executive Dashboard — prototype (31 Dec 2569)

Branch work/executive-v19, base main d054cac. No deploy. Demo data only.

## Preview
Open executive-preview.html locally in a modern browser (standalone file, no internet). 
For development, serve this folder using a local HTTP server and use executive.html, which imports executive-kpi.mjs.
The standalone preview embeds the exact same core module. Regenerate after any change. 
Run node --test executive*.test.mjs. The preview smoke test uses a DOM stub; it is not a browser layout/accessibility verification.

## Implementation and constraints
- Calendar date in A + shift in C; no subtract-seven-hour rollover. Unique vehicle/day/shift, completed calendar days only, no roster-based deduction. Date parser handles Bangkok naive timestamps and explicit offsets. Invalid selected date/shift is unavailable; source unavailable is not zero.
- Repairs: cohort opened during selected month, closed as of snapshot; exclude delete_pending, count current backlog separately, mean hours only for valid completed_at. Current backlog is not a historical measure. Actual adapter must verify pagination/completeness and normalize car_id, repair_id, created_at, completed_at, status. No reporter, description, attachment or assigned_to in the response.
- PM: current snapshot, normalized scheduleStatus result from existing pm-calc.js. Actual adapter must check latest mileage source and schedule schema. Unknown is separate.
- Prototype filters mock vehicles and months; trend has six months of synthetic inspections, twelve-month view marks unavailable months. Print opens system dialog. Registry active count is illustrative, not operational clearance.

## Next stage (not implemented)
1. Take baton via central HANDOFF. Confirm owner acceptance of the mock layout, definition of registry status and Super Admin only. Check current deployed gateway and underlying sources read-only; confirm actual field/date formats, limits, pagination, car registry availability and repair/PM schema. Do not export raw personal rows.
2. Build server-side aggregation with verified auth and explicit executive.read grant (Super Admin only initially). Do not trust frontend role or user-supplied role. Deny unauthenticated, staff, admin, viewer and direct URL access both server/frontend. No new real permissions until owner approves. No raw details or credentials returned. Use separate source availability and timestamp; fail closed on invalid/partial coverage; aggregate only after validation. Validate month and car; no data write endpoints. 
3. Compare read-only aggregate with Excel and PM/maintenance totals, verify unit tests and integration in isolated QA, test browser mobile/desktop, filter, print, empty/partial/duplicate states and regression. Confirm source freshness and exact permission boundary.
4. Ask explicit approval prior to main merge, any real permissions/Supabase/Apps Script changes, or production deployment.
