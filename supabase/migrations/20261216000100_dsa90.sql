begin;
-- One private, versioned snapshot per Supabase Auth account.
create table public.dsa90_progress (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision uuid not null default gen_random_uuid(),
  state jsonb not null,
  updated_at timestamptz not null default now(),
  constraint valid_snapshot check (
    jsonb_typeof(state) = 'object' and
    state ?& array['v','day','start','goal','name','log','problems','sessions','timer'] and
    state->'v' = '1'::jsonb and jsonb_typeof(state->'log')='object' and
    jsonb_typeof(state->'problems')='object' and jsonb_typeof(state->'sessions')='array' and
    octet_length(state::text) <= 8388608
  )
);
alter table public.dsa90_progress enable row level security;
revoke all on public.dsa90_progress from public, anon, authenticated;
grant select, insert(user_id,state,revision), update(state,revision) on public.dsa90_progress to authenticated;
create policy own_read on public.dsa90_progress for select to authenticated
using ((select auth.uid())=user_id);
create policy own_insert on public.dsa90_progress for insert to authenticated
with check ((select auth.uid())=user_id);
create policy own_update on public.dsa90_progress for update to authenticated
using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
create function public.dsa90_stamp() returns trigger language plpgsql
set search_path='' as $$
begin
  if new.revision=old.revision then
    raise exception 'Each write requires a new revision';
  end if;
  new.updated_at=now();
  return new;
end;
$$;
revoke all on function public.dsa90_stamp() from public, anon, authenticated;
create trigger dsa90_updated before update on public.dsa90_progress
for each row execute function public.dsa90_stamp();
commit;
