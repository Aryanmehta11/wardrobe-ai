-- The owner's four reports, run exactly as saved, against closets small enough to count by hand.
\set ON_ERROR_STOP on
create function pg_temp.check(ok boolean, name text) returns text language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', name; end if; return 'ok: ' || name; end $$;
\t on

-- R has clothes. N signed up and never added anything.
insert into auth.users (id, email, raw_user_meta_data) values
  ('aaaaaaaa-0000-0000-0000-000000000000', 'r@example.com', '{"full_name": "R"}'), ('bbbbbbbb-0000-0000-0000-000000000000', 'n@example.com', '{}');
update public.profiles set created_at = '2027-01-01 20:00+00', last_active_at = '2027-01-05 04:30+00' where display_name = 'R';
update public.profiles set created_at = '2027-01-02 06:00+00', last_active_at = '2027-01-02 06:00+00' where display_name = '';

-- 4 pieces in the closet, 1 of them to check, and 1 removed. 3 outfits, 1 of them hidden by the removed piece. 2 ideas.
set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
insert into public.items (id, kind, main_colour, dressiness, needs_check, removed_at) values
  ('a0000000-0000-0000-0000-000000000001', 'kurti', 'mustard', 1, false, null),
  ('a0000000-0000-0000-0000-000000000002', 'kurti', 'red', 1, false, null),
  ('a0000000-0000-0000-0000-000000000003', 'palazzo', 'maroon', 1, false, null),
  ('a0000000-0000-0000-0000-000000000004', 'saree', 'red', 3, true, null),
  ('a0000000-0000-0000-0000-000000000005', 'juttis', 'gold', 1, false, now());
select public.save_outfit('a1000000-0000-0000-0000-000000000000', null, 'office', 'app', '[{"item_id": "a0000000-0000-0000-0000-000000000001", "slot": "upper"}, {"item_id": "a0000000-0000-0000-0000-000000000003", "slot": "lower"}]');
select public.save_outfit('a2000000-0000-0000-0000-000000000000', null, 'wedding', 'her', '[{"item_id": "a0000000-0000-0000-0000-000000000004", "slot": "full"}]');
select public.save_outfit('a3000000-0000-0000-0000-000000000000', null, 'festive', 'her', '[{"item_id": "a0000000-0000-0000-0000-000000000002", "slot": "upper"}, {"item_id": "a0000000-0000-0000-0000-000000000005", "slot": "footwear"}]');
insert into public.wishlist (kind, colour) values ('sharara', 'teal'), ('heels', 'gold');
-- The colour fix is not a wrong kind.
insert into public.scan_corrections (item_id, field, guessed, chosen) values
  ('a0000000-0000-0000-0000-000000000001', 'kind', 'tunic', 'kurti'), ('a0000000-0000-0000-0000-000000000002', 'kind', 'tunic', 'kurti'),
  ('a0000000-0000-0000-0000-000000000004', 'kind', 'gown', 'saree'), ('a0000000-0000-0000-0000-000000000001', 'main_colour', 'gold', 'mustard');
-- Two good scans, one of them exactly on the limit, then one slow, one failed and one by hand.
insert into public.scan_log (result, reason, seconds, created_at) values
  ('saved', null, 2, '2027-01-03 05:00+00'), ('saved', null, 5, '2027-01-03 05:01+00'),
  ('saved', null, 7.26, '2027-01-03 05:02+00'), ('failed', 'too dark', 1.5, '2027-01-03 05:03+00'), ('by hand', null, 0, '2027-01-03 20:00+00');

\set report `cat /reports/who_signed_up.sql`
create temp view who_signed_up as :report
select pg_temp.check((select array_agg(r::text) from who_signed_up r) = array[
  '(R,r@example.com,"2027-01-02 01:30","2027-01-05 10:00")',
  '("",n@example.com,"2027-01-02 11:30","2027-01-02 11:30")'], 'report: who signed up, and when they were last active');
\set report `cat /reports/closet_sizes.sql`
create temp view closet_sizes as :report
select pg_temp.check((select array_agg(r::text) from closet_sizes r) = array['(R,r@example.com,4,1,1,2,2)', '("",n@example.com,0,0,0,0,0)'], 'report: how much is in each closet');
\set report `cat /reports/wrong_guesses.sql`
create temp view wrong_guesses as :report
select pg_temp.check((select array_agg(r::text) from wrong_guesses r) = array['(tunic,kurti,2)', '(gown,saree,1)'], 'report: wrong guesses by kind');
\set report `cat /reports/problem_scans.sql`
create temp view problem_scans as :report
select pg_temp.check((select array_agg(r::text) from problem_scans r) = array[
  '("2027-01-04 01:30",r@example.com,"by hand",,0.0)',
  '("2027-01-03 10:33",r@example.com,failed,"too dark",1.5)',
  '("2027-01-03 10:32",r@example.com,saved,,7.3)'], 'report: failed or slow scans');
