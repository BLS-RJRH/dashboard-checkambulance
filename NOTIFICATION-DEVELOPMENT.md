# Notification V1.7.1 / V1.7.2 — development checkpoint
Base: production V1.7.4, 80f2d733a251a8dd7ca24d9cbbeca6064d36d1f3.
Branch: feature/v1.7.1-1.7.2-notifications.

## Included
- Apps Script-compatible pure functions for private recipient settings, daily/urgent routing,
  Bangkok calendar, trusted snapshot freshness/completeness checks, per-recipient stable event keys,
  and safe HTML/plain-text summaries. No free-form repair descriptions, names or attachments.
- Dry-run worker with lock, no mail authorization and no actual sends.
- Local test: node notification-tests.cjs (Node 24).
- No changes to current production files, database, or scheduled triggers.

## Remaining work — not deployed
1. Inspect the deployed GAS implementation and verify read-only source adapter against existing
   dashboard/maintenance/PM contracts. Reuse existing notification rules; derive stable opaque
   IDs from inspection slot, repair record ID, PM schedule ID and condition transition. Normalize
   missing dates explicitly; never represent missing/failed data as all-clear. Validate vehicle IDs.
2. Provide private durable delivery ledger (one unique claim per event and recipient, states
   claimed/sent/failed/uncertain; distinguish live and test); build expiry and explicit retry policy.
   GAS Script Properties here are an interface placeholder, not a complete live ledger.
   A crash between delivery and confirmation must be marked uncertain, not automatically resent.
3. Add authenticated Supabase settings endpoint with active Super Admin verification, forced-password
   exclusion, server-side permission checks, validation, restricted storage, audit log and RLS.
   Connect settings page and preview; do not use browser storage for real recipient addresses.
4. Add authorized Google sender account and verify effective trigger owner matches private configured
   sender. Actual sender address and recipients must never enter this public repository.
5. Propose daily time 08:00 Asia/Bangkok; urgent checks every 15 minutes (not real-time).
   Maintain existing PM thresholds and missing shift assumptions; verify with actual roster.
   Install test trigger only after review, then send one authorized test email to approved address.
6. Acceptance: test all roles, no cross-recipient leaks, no duplicate, failed/stale source handling,
   audit, sender/quota behavior, HTML in desktop/mobile Gmail, rollback and production approval.
   Enable real mail only with explicitly approved recipients and configuration.
