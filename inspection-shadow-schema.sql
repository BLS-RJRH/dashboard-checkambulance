-- Applied 31 Dec 2026 through Supabase SQL Editor. DO NOT rerun on existing schema.
begin;
create schema inspection_shadow;
revoke all on schema inspection_shadow from public, anon, authenticated, service_role;
create table inspection_shadow.sync_runs (
 id uuid primary key default gen_random_uuid(),
 source_name text not null,
 started_at timestamptz not null default now(),
 completed_at timestamptz,
 status text not null default 'staging' check (status in ('staging','verified','failed')),
 expected_rows integer check (expected_rows >= 0),
 content_sha256 text check (content_sha256 ~ '^[0-9a-f]{64}$'),
 error_code text,
 check (status <> 'verified' or (completed_at is not null and expected_rows is not null and content_sha256 is not null))
);
create table inspection_shadow.inspection_rows (
 run_id uuid not null references inspection_shadow.sync_runs(id),
 row_number integer not null check (row_number >= 2),
 raw_cells jsonb not null check (jsonb_typeof(raw_cells) = 'array' and jsonb_array_length(raw_cells) = 43),
 row_sha256 text not null check (row_sha256 ~ '^[0-9a-f]{64}$'),
 operational_date date,
 vehicle_code text,
 shift_code text,
 primary key (run_id,row_number)
);
create index inspection_rows_lookup on inspection_shadow.inspection_rows (run_id, operational_date, vehicle_code, shift_code);
create table inspection_shadow.active_snapshot (
 source_name text primary key,
 run_id uuid not null unique references inspection_shadow.sync_runs(id),
 promoted_at timestamptz not null default now()
);
alter table inspection_shadow.sync_runs enable row level security;
alter table inspection_shadow.inspection_rows enable row level security;
alter table inspection_shadow.active_snapshot enable row level security;
revoke all on all tables in schema inspection_shadow from public, anon, authenticated, service_role;
comment on schema inspection_shadow is 'Isolated read-only mirror staging; Google Sheets remains authoritative. No scheduled job or API exposure.';
commit;
