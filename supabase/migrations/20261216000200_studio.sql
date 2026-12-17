-- Run after 20261216000100_dsa90.sql. Existing plans remain readable until the next save.
begin;

-- Prevent an older client clearing the new fields after the first v3 save.
create or replace function public.dsa90_stamp() returns trigger language plpgsql
set search_path='' as $$
begin
 if new.revision=old.revision then raise exception 'Each write requires a new revision'; end if;
 if old.state->>'studio_version'='3' and (new.state->>'studio_version') is distinct from '3'
 then raise exception 'Please upgrade this DSA90 client'; end if;
 new.updated_at=now();
 return new;
end $$;

create table public.dsa90_custom_tasks (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(), title text generated always as (data->>'name') stored,
 primary key(user_id,item_key)
);
alter table public.dsa90_custom_tasks enable row level security;
revoke all on public.dsa90_custom_tasks from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_custom_tasks to authenticated;
create policy account_only on public.dsa90_custom_tasks for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_solutions (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(), title text generated always as (data->>'title') stored,
 primary key(user_id,item_key)
);
alter table public.dsa90_solutions enable row level security;
revoke all on public.dsa90_solutions from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_solutions to authenticated;
create policy account_only on public.dsa90_solutions for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_lesson_checks (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(),
 primary key(user_id,item_key)
);
alter table public.dsa90_lesson_checks enable row level security;
revoke all on public.dsa90_lesson_checks from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_lesson_checks to authenticated;
create policy account_only on public.dsa90_lesson_checks for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_assessments (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(), started bigint generated always as ((data->>'started')::bigint) stored,
 primary key(user_id,item_key)
);
alter table public.dsa90_assessments enable row level security;
revoke all on public.dsa90_assessments from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_assessments to authenticated;
create policy account_only on public.dsa90_assessments for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_mistakes (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(), task_id bigint generated always as ((data->>'task')::bigint) stored,
 primary key(user_id,item_key)
);
alter table public.dsa90_mistakes enable row level security;
revoke all on public.dsa90_mistakes from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_mistakes to authenticated;
create policy account_only on public.dsa90_mistakes for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_study_days (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(),
 primary key(user_id,item_key)
);
alter table public.dsa90_study_days enable row level security;
revoke all on public.dsa90_study_days from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_study_days to authenticated;
create policy account_only on public.dsa90_study_days for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create table public.dsa90_practice (
 user_id uuid not null references public.dsa90_progress(user_id) on delete cascade,
 item_key text not null check(length(item_key) between 1 and 100),
 data jsonb not null check(jsonb_typeof(data)='object' and octet_length(data::text)<=2097152),
 updated_at timestamptz not null default now(), due_on text generated always as (data->>'due') stored, outcome smallint generated always as ((data->>'s')::smallint) stored,
 primary key(user_id,item_key)
);
alter table public.dsa90_practice enable row level security;
revoke all on public.dsa90_practice from public, anon, authenticated;
grant select,insert,update,delete on public.dsa90_practice to authenticated;
create policy account_only on public.dsa90_practice for all to authenticated using ((select auth.uid())=user_id)
 with check ((select auth.uid())=user_id);

create index dsa90_due on public.dsa90_practice(user_id,due_on) where due_on is not null;
create index dsa90_mistake_task on public.dsa90_mistakes(user_id,task_id);
create index dsa90_rounds on public.dsa90_assessments(user_id,started);
create view public.dsa90_attempts with (security_invoker=true) as
 select p.user_id,p.item_key as task_id,a.attempt->>'id' as attempt_id,
 a.attempt->>'date' as attempted_on,a.attempt->>'s' as result,a.attempt->>'minutes' as minutes,
 a.attempt->>'confidence' as confidence,a.attempt->>'review' as review
 from public.dsa90_practice p cross join lateral jsonb_array_elements(p.data->'history') a(attempt);
create view public.dsa90_sessions with (security_invoker=true) as
 select p.user_id,a.entry->>'id' as session_id,a.entry->>'date' as studied_on,
 a.entry->>'d' as day_number,a.entry->>'sec' as seconds,a.entry->>'memo' as memo
 from public.dsa90_progress p cross join lateral jsonb_array_elements(p.state->'sessions') a(entry);
revoke all on public.dsa90_attempts, public.dsa90_sessions from public,anon,authenticated;
grant select on public.dsa90_attempts, public.dsa90_sessions to authenticated;

