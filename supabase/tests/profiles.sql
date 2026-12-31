-- Two people, A and B. Neither may see or change the other's profile.
\set ON_ERROR_STOP on
create function pg_temp.check(ok boolean, name text) returns text language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', name; end if; return 'ok: ' || name; end $$;
create function pg_temp.refused(command text, name text) returns text language plpgsql as
  $$ begin
    execute command;
    raise exception 'FAILED: %', name using errcode = 'P0002';
  exception when insufficient_privilege then return 'ok: ' || name; end $$;
\t on

insert into auth.users (id, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000000', '{"full_name": "Person A"}'),
  ('bbbbbbbb-0000-0000-0000-000000000000', '{}');
select pg_temp.check((select count(*) from public.profiles) = 2, 'signing up creates a profile');
select pg_temp.check((select display_name from public.profiles where id::text like 'aaaa%') = 'Person A', 'the name comes from Google');
select pg_temp.check((select display_name from public.profiles where id::text like 'bbbb%') = '', 'a missing name does not block sign-up');

set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select pg_temp.check((select array_agg(display_name) from public.profiles) = array['Person A'], 'A sees only A');
with changed as (update public.profiles set display_name = 'Hacked' where id::text like 'bbbb%' returning 1)
  select pg_temp.check((select count(*) from changed) = 0, 'A cannot rename B');
with changed as (update public.profiles set display_name = 'A2', last_active_at = now() returning 1)
  select pg_temp.check((select count(*) from changed) = 1, 'A can update A');
select pg_temp.refused($$update public.profiles set id = 'cccccccc-0000-0000-0000-000000000000'$$, 'nobody can change their id');
select pg_temp.refused($$update public.profiles set created_at = now()$$, 'nobody can change their sign-up date');
select pg_temp.refused($$insert into public.profiles (id) values (gen_random_uuid())$$, 'nobody can add a profile by hand');
select pg_temp.refused($$delete from public.profiles$$, 'nobody can delete a profile from the app');

set role anon;
set request.jwt.claim.sub = '';
select pg_temp.refused('select * from public.profiles', 'signed-out people see nothing');
select pg_temp.refused('select public.create_profile()', 'the sign-up function cannot be called directly');

reset role;
select pg_temp.check((select display_name from public.profiles where id::text like 'bbbb%') = '', 'B is unchanged');
delete from auth.users where id::text like 'aaaa%';
select pg_temp.check((select count(*) from public.profiles) = 1, 'deleting the account deletes the profile');
