-- Two people, A and B. Neither may see, change or borrow the other's outfits, dislikes, worn dates or wishlist.
\set ON_ERROR_STOP on
create function pg_temp.check(ok boolean, name text) returns text language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', name; end if; return 'ok: ' || name; end $$;
-- Must fail for the expected reason: 42501 not allowed, 23503 not hers, 23505 already there, 23514 bad value, P0001 our own message.
create function pg_temp.refused(command text, reason text, name text) returns text language plpgsql as
  $$ begin
    execute command;
    raise exception 'it was allowed' using errcode = 'P0002';
  exception when others then
    if sqlstate = reason then return 'ok: ' || name; end if;
    raise exception 'FAILED: % (% %)', name, sqlstate, sqlerrm;
  end $$;
-- How many rows each table holds for one person. Finds tables by itself, so a new one can't be forgotten.
create function pg_temp.rows_of(person uuid) returns table (name text, held bigint) language plpgsql as
  $$ begin
    for name in select c.table_name from information_schema.columns c where c.table_schema = 'public' and c.column_name = 'user_id' loop
      execute format('select count(*) from public.%I where user_id = $1', name) into held using person;
      return next;
    end loop;
    name := 'profiles';
    select count(*) into held from public.profiles where id = person;
    return next;
  end $$;
\t on

insert into auth.users (id) values ('aaaaaaaa-0000-0000-0000-000000000000'), ('bbbbbbbb-0000-0000-0000-000000000000');

-- B has one of everything.
set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000000';
insert into public.items (id, kind, main_colour, dressiness) values
  ('b0000000-0000-0000-0000-000000000001', 'kurti', 'red', 1), ('b0000000-0000-0000-0000-000000000002', 'palazzo', 'white', 1);
select public.save_outfit('b1000000-0000-0000-0000-000000000000', 'B''s outfit', 'office', 'app',
  '[{"item_id": "b0000000-0000-0000-0000-000000000001", "slot": "upper"}, {"item_id": "b0000000-0000-0000-0000-000000000002", "slot": "lower"}]');