create function public.dsa90_read_v3(owner_id uuid) returns jsonb
language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('revision',p.revision,'state',p.state || jsonb_build_object(
'custom',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_custom_tasks where user_id=owner_id),p.state->'custom','{}'::jsonb),
'programs',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_solutions where user_id=owner_id),p.state->'programs','{}'::jsonb),
'checks',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_lesson_checks where user_id=owner_id),p.state->'checks','{}'::jsonb),
'exams',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_assessments where user_id=owner_id),p.state->'exams','{}'::jsonb),
'mistakes',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_mistakes where user_id=owner_id),p.state->'mistakes','{}'::jsonb),
'log',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_study_days where user_id=owner_id),p.state->'log','{}'::jsonb),
'problems',coalesce((select jsonb_object_agg(item_key,data) from public.dsa90_practice where user_id=owner_id),p.state->'problems','{}'::jsonb)
 )) from public.dsa90_progress p where p.user_id=owner_id and owner_id=auth.uid()
$$;

create function public.dsa90_save_v3(owner_id uuid, expected_revision uuid, next_revision uuid, document jsonb)
returns boolean language plpgsql security invoker set search_path='' as $$
declare core jsonb;
begin
 if auth.uid() is null or auth.uid() is distinct from owner_id then raise exception 'Sign in to save'; end if;
 if not (document ?& array['custom','checks','log','problems','programs','mistakes','exams']) then raise exception 'Incomplete study document'; end if;
 core := (document - array['programs','custom','checks','mistakes','exams','log','problems']) || '{"studio_version":3,"log":{},"problems":{}}'::jsonb;
 if expected_revision is null then
   insert into public.dsa90_progress(user_id,state,revision) values(owner_id,core,next_revision)
    on conflict(user_id) do nothing;
 else
   update public.dsa90_progress set state=core,revision=next_revision
    where user_id=owner_id and revision=expected_revision;
 end if;
 if not found then return false; end if;
 -- The version check above locks this user's core row until all child writes commit.

 delete from public.dsa90_custom_tasks where user_id=owner_id and not (coalesce(document->'custom','{}'::jsonb) ? item_key);
 insert into public.dsa90_custom_tasks as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'custom','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_solutions where user_id=owner_id and not (coalesce(document->'programs','{}'::jsonb) ? item_key);
 insert into public.dsa90_solutions as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'programs','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_lesson_checks where user_id=owner_id and not (coalesce(document->'checks','{}'::jsonb) ? item_key);
 insert into public.dsa90_lesson_checks as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'checks','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_assessments where user_id=owner_id and not (coalesce(document->'exams','{}'::jsonb) ? item_key);
 insert into public.dsa90_assessments as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'exams','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_mistakes where user_id=owner_id and not (coalesce(document->'mistakes','{}'::jsonb) ? item_key);
 insert into public.dsa90_mistakes as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'mistakes','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_study_days where user_id=owner_id and not (coalesce(document->'log','{}'::jsonb) ? item_key);
 insert into public.dsa90_study_days as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'log','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;

 delete from public.dsa90_practice where user_id=owner_id and not (coalesce(document->'problems','{}'::jsonb) ? item_key);
 insert into public.dsa90_practice as dst(user_id,item_key,data)
 select owner_id,key,value from jsonb_each(coalesce(document->'problems','{}'::jsonb))
 on conflict(user_id,item_key) do update set data=excluded.data,updated_at=now()
 where dst.data is distinct from excluded.data;
 return true;
end $$;
revoke execute on function public.dsa90_save_v3(uuid,uuid,uuid,jsonb), public.dsa90_read_v3(uuid) from public,anon;
grant execute on function public.dsa90_save_v3(uuid,uuid,uuid,jsonb), public.dsa90_read_v3(uuid) to authenticated;

-- A private quota row cannot be reset by an API client.
create table public.dsa90_runner_usage(
 user_id uuid primary key references auth.users(id) on delete cascade,
 window_start timestamptz not null, used int not null
);
alter table public.dsa90_runner_usage enable row level security;
revoke all on public.dsa90_runner_usage from public,anon,authenticated;
create function public.dsa90_consume_run(units integer) returns boolean language plpgsql
 security definer set search_path='' as $$
declare stamp timestamptz:=date_trunc('hour',now());
begin
 if auth.uid() is null or units is null or units not between 1 and 4 then return false; end if;
 insert into public.dsa90_runner_usage as u(user_id,window_start,used)
 values(auth.uid(),stamp,units) on conflict(user_id) do update
 set window_start=stamp,used=case when u.window_start=stamp then u.used+units else units end
 where u.window_start<>stamp or u.used+units<=60;
 return found;
end $$;
revoke execute on function public.dsa90_consume_run(integer) from public,anon;
grant execute on function public.dsa90_consume_run(integer) to authenticated;
commit;
