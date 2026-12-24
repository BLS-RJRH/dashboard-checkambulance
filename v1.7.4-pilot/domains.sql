begin;
create table public.domains (
 domain text primary key check (length(domain) between 4 and 120 and domain=lower(domain) and domain ~ '^[a-z0-9]([a-z0-9.-]*[a-z0-9])?\.[a-z]{2,}$'),
 label text not null check (length(trim(label)) between 1 and 100),
 is_active boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.domains enable row level security;
revoke all on public.domains from public, anon, authenticated, service_role;
grant select on public.domains to service_role;
insert into public.domains(domain,label) values ('rjrh.com','Ruamjairak Hospital'),('ems.com','EMS'),('er.com','Emergency Room');
alter table public.profiles add column domain text references public.domains(domain) on update restrict on delete restrict;
alter table public.profiles add column login_identifier text generated always as (username || '@' || domain) stored;
with updated as (
 update public.profiles set domain='rjrh.com' where user_id='d4449a69-8f05-41e7-8c9e-8bef7fe58598' and username='asakuratai' and role_code='super_admin' returning user_id
)
insert into public.audit_logs(action,target_type,target_id,outcome,details) select 'user.domain.assign','profile',user_id::text,'success',jsonb_build_object('source','project_owner_configuration','domain','rjrh.com') from updated;
commit;