insert into public.worn_log (outfit_id, worn_on, occasion) values ('b1000000-0000-0000-0000-000000000000', '2027-01-01', 'office');
insert into public.disliked_pairs (item_a, item_b, occasion) values ('b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'festive');
insert into public.wishlist (kind, colour) values ('sharara', 'teal');
insert into public.scan_corrections (item_id, field, guessed, chosen) values ('b0000000-0000-0000-0000-000000000001', 'kind', 'tunic', 'kurti');
insert into public.scan_log (result) values ('saved');
insert into storage.objects (bucket_id, name) values ('clothes', 'bbbbbbbb-0000-0000-0000-000000000000/b1.webp');

set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
insert into public.items (id, kind, main_colour, dressiness) values
  ('a0000000-0000-0000-0000-000000000001', 'kurti', 'mustard', 1), ('a0000000-0000-0000-0000-000000000002', 'palazzo', 'maroon', 1),
  ('a0000000-0000-0000-0000-000000000003', 'juttis', 'gold', 1), ('a0000000-0000-0000-0000-000000000004', 'jeans', 'denim', 1);

-- B9
select pg_temp.check((select count(*) from public.outfits) = 0, 'B9 A does not see B''s outfits');
select pg_temp.check((select count(*) from public.outfit_items) = 0, 'B9 A does not see what is in them');
select pg_temp.check((select count(*) from public.disliked_pairs) = 0, 'B9 A does not see B''s dislikes');
select pg_temp.check((select count(*) from public.worn_log) = 0, 'B9 A does not see B''s worn dates');
with changed as (update public.outfits set is_favourite = true returning 1)
  select pg_temp.check((select count(*) from changed) = 0, 'B9 A cannot change B''s outfits');
with gone as (delete from public.outfits returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'B9 A cannot delete B''s outfits');
with gone as (delete from public.outfit_items returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'B9 A cannot empty B''s outfits');
with gone as (delete from public.worn_log returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'B9 A cannot delete B''s worn dates');

-- Saving an outfit, twice, then with other pieces
select public.save_outfit('a1000000-0000-0000-0000-000000000000', null, 'office', 'app',
  '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "upper"}, {"item_id": "a0000000-0000-0000-0000-000000000002", "slot": "lower"}]');
update public.outfits set is_favourite = true;
select public.save_outfit('a1000000-0000-0000-0000-000000000000', 'Diwali', 'festive', 'her',
  '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "upper"}, {"item_id": "a0000000-0000-0000-0000-000000000003", "slot": "footwear"}]')
  from generate_series(1, 2);
select pg_temp.check((select array_agg((name, occasion, made_by, is_favourite)::text) from public.outfits) = array['(Diwali,festive,her,t)'], 'saving again replaces the outfit and keeps its heart');
select pg_temp.check((select array_agg(slot order by slot) from public.outfit_items) = array['footwear', 'upper'], 'saving again replaces its pieces');
select pg_temp.refused($$select public.save_outfit('a1000000-0000-0000-0000-000000000000', 'Lost', 'office', 'app', '[]')$$, 'P0001', 'an outfit needs at least one piece');
select pg_temp.refused($$select public.save_outfit('a1000000-0000-0000-0000-000000000000', 'Lost', 'office', 'app',
  '[{"item_id": "a0000000-0000-0000-0000-000000000002", "slot": "lower"}, {"item_id": "a0000000-0000-0000-0000-000000000004", "slot": "lower"}]')$$, '23505', 'an outfit has one piece in each place');
select pg_temp.refused($$select public.save_outfit(gen_random_uuid(), null, 'office', 'app', '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "hat"}]')$$, '23514', 'only known places in an outfit');
select pg_temp.refused($$select public.save_outfit(gen_random_uuid(), null, 'office', 'robot', '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "upper"}]')$$, '23514', 'an outfit is made by the app or by her');
select pg_temp.check((select array_agg(name) from public.outfits) = array['Diwali'] and (select count(*) from public.outfit_items) = 2, 'a failed save leaves the old outfit whole');

-- A6
select pg_temp.refused($$select public.save_outfit('a2000000-0000-0000-0000-000000000000', null, 'office', 'her', '[{"item_id": "b0000000-0000-0000-0000-000000000001", "slot": "upper"}]')$$, '23503', 'A6 A cannot put B''s piece in an outfit');
select pg_temp.check((select count(*) from public.outfits) = 1, 'A6 and no empty outfit is left behind');
select pg_temp.refused($$insert into public.outfit_items (outfit_id, item_id, slot) values ('a1000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'lower')$$, '23503', 'A6 nor by adding it directly');
select pg_temp.refused($$insert into public.outfit_items (outfit_id, item_id, slot) values ('b1000000-0000-0000-0000-000000000000', 'a0000000-0000-0000-0000-000000000003', 'footwear')$$, '23503', 'A6 A cannot add to B''s outfit');
select pg_temp.refused($$insert into public.outfit_items (user_id, outfit_id, item_id, slot) values ('bbbbbbbb-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'full')$$, '42501', 'A6 nor by signing it as B');
select pg_temp.refused($$select public.save_outfit('b1000000-0000-0000-0000-000000000000', 'Hacked', 'office', 'her', '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "upper"}]')$$, '42501', 'A6 A cannot save over B''s outfit');
select pg_temp.refused($$insert into public.outfits (user_id, occasion, made_by) values ('bbbbbbbb-0000-0000-0000-000000000000', 'office', 'her')$$, '42501', 'A cannot add an outfit for B');
select pg_temp.refused($$update public.outfits set user_id = 'bbbbbbbb-0000-0000-0000-000000000000'$$, '42501', 'A cannot give her outfit to B');
select pg_temp.refused($$update public.outfits set created_at = now()$$, '42501', 'nobody can change when an outfit was made');
select pg_temp.refused($$insert into public.worn_log (outfit_id, worn_on, occasion) values ('b1000000-0000-0000-0000-000000000000', '2027-01-02', 'office')$$, '23503', 'A cannot mark B''s outfit as worn');
select pg_temp.refused($$insert into public.worn_log (user_id, outfit_id, worn_on, occasion) values ('bbbbbbbb-0000-0000-0000-000000000000', 'b1000000-0000-0000-0000-000000000000', '2027-01-02', 'office')$$, '42501', 'nor by signing it as B');
select pg_temp.refused($$insert into public.disliked_pairs (item_a, item_b, occasion) values ('a0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000001', 'office')$$, '23503', 'A cannot dislike a pair with B''s piece second');
insert into public.items (id, kind, main_colour, dressiness) values ('c0000000-0000-0000-0000-000000000001', 'heels', 'gold', 2); -- sorts after B's
select pg_temp.refused($$insert into public.disliked_pairs (item_a, item_b, occasion) values ('b0000000-0000-0000-0000-000000000001', 'c0000000-0000-0000-0000-000000000001', 'office')$$, '23503', 'nor first');
delete from public.items where kind = 'heels';
select pg_temp.refused($$insert into public.disliked_pairs (user_id, item_a, item_b, occasion) values ('bbbbbbbb-0000-0000-0000-000000000000', 'b0000000-0000-0000-0000-000000000001', 'b0000000-0000-0000-0000-000000000002', 'office')$$, '42501', 'A cannot dislike a pair for B');

-- M25
insert into public.worn_log (outfit_id, worn_on, occasion) values ('a1000000-0000-0000-0000-000000000000', '2027-01-01', 'festive');
insert into public.worn_log (outfit_id, worn_on, occasion) values ('a1000000-0000-0000-0000-000000000000', '2027-01-01', 'festive') on conflict (outfit_id, worn_on) do nothing;
select pg_temp.check((select count(*) from public.worn_log) = 1, 'M25 tapping Wear it today twice saves it once');
select pg_temp.refused($$insert into public.worn_log (outfit_id, worn_on, occasion) values ('a1000000-0000-0000-0000-000000000000', '2027-01-01', 'office')$$, '23505', 'M25 one date a day, whatever the mood');
insert into public.worn_log (outfit_id, worn_on, occasion) values ('a1000000-0000-0000-0000-000000000000', '2027-01-02', 'festive');
select pg_temp.check((select array_agg(worn_on::text order by worn_on) from public.worn_log) = array['2027-01-01', '2027-01-02'], 'M25 the next day counts again');

-- M28
insert into public.disliked_pairs (item_a, item_b, occasion) values
  ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'office'),
  ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'festive');
select pg_temp.refused($$insert into public.disliked_pairs (item_a, item_b, occasion) values ('a0000000-0000-0000-0000-000000000001', 'a0000000-0000-0000-0000-000000000002', 'office')$$, '23505', 'M28 a disliked pair is kept once for each mood');
select pg_temp.refused($$insert into public.disliked_pairs (item_a, item_b, occasion) values ('a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000001', 'casual')$$, '23514', 'M28 and only one way round');

-- B10
insert into public.wishlist (kind, colour, matched_item_id) values ('sharara', 'teal', 'a0000000-0000-0000-0000-000000000001');
insert into public.wishlist (kind, colour, matched_item_id) values ('sharara', 'teal', 'a0000000-0000-0000-0000-000000000004') on conflict (user_id, kind, colour) do nothing;
select pg_temp.check((select count(*) from public.wishlist) = 1, 'B10 the same idea from two pieces is kept once, and A does not see B''s');
with gone as (delete from public.wishlist where user_id::text like 'bbbb%' returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'B10 A cannot delete B''s ideas');
select pg_temp.refused($$insert into public.wishlist (user_id, kind, colour) values ('bbbbbbbb-0000-0000-0000-000000000000', 'gown', 'red')$$, '42501', 'B10 A cannot add to B''s wishlist');
select pg_temp.refused($$insert into public.wishlist (kind, colour, matched_item_id) values ('gown', 'red', 'b0000000-0000-0000-0000-000000000001')$$, '23503', 'B10 an idea cannot point at B''s piece');

-- B6: the kurti went 31 days ago, the jeans 29 days ago. The first outfit uses the kurti, the second does not.
select public.save_outfit('a3000000-0000-0000-0000-000000000000', 'Weekend', 'casual', 'her', '[{"item_id": "a0000000-0000-0000-0000-000000000004", "slot": "lower"}, {"item_id": "a0000000-0000-0000-0000-000000000003", "slot": "footwear"}]');
update public.items set removed_at = now() - interval '31 days' where kind = 'kurti';
update public.items set removed_at = now() - interval '29 days' where kind = 'jeans';
select pg_temp.check((select count(*) from public.outfits) = 2, 'B6 removing a piece keeps its outfits, so Undo works');
delete from public.items where removed_at < now() - interval '30 days';
select pg_temp.check((select array_agg(kind order by kind) from public.items) = array['jeans', 'juttis', 'palazzo'], 'B6 only the old removal goes');
select pg_temp.check((select array_agg(name) from public.outfits) = array['Weekend'], 'B6 the whole outfit goes with its piece, and other outfits stay');
select pg_temp.check((select count(*) from public.outfit_items) = 2 and (select count(*) from public.worn_log) = 0, 'B6 with its pieces list and worn dates');
select pg_temp.check((select count(*) from public.disliked_pairs) = 0, 'B6 and dislikes of that piece');
select pg_temp.check((select matched_item_id is null and user_id = auth.uid() from public.wishlist), 'B6 an idea to buy stays without its piece');
delete from public.outfits;
select pg_temp.check((select count(*) from public.items) = 3 and (select count(*) from public.outfit_items) = 0, 'O1 deleting an outfit keeps the clothes');

-- Signed out
set role anon;
set request.jwt.claim.sub = '';
select pg_temp.refused('select * from public.' || t, '42501', 'signed-out people cannot open ' || t)
  from unnest(array['outfits', 'outfit_items', 'disliked_pairs', 'worn_log', 'wishlist']) t;
select pg_temp.refused($$select public.save_outfit(gen_random_uuid(), null, 'office', 'app', '[]')$$, '42501', 'signed-out people cannot save an outfit');
select pg_temp.refused('select public.delete_my_account()', '42501', 'signed-out people cannot delete an account');
set role authenticated;
select pg_temp.refused('select public.delete_my_account()', 'P0001', 'a session with nobody in it cannot delete an account');
reset role;
select pg_temp.check((select count(*) from auth.users) = 2, 'both accounts are still there');
select pg_temp.check((select bool_and(relrowsecurity) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r'), 'every table has its privacy rules switched on');
select pg_temp.check((select count(*) = 8 and bool_and(confdeltype = 'c') from pg_constraint where connamespace = 'public'::regnamespace and confrelid = 'auth.users'::regclass and conrelid <> 'public.profiles'::regclass), 'every table empties itself when an account goes');
select pg_temp.check((select not bool_or(has_function_privilege('anon', oid, 'execute')) from pg_proc where pronamespace = 'public'::regnamespace), 'signed-out people can run no function at all');
select pg_temp.check((select array_agg(proname::text order by proname) from pg_proc where pronamespace = 'public'::regnamespace and prosecdef) = array['create_profile', 'delete_my_account'], 'only two functions run with extra power');
select pg_temp.check((select bool_and(proconfig is not distinct from array['search_path=""']) from pg_proc where pronamespace = 'public'::regnamespace), 'no function can be tricked into using a look-alike table');

-- A7: A has a row in every table and a photo, then deletes her account.
set role authenticated;
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
select public.save_outfit('a4000000-0000-0000-0000-000000000000', null, 'casual', 'her', '[{"item_id": "a0000000-0000-0000-0000-000000000002", "slot": "lower"}]');
insert into public.worn_log (outfit_id, worn_on, occasion) values ('a4000000-0000-0000-0000-000000000000', '2027-01-03', 'casual');
insert into public.disliked_pairs (item_a, item_b, occasion) values ('a0000000-0000-0000-0000-000000000002', 'a0000000-0000-0000-0000-000000000003', 'office');
insert into public.scan_corrections (item_id, field, guessed, chosen) values ('a0000000-0000-0000-0000-000000000002', 'kind', 'skirt', 'palazzo');
insert into public.scan_log (result) values ('saved');
insert into storage.objects (bucket_id, name) values ('clothes', 'aaaaaaaa-0000-0000-0000-000000000000/a2.webp');
reset role;
select pg_temp.check((select count(*) = 9 and min(held) > 0 from pg_temp.rows_of('aaaaaaaa-0000-0000-0000-000000000000')), 'A7 A starts with rows in all nine tables');
create temp table b_before as select * from pg_temp.rows_of('bbbbbbbb-0000-0000-0000-000000000000');
set role authenticated;
delete from storage.objects where bucket_id = 'clothes'; -- the app does this first, through the storage API
select public.delete_my_account();
-- Her other phone may stay signed in for an hour. A photo it sends now could never be removed.
select pg_temp.refused($$insert into storage.objects (bucket_id, name) values ('clothes', 'aaaaaaaa-0000-0000-0000-000000000000/late.webp')$$, '42501', 'A7 nothing can be added to a deleted account''s folder');
reset role;
select pg_temp.check((select max(held) from pg_temp.rows_of('aaaaaaaa-0000-0000-0000-000000000000')) = 0, 'A7 every row is gone');
select pg_temp.check((select array_agg(id::text) from auth.users) = array['bbbbbbbb-0000-0000-0000-000000000000'], 'A7 her sign-in is gone, and only hers');
select pg_temp.check((select array_agg(name) from storage.objects) = array['bbbbbbbb-0000-0000-0000-000000000000/b1.webp'], 'A7 her photos are gone, and only hers');
select pg_temp.check((select min(held) from b_before) > 0 and not exists (select * from b_before except select * from pg_temp.rows_of('bbbbbbbb-0000-0000-0000-000000000000')), 'A7 B still has everything');
select pg_temp.check((select name from public.outfits) = 'B''s outfit' and not (select is_favourite from public.outfits), 'B''s outfit was never touched');
