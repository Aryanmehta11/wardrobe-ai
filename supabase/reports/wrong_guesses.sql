-- Which kinds of clothes the scanner gets wrong, and what they really were. Most common mistake first.
-- Paste into the SQL editor in the Supabase dashboard and press Run.
select guessed as scanner_said, chosen as it_was, count(*) as times
from public.scan_corrections
where field = 'kind'
group by guessed, chosen
order by times desc, guessed, chosen;
