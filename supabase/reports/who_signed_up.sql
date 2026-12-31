-- Who signed up, and when they last opened the app. Times are in India.
-- Paste into the SQL editor in the Supabase dashboard and press Run.
select
  p.display_name as name,
  u.email,
  to_char(p.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') as signed_up,
  to_char(p.last_active_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') as last_active
from public.profiles p
join auth.users u on u.id = p.id
order by p.last_active_at desc;
