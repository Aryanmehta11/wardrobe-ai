-- Scans that failed, had to be filled in by hand, or took longer than 5 seconds. Newest first, times in India.
-- Paste into the SQL editor in the Supabase dashboard and press Run.
select
  to_char(s.created_at at time zone 'Asia/Kolkata', 'YYYY-MM-DD HH24:MI') as scanned,
  u.email,
  s.result,
  s.reason,
  round(s.seconds::numeric, 1) as seconds
from public.scan_log s
join auth.users u on u.id = s.user_id
where s.result <> 'saved' or s.seconds > 5
order by s.created_at desc;
