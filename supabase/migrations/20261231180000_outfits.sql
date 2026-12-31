-- Outfits, what she wore, pairs she said no to, and ideas to buy. Also deleting her account.
-- Every link carries user_id, so nobody can use another person's pieces or outfits.
create table public.disliked_pairs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  item_a uuid not null,
  item_b uuid not null,
  occasion text not null,
  created_at timestamptz not null default now(),
  check (item_a < item_b), -- one way round, so a pair cannot be kept twice
  unique (user_id, item_a, item_b, occasion),
  foreign key (item_a, user_id) references public.items (id, user_id) on delete cascade,
  foreign key (item_b, user_id) references public.items (id, user_id) on delete cascade
);

create table public.outfits (
  id uuid primary key default gen_random_uuid(), -- made on the phone, so saving twice cannot add the outfit twice
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text,
  occasion text not null,
  made_by text not null check (made_by in ('app', 'her')),
  is_favourite boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, user_id)
);
create index on public.outfits (user_id, created_at desc);

create table public.outfit_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  outfit_id uuid not null,
  item_id uuid not null,
  slot text not null check (slot in ('full', 'upper', 'lower', 'dupatta', 'footwear')),
  created_at timestamptz not null default now(),
  unique (outfit_id, slot),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade,
  foreign key (item_id, user_id) references public.items (id, user_id) on delete cascade
);
create index on public.outfit_items (item_id);

create table public.worn_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  outfit_id uuid not null,
  worn_on date not null, -- the date on her phone: the server's clock is hours behind India
  occasion text not null,
  created_at timestamptz not null default now(),
  unique (outfit_id, worn_on),
  foreign key (outfit_id, user_id) references public.outfits (id, user_id) on delete cascade
);

create table public.wishlist (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind text not null,
  colour text not null,
  matched_item_id uuid,
  created_at timestamptz not null default now(),
  unique (user_id, kind, colour),
  foreign key (matched_item_id, user_id) references public.items (id, user_id) on delete set null (matched_item_id)
);

alter table public.disliked_pairs enable row level security;
alter table public.outfits enable row level security;
alter table public.outfit_items enable row level security;
alter table public.worn_log enable row level security;
alter table public.wishlist enable row level security;
revoke all on public.disliked_pairs, public.outfits, public.outfit_items, public.worn_log, public.wishlist from anon, authenticated;
grant select, insert on public.disliked_pairs to authenticated;
grant select, insert, update (name, occasion, made_by, is_favourite), delete on public.outfits to authenticated;
grant select, insert, delete on public.outfit_items, public.worn_log, public.wishlist to authenticated;

create policy "Your own dislikes" on public.disliked_pairs for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own outfits" on public.outfits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own outfit pieces" on public.outfit_items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own worn dates" on public.worn_log for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "Your own wishlist" on public.wishlist for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Deleting a piece for good takes its outfits too: without this, an outfit would stay with a hole in it.
create function public.delete_outfits_of_item() returns trigger
  language plpgsql set search_path = '' as $$
begin
  delete from public.outfits where id in (select outfit_id from public.outfit_items where item_id = old.id);
  return old;
end $$;
revoke execute on function public.delete_outfits_of_item() from public, anon, authenticated;
create trigger on_item_deleted before delete on public.items
  for each row execute function public.delete_outfits_of_item();

-- Saves an outfit and its pieces together, or not at all. Runs as the caller, so the privacy rules above still apply.
create function public.save_outfit(p_id uuid, p_name text, p_occasion text, p_made_by text, p_items jsonb) returns void
  language plpgsql set search_path = '' as $$
begin
  insert into public.outfits (id, name, occasion, made_by) values (p_id, p_name, p_occasion, p_made_by)
    on conflict (id) do update set name = excluded.name, occasion = excluded.occasion, made_by = excluded.made_by;
  delete from public.outfit_items where outfit_id = p_id;
  insert into public.outfit_items (outfit_id, item_id, slot)
    select p_id, item_id, slot from jsonb_to_recordset(p_items) as piece (item_id uuid, slot text);
  if not found then raise exception 'An outfit needs at least one piece'; end if;
end $$;
revoke execute on function public.save_outfit(uuid, text, text, text, jsonb) from public, anon;
grant execute on function public.save_outfit(uuid, text, text, text, jsonb) to authenticated;

-- Another phone can stay signed in for an hour after the account is deleted, and nobody could ever remove a photo it sent then.
alter policy "Your own photos" on storage.objects
  with check (bucket_id = 'clothes' and (storage.foldername(name))[1] = (select auth.uid())::text
    and exists (select from public.profiles where id = (select auth.uid())));

-- Deletes whoever is signed in, and by cascade every row they have. It takes no id, so it can never reach anyone else.
-- It needs extra power because the app may not touch the sign-in table. The app removes the photos first.
create function public.delete_my_account() returns void
  language plpgsql security definer set search_path = '' as $$
begin
  delete from auth.users where id = auth.uid();
  if not found then raise exception 'Nobody is signed in'; end if;
end $$;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.delete_my_account() to authenticated;
