-- Two people, A and B. Neither may see or change the other's clothes, corrections or photos.
\set ON_ERROR_STOP on
create function pg_temp.check(ok boolean, name text) returns text language plpgsql as
  $$ begin if ok is not true then raise exception 'FAILED: %', name; end if; return 'ok: ' || name; end $$;
create function pg_temp.refused(command text, name text) returns text language plpgsql as
  $$ begin
    execute command;
    raise exception 'FAILED: %', name using errcode = 'P0002';
  exception when insufficient_privilege or check_violation or foreign_key_violation then return 'ok: ' || name; end $$;
\t on

insert into auth.users (id) values ('aaaaaaaa-0000-0000-0000-000000000000'), ('bbbbbbbb-0000-0000-0000-000000000000');

set role authenticated;
set request.jwt.claim.sub = 'bbbbbbbb-0000-0000-0000-000000000000';
insert into public.items (id, kind, main_colour, dressiness, occasions, photo_path) values
  ('b0000000-0000-0000-0000-000000000000', 'saree', 'red', 3, '{wedding}', 'bbbbbbbb-0000-0000-0000-000000000000/b0.webp');
insert into storage.objects (bucket_id, name) values ('clothes', 'bbbbbbbb-0000-0000-0000-000000000000/b0.webp');
insert into public.scan_corrections (item_id, field, guessed, chosen) values ('b0000000-0000-0000-0000-000000000000', 'kind', 'gown', 'saree');
insert into public.scan_log (result, seconds) values ('saved', 2.5);

set request.jwt.claim.sub = 'aaaaaaaa-0000-0000-0000-000000000000';
insert into public.items (id, kind, main_colour, dressiness, occasions) values ('a0000000-0000-0000-0000-000000000000', 'kurti', 'mustard', 1, '{casual,festive}');
insert into storage.objects (bucket_id, name) values ('clothes', 'aaaaaaaa-0000-0000-0000-000000000000/a0.webp');
select pg_temp.check((select array_agg(kind) from public.items) = array['kurti'], 'A sees only her own clothes');
select pg_temp.check((select count(*) from public.scan_corrections) = 0, 'A does not see B''s corrections');
select pg_temp.check((select count(*) from public.scan_log) = 0, 'A does not see B''s scans');
select pg_temp.check((select count(*) from storage.objects) = 1, 'A sees only her own photos');
with changed as (update public.items set kind = 'kurti' where kind = 'saree' returning 1)
  select pg_temp.check((select count(*) from changed) = 0, 'A cannot change B''s clothes');
with gone as (delete from public.items where kind = 'saree' returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'A cannot delete B''s clothes');
with gone as (delete from storage.objects where name like 'bbbb%' returning 1)
  select pg_temp.check((select count(*) from gone) = 0, 'A cannot delete B''s photos');
with changed as (update public.items set is_favourite = true, removed_at = now() returning 1)
  select pg_temp.check((select count(*) from changed) = 1, 'A can change her own clothes');
select pg_temp.refused($$insert into public.items (user_id, kind, main_colour, dressiness) values ('bbbbbbbb-0000-0000-0000-000000000000', 'kurti', 'red', 1)$$, 'A cannot add clothes to B''s closet');
select pg_temp.refused($$update public.items set user_id = 'bbbbbbbb-0000-0000-0000-000000000000'$$, 'A cannot give her clothes to B');
select pg_temp.refused($$insert into storage.objects (bucket_id, name) values ('clothes', 'bbbbbbbb-0000-0000-0000-000000000000/x.webp')$$, 'A cannot put a photo in B''s folder');
select pg_temp.refused($$insert into storage.objects (bucket_id, name) values ('clothes', 'loose.webp')$$, 'a photo must be in someone''s folder');
select pg_temp.refused($$insert into public.scan_corrections (item_id, field, guessed, chosen) values ('b0000000-0000-0000-0000-000000000000', 'kind', 'x', 'y')$$, 'A cannot correct B''s piece');
select pg_temp.refused($$update public.items set photo_path = 'bbbbbbbb-0000-0000-0000-000000000000/b0.webp'$$, 'A''s piece cannot point at B''s photo');
select pg_temp.refused($$insert into public.items (kind, main_colour, dressiness) values ('kurti', 'red', 4)$$, 'dressiness is 1, 2 or 3');
insert into public.scan_corrections (item_id, field, guessed, chosen) values ('a0000000-0000-0000-0000-000000000000', 'kind', 'tunic', 'kurti');

set role anon;
set request.jwt.claim.sub = '';
select pg_temp.refused('select * from public.items', 'signed-out people see no clothes');
select pg_temp.refused('select * from public.scan_log', 'signed-out people see no scans');
select pg_temp.check((select count(*) from storage.objects) = 0, 'signed-out people see no photos');

reset role;
select pg_temp.check((select not public and allowed_mime_types = '{image/webp}' and file_size_limit <= 2097152 from storage.buckets where id = 'clothes'), 'the photo store is private and takes only small cut-outs');
delete from auth.users where id::text like 'aaaa%';
select pg_temp.check((select array_agg(kind) from public.items) = array['saree'], 'deleting the account deletes the clothes, and only hers');
select pg_temp.check((select count(*) from public.scan_corrections) = 1, 'and her corrections');
