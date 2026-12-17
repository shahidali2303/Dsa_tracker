-- Run separately in the Supabase SQL editor after the migration.
-- All fixtures are temporary. A raised exception indicates a failed check.
begin;
select set_config('dsa90.test_a',gen_random_uuid()::text,true);
select set_config('dsa90.test_b',gen_random_uuid()::text,true);
insert into auth.users (id) values
(current_setting('dsa90.test_a')::uuid),(current_setting('dsa90.test_b')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('dsa90.test_a'),true);
insert into public.dsa90_progress(user_id,state)
values (auth.uid(),'{"v":1,"name":"test","goal":240,"day":1,"start":"2026-12-16","log":{},"problems":{},"sessions":[],"timer":null}');
do $$
declare snapshot jsonb;
begin
 select state into strict snapshot from public.dsa90_progress;
 update public.dsa90_progress set revision=gen_random_uuid() where user_id=auth.uid();
 if not found then raise exception 'Owner update failed'; end if;
 begin
   insert into public.dsa90_progress(user_id,state) values(current_setting('dsa90.test_b')::uuid,snapshot);
   raise exception 'Cross-account insert succeeded';
 exception when insufficient_privilege then null;
 end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('dsa90.test_b'),true);
do $$
begin
 if exists(select 1 from public.dsa90_progress) then raise exception 'Second account saw data'; end if;
 update public.dsa90_progress set revision=gen_random_uuid() where user_id=current_setting('dsa90.test_a')::uuid;
 if found then raise exception 'Second account edited data'; end if;
 if has_table_privilege('anon','public.dsa90_progress','SELECT') then raise exception 'Anonymous read privilege'; end if;
end $$;
rollback;
