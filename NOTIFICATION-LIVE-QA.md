# Notification V1.7.2 — live backend QA (29 December 2026, Bangkok)
Project: RJRH-Ambulance-Management. Main GitHub production release remains V1.7.4.

- Applied additive SQL transaction for notification_v172_settings, notification_v172_config_audit,
  notification_v172_delivery, associated index, and service-only save RPC. Six existing tables were
  present before deployment. RLS enabled on all three new tables; SELECT false for anon and authenticated,
  true for service_role; initial revision 0, recipient count 0, delivery count 0.
- Deployed NEW Edge Function ambulance-notification-v172. Existing functions were not modified.
  Its exact QA source is notification-edge-qa-deployed.mjs (supersedes generic notification-edge.mjs
  for this QA deployment). Live delivery is hard-disabled in code. Legacy gateway JWT check is off
  for this function only; actual identity and permission checks remain inside the function.
  The aggregate-only QA probe requires the service role or secret key validated against the
  protected settings table; no private key value is in source.
- Unauthenticated request to QA probe refused with HTTP 401 on initial deployment.
- Authorized QA probe: HTTP 200, dry_run, date 2026-12-29, urgent 0, warn 21, info 0.
  Inspection source 21, repair source 0, PM source 0. Stored recipients 0, planned jobs 0.
- Authorized synthetic recipient QA probe: HTTP 200, simulation daily 1, urgent 0; HTML 4057 characters;
  subject "[EMS] สรุปแจ้งเตือนประจำวัน · 2026-12-29". Synthetic recipient qa@example.invalid only in memory;
  not saved. live false, deliveryClaimed 0. No actual email sent, no triggers installed.
- Interpretation: 21 warning entries arise from inspection completeness rules, not proof of
  21 vehicle failures; validate actual roster and records before operational alert rollout.

Pending: frontend QA using actual Super Admin / Admin / Staff sessions (not yet published),
real sender account authorization, deliberate approved recipient test, delivery ledger operational
review and production approval. Do not enable real send; do not merge to main just to test.
