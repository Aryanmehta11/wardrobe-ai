-- One row per person, created when they first sign in.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
revoke all on public.profiles from anon, authenticated;
grant select, update (display_name, last_active_at) on public.profiles to authenticated;

create policy "See your own profile" on public.profiles
  for select to authenticated using (id = (select auth.uid()));
create policy "Update your own profile" on public.profiles
  for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));

create function public.create_profile() returns trigger
  language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end $$;
revoke execute on function public.create_profile() from public, anon, authenticated;

create trigger on_sign_up after insert on auth.users
  for each row execute function public.create_profile();
