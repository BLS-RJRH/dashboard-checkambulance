# Notification V1.7.1 / V1.7.2 — integrated QA candidate
Base V1.7.4, feature/v1.7.1-1.7.2-notifications. Never merge before live QA.
This supersedes NotificationV172.gs development prototype; deploy NotificationWorkerV172.gs instead.
Existing GAS gateway's deployed implementation was inspected. New Edge uses its validated server
credentials, session_login/session_logout, dashboard, maintenance_list and pm_list; no GAS writes.
Existing notification-rules-v17.js had a PM schedule row positional-argument error (missing car);
the feature branch and self-contained edge bundle correct it. No source descriptions or names in email.

## Included
- notification-edge.mjs (self-contained Deno Edge Function; deploy as index.ts/JS-compatible source).
- notification-v172-schema.sql (transactional settings, revision/audit and unique recipient/event
  delivery claims; explicit revocations, RLS, service-role-only RPC, no public policies).
- notification-settings.html/.mjs (Super Admin; preview and history, no recipient browser persistence).
- NotificationWorkerV172.gs (Google Apps Script sender, private worker secret, effective owner verification,
  quota limit, dry-run default, no retry of uncertain claims).
- notification-integration-tests.mjs: run node --test notification-integration-tests.mjs.
  Eight local mock integration cases passed; mocks are NOT production services or end-to-end tests.

## QA deployment procedure
1. Use authorized Supabase project access; review schema and verify no conflicting names. Execute SQL
   in an isolated test project or explicit additive production QA migration (no existing table modifications).
   Verify RLS and direct anon/authenticated denial; invoke service RPC with stale revision and inspect audit.
2. Deploy a NEW edge function ambulance-notification-v172; do not modify the two V1.7.4 functions.
   Use existing GAS_API_URL/GAS_ADMIN_ACCESS_KEY env; configure NOTIFY_ENABLE_SEND false. Worker auth is
   app-level shared secret, dashboard uses verified user token/session & current profile. Configure edge
   JWT gateway to allow requests without JWT for worker and explicitly test rejection without worker secret;
   user endpoint still verifies Auth. Do not expose service role, GAS credential or worker secret.
3. Test actual read-only data sources through preview and actual role checks with existing test accounts.
   Preview uses unsaved form settings, never sends or claims. The preview is a full-source sample; actual
   scheduled reports are scoped per recipient. Only today's inspection alerts are urgent to avoid historical
   flood; daily includes seven fully completed dates + today. PM thresholds remain 30 days/1000 km.
4. Create a separate Apps Script project signed in as the approved sender account. Set private
   NOTIFY_EDGE_URL, NOTIFY_PUBLIC_KEY, NOTIFY_WORKER_SECRET, NOTIFY_SENDER. Keep NOTIFY_ENABLE_SEND false
   on both sides. Manual run and verify preview/no claims; authorize scopes only in user's session.
5. Get explicit approved test address; only then perform controlled real test and turn both flags back off.
   Confirm exact From, HTML/Thai mobile display, ledger status and duplicate suppression. Before production,
   review claim retention; claimed or uncertain outcomes never auto-retry. Trigger every 15 minutes after
   approval, daily eligible from configured Bangkok hour (default 08:00); not guaranteed precise timing.
6. Test settings navigation as real Super Admin, denied staff/admin/anonymous, session revoked,
   no cross-recipient data, stale/complete source cases. Verify project advisors and backout. Merge and deploy
   only after user approves. Existing production app continues unchanged until then.

## Known limits until QA
No real email sent in local tests. No schema/edge deployed or connected to actual records yet. The current
ledger intentionally retains uncertain claims instead of resending; operational review/cleanup required.
The Supabase connection returned permission errors; dashboard access read the gateway source, but does
not substitute for actual QA. No real email address, production secret, or private fleet data in these files.
