-- Run separately in the SQL Editor of a development project after both migrations.
begin;
select set_config('dsa90.test_a',gen_random_uuid()::text,true);
select set_config('dsa90.test_b',gen_random_uuid()::text,true);
insert into auth.users(id) values(current_setting('dsa90.test_a')::uuid),(current_setting('dsa90.test_b')::uuid);
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('dsa90.test_a'),true);
insert into public.dsa90_progress(user_id,state) values
(auth.uid(),'{"v":1,"day":1,"start":"2026-12-16","name":"Test","goal":240,"log":{"1":{"notes":"legacy"}},"problems":{"0":{"s":3,"history":[{"s":3}]}},"sessions":[],"timer":null}');
do $$
declare oldrow jsonb:=public.dsa90_read_v3(auth.uid());
 doc jsonb:=oldrow->'state';
 rev uuid:=gen_random_uuid();
begin
 if doc#>>'{log,1,notes}' is distinct from 'legacy' then raise exception 'Legacy read failed'; end if;
 doc:=doc || '{"programs":{"scratch":{"code":"int main(){}"}}}'::jsonb;
 if public.dsa90_save_v3(auth.uid(),(oldrow->>'revision')::uuid,rev,doc) is not true then raise exception 'Migration save failed'; end if;
 if public.dsa90_save_v3(auth.uid(),(oldrow->>'revision')::uuid,gen_random_uuid(),doc) then raise exception 'Stale save allowed'; end if;
 if public.dsa90_read_v3(auth.uid())#>>'{state,programs,scratch,code}' is distinct from 'int main(){}' then raise exception 'Solution lost'; end if;
 if not exists(select from public.dsa90_study_days where data->>'notes'='legacy') then raise exception 'Day lost'; end if;
 if (select count(*) from public.dsa90_attempts)<>1 then raise exception 'Attempt lost'; end if;
 for j in 1..15 loop
 if not public.dsa90_consume_run(4) then raise exception 'Quota rejected too early'; end if;
 end loop;
 if public.dsa90_consume_run(1) then raise exception 'Quota exceeded'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('dsa90.test_b'),true);
do $$
begin
 if public.dsa90_read_v3(current_setting('dsa90.test_a')::uuid) is not null or exists(select from public.dsa90_solutions) or exists(select from public.dsa90_attempts)
 then raise exception 'Another account can read records'; end if;
 if has_table_privilege('authenticated','public.dsa90_runner_usage','UPDATE') then raise exception 'Quota write exposed'; end if;
end $$;
rollback;
