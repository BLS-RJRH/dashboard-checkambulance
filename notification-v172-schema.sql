-- Isolated notification schema; run only after reviewing and obtaining staging approval.
begin;
create table public.notification_v172_settings (
 id smallint primary key check(id=1),
 revision bigint not null default 0 check(revision>=0),
 settings jsonb not null default '{"dailyHour":8,"recipients":[]}'::jsonb,
 updated_at timestamptz not null default now()
);
insert into public.notification_v172_settings(id) values(1);
create table public.notification_v172_config_audit (
 id bigint generated always as identity primary key,
 actor_id uuid not null,
 revision bigint not null unique,
 occurred_at timestamptz not null default now(),
 recipient_count integer not null check(recipient_count between 0 and 30)
);
create table public.notification_v172_delivery (
 dedupe_key text primary key check(dedupe_key ~ '^[a-f0-9]{64}$'),
 claim_id uuid not null unique,
 recipient text not null check(length(recipient) between 3 and 254),
 kind text not null check(kind in ('daily','urgent')),
 status text not null check(status in ('claimed','sent','failed','uncertain')),
 created_at timestamptz not null default now(),
 finished_at timestamptz,
 check((status='claimed')=(finished_at is null))
);
create index notification_v172_delivery_created_idx on public.notification_v172_delivery(created_at desc);
alter table public.notification_v172_settings enable row level security;
alter table public.notification_v172_config_audit enable row level security;
alter table public.notification_v172_delivery enable row level security;
revoke all on public.notification_v172_settings,public.notification_v172_config_audit,public.notification_v172_delivery from public,anon,authenticated;
revoke all on sequence public.notification_v172_config_audit_id_seq from public,anon,authenticated;
grant select,update on public.notification_v172_settings to service_role;
grant select,insert on public.notification_v172_config_audit to service_role;
grant usage,select on sequence public.notification_v172_config_audit_id_seq to service_role;
grant select,insert,update on public.notification_v172_delivery to service_role;
-- No anon/authenticated policies or grants; service-role access only from verified backend.
create function public.notification_v172_save(p_revision bigint,p_settings jsonb,p_actor uuid)
returns boolean language plpgsql security invoker set search_path='' as $$
declare next_revision bigint;
begin
 if p_actor is null or jsonb_typeof(p_settings->'recipients') is distinct from 'array'
    or jsonb_array_length(p_settings->'recipients')>30 then
   raise exception 'invalid settings';
 end if;
 update public.notification_v172_settings
 set settings=p_settings,revision=revision+1,updated_at=now()
 where id=1 and revision=p_revision returning revision into next_revision;
 if next_revision is null then return false; end if;
 insert into public.notification_v172_config_audit(actor_id,revision,recipient_count)
 values(p_actor,next_revision,jsonb_array_length(p_settings->'recipients'));
 return true;
end;
$$;
revoke all on function public.notification_v172_save(bigint,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.notification_v172_save(bigint,jsonb,uuid) to service_role;
commit;
