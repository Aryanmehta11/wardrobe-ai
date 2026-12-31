const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** The date on her phone, such as 2026-12-31, some days before `now`. toISOString() would give London's date. */
export function dayOf(now: Date, daysBefore = 0) {
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - daysBefore);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

/** "Worn 21 Dec", from the last day she wore it. */
export function wornWords(last: string | undefined, now = new Date()) {
  if (!last) return 'Not worn yet';
  if (last === dayOf(now)) return 'Worn today';
  if (last === dayOf(now, 1)) return 'Worn yesterday';
  const [year, month, day] = last.split('-').map(Number);
  return `Worn ${day} ${MONTHS[month - 1]}${year === now.getFullYear() ? '' : ` ${year}`}`;
}
