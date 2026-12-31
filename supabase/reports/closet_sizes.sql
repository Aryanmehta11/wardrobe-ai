-- How much is in each closet, biggest first.
-- Paste into the SQL editor in the Supabase dashboard and press Run.
select
  p.display_name as name,
  u.email,
  (select count(*) from public.items i where i.user_id = p.id and i.removed_at is null) as clothes,
  (select count(*) from public.items i where i.user_id = p.id and i.removed_at is null and i.needs_check) as to_check,
  (select count(*) from public.items i where i.user_id = p.id and i.removed_at is not null) as removed, -- deleted after 30 days
  -- Outfits with a removed piece are hidden in the app, so they are not counted here either.
  (select count(*) from public.outfits o where o.user_id = p.id and not exists (
    select 1 from public.outfit_items oi join public.items i on i.id = oi.item_id
    where oi.outfit_id = o.id and i.removed_at is not null)) as outfits,
  (select count(*) from public.wishlist w where w.user_id = p.id) as wishlist
from public.profiles p
join auth.users u on u.id = p.id
order by clothes desc, u.email;
