-- Her clothes, what the scanner got wrong, how scans went, and the private store for cut-out photos.
create table public.items (
  id uuid primary key default gen_random_uuid(), -- made on the phone, so saving twice cannot add the piece twice
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  main_colour text not null,
  accent_colour text,
  pattern text,
  dressiness smallint not null check (dressiness between 1 and 3),
  occasions text[] not null default '{}',
  photo_path text check (photo_path like user_id::text || '/%'),
  needs_check boolean not null default false,
  fits_now boolean not null default true,
  is_favourite boolean not null default false,
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.items (user_id, created_at desc);

create table public.scan_corrections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_id uuid not null,
  field text not null check (field in ('kind', 'main_colour')),
  guessed text not null,
  chosen text not null,
  created_at timestamptz not null default now(),
  unique (user_id, item_id, field),
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade -- only her own pieces
);

create table public.scan_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  result text not null check (result in ('saved', 'by hand', 'retaken', 'failed')),
  reason text,
  seconds real,
  created_at timestamptz not null default now()
);
create index on public.scan_log (user_id);

alter table public.items enable row level security;
alter table public.scan_corrections enable row level security;
alter table public.scan_log enable row level security;
revoke all on public.items, public.scan_corrections, public.scan_log from anon, authenticated;
grant select, insert, update, delete on public.items to authenticated;
grant select, insert, update on public.scan_corrections to authenticated;
grant select, insert on public.scan_log to authenticated;

create policy "Your own clothes" on public.items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own corrections" on public.scan_corrections for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own scans" on public.scan_log for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Each person has a folder named after their id.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('clothes', 'clothes', false, 2097152, '{image/webp}');
create policy "Your own photos" on storage.objects for all to authenticated
  using (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text);
