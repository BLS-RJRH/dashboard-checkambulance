# Ambulance Fleet Management — Roadmap
Updated 2026-12-25 • EMS, Ruamjairak Hospital

| Version | Scope | Status |
|---|---|---|
| V1.5 | Maintenance Management (repair tickets, attachments, roles) | Production |
| V1.6 | Preventive Maintenance (vehicles, schedules, service history) | Admin pilot |
| V1.7.0 | In-app Notification Center, using existing role-checked read APIs | Admin pilot candidate |
| V1.7.1 | Scheduled GAS trigger, notification persistence, deduplication, settings and history | Planned |
| V1.7.2 | Email notifications, authorized recipient configuration and delivery history | Planned |
| V1.7.3 | LINE Official Account via Messaging API, recipient/channel consent and delivery history | Planned |
| V1.8 | Fleet Analytics | Planned |
| V1.9 | Executive Dashboard | Planned |
| V2.0 | Integrated Ambulance Fleet Management | Planned |

## V1.7.0 scope
- Read-only, on page open/manual refresh; no background delivery, no new GAS deployment, no new database and no writes. Existing APIs enforce their existing roles; PM status/list are Admin-only server-side gates for the new page. The dashboard navigation remains hidden until Admin and PM authorization are both verified.
- Inspections: last seven complete Bangkok calendar days plus today. Missing shift candidates for complete days only, based on reporting assumption 3 vehicles × 3 shifts/day (not a duty roster); abnormal results grouped by date/car/shift.
- Repair: current submitted/in-progress tickets, prioritization, age ≥7 calendar days; completed tickets in the same 8-day window.
- PM: existing due date/mileage calculation, missing inputs, explicit vehicle status. Inspection/PM flags are not operational clearance.
- Source status shown independently; failed sources do not count as all clear. No local storage of notification contents.
- Tax/compulsory insurance/insurance expiry alerts deferred until validated expiry-date fields are added; do not fabricate expiry data.
- Maintain existing Viewer features unchanged. Do not expose new functionality to Viewer until owner explicitly authorizes.
- V1.7.1+ require design and testing of server-side admin checks, private data and authorized channel recipients before sending. No external notifications yet.
