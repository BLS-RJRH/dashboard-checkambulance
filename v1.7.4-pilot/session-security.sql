-- Apply only to the separate V1.7.4 Supabase identity project.
begin;
alter table public.profiles add column if not exists sessions_valid_after timestamptz not null default '-infinity';
alter table public.profiles add column if not exists password_operation uuid;
-- Only the backend may validate arbitrary sessions. Existing RLS uses current_active_role.
create or replace function ambulance_private.pilot_session_valid(p_user uuid,p_session uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists (
  select 1 from public.profiles p join auth.sessions s on s.user_id=p.user_id
  where p.user_id=p_user and s.id=p_session and p.is_active
    and p.password_operation is null and s.created_at>p.sessions_valid_after
 )
$$;
revoke all on function ambulance_private.pilot_session_valid(uuid,uuid) from public,anon,authenticated;
grant usage on schema ambulance_private to service_role;
grant execute on function ambulance_private.pilot_session_valid(uuid,uuid) to service_role;
create or replace function public.ambulance_pilot_session_valid(p_user uuid,p_session uuid)
returns boolean language sql stable security invoker set search_path='' as $$
 select ambulance_private.pilot_session_valid(p_user,p_session)
$$;
revoke all on function public.ambulance_pilot_session_valid(uuid,uuid) from public,anon,authenticated;
grant execute on function public.ambulance_pilot_session_valid(uuid,uuid) to service_role;
create or replace function ambulance_private.current_active_role()
returns text language sql stable security definer set search_path='' as $$
 select p.role_code from public.profiles p
 where p.user_id=(select auth.uid()) and p.is_active and not p.must_change_password
 and (select auth.jwt()->>'is_anonymous') is distinct from 'true'
 and ambulance_private.pilot_session_valid(p.user_id, case when (select auth.jwt()->>'session_id') ~ '^[0-9a-fA-F-]{36}$' then (select auth.jwt()->>'session_id')::uuid end)
$$;
-- Atomic completion of password operation and append-only audit.
create or replace function public.ambulance_pilot_finish_password(p_target uuid,p_operation uuid,p_actor uuid,p_action text,p_must_change boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare actor_row public.profiles%rowtype;
begin
 if p_action not in ('password.change','password.reset') then raise exception 'invalid action'; end if;
 select * into strict actor_row from public.profiles where user_id=p_actor;
 update public.profiles set password_operation=null,must_change_password=p_must_change,sessions_valid_after=clock_timestamp()
 where user_id=p_target and password_operation=p_operation;
 if not found then raise exception 'operation conflict'; end if;
 insert into public.audit_logs(actor_id,actor_username,actor_role,action,target_type,target_id,outcome,details)
 values(p_actor,actor_row.username,actor_row.role_code,p_action,'profile',p_target::text,'success',
 jsonb_build_object('must_change_password',p_must_change,'prior_sessions_blocked',true));
end $$;
revoke all on function public.ambulance_pilot_finish_password(uuid,uuid,uuid,text,boolean) from public,anon,authenticated;
grant execute on function public.ambulance_pilot_finish_password(uuid,uuid,uuid,text,boolean) to service_role;
grant select on public.audit_logs to service_role;
commit;
