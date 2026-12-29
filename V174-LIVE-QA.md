# V1.7.4 live QA checklist
Base source: main 710c137f7b6cb3f2d18ee9e99afc233fc20ffc11.
Production: https://bls-rjrh.github.io/dashboard-checkambulance/
No production mutations. No secret or user identity in this report.
## Static code review (PASS for intended structure, not live)
- session-v15.js: remember opt-in, localStorage when checked, sessionStorage when unchecked; refresh keeps selected storage; logout clears both slots.
- dashboard-app.js menus: maintenanceLink/pmLink/notificationsLink depend on actual grants; identityLink requires password.change_self; Super Admin + users.manage shows Settings.
- permissions.js: Excel shown only Super Admin with export.xlsx; enabled requires server can_export and state.
- pilot.js: users/audit restricted to Super Admin + relevant grants, password lock gates menus.
## Live matrix — pending real account sign-ins
| Test | Expected | State |
|---|---|---|
| Guest / Viewer | No private calendar/history/Fleet or staff modules; summary only | NOT_RUN |
| Staff | only granted module links, account menu; no manage users/audit/Excel | NOT_RUN |
| Admin | only granted modules, account menu; no super-only controls/Excel | NOT_RUN |
| Super Admin | Settings only with users.manage; audit only with audit.read; Excel only with permission + server allow | NOT_RUN |
| Remember unchecked | refresh persists in same tab, independent new tab not authenticated; logout clears session | NOT_RUN |
| Remember checked | reload and independent new tab maintain session; logout clears remembered session and other remembered tabs refresh | NOT_RUN |
| Direct URL restricted modules | denied/hidden/no data per backend grant, not merely hidden menu | NOT_RUN |
For same-account tests use user-approved accounts; do not create/reset passwords or alter role, change config, export identifiable records, or log tokens. Report actual grants/visible menu by role only; do not mark pass without observed live behavior. If browser closes tabs automatically, distinguish tested new tab and reload from browser-restart persistence.
