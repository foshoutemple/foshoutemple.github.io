export function isMonthKey(value) {
  return typeof value === 'string' && /^[1-9]\d{3}-(0[1-9]|1[0-2])$/.test(value);
}

export function coversDate(event, date) {
  return event.date <= date && date <= (event.endDate ?? event.date);
}

export function nextPracticeDate(today, excludedDates = [], specials = []) {
  const date = new Date(`${today}T12:00:00Z`);
  const excluded = new Set(excludedDates);
  date.setUTCDate(date.getUTCDate() + (7 - date.getUTCDay()) % 7);
  let sunday = date.toISOString().slice(0, 10);
  while (excluded.has(sunday) || specials.some(event => coversDate(event, sunday))) {
    date.setUTCDate(date.getUTCDate() + 7);
    sunday = date.toISOString().slice(0, 10);
  }
  return sunday;
}

export function shiftMonth(month, offset) {
  if (!isMonthKey(month) || !Number.isInteger(offset)) throw new Error('Invalid calendar month.');
  const [year, number] = month.split('-').map(Number);
  const date = new Date(Date.UTC(year, number - 1 + offset, 1));
  const next = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
  return isMonthKey(next) ? next : month;
}

export function monthDays(month) {
  if (!isMonthKey(month)) throw new Error('Invalid calendar month.');
  const [year, number] = month.split('-').map(Number);
  const start = new Date(Date.UTC(year, number - 1, 1)).getUTCDay();
  const count = new Date(Date.UTC(year, number, 0)).getUTCDate();
  return Array.from({length: Math.ceil((start + count) / 7) * 7}, (_, index) => {
    const day = index - start + 1;
    return day < 1 || day > count ? null : `${month}-${String(day).padStart(2, '0')}`;
  });
}

export function monthActivities(month, events = [], excludedDates = []) {
  const excluded = new Set(excludedDates);
  const days = monthDays(month).filter(Boolean);
  const services = events.flatMap(event => days
    .filter(date => coversDate(event, date))
    .map(date => ({...event, date, type: 'service'})));
  // A special assembly takes the whole day, including afternoon practice.
  const specialDays = new Set(services.filter(entry => !entry.lunarDay).map(entry => entry.date));
  const regular = days
    .filter(date => new Date(`${date}T12:00:00Z`).getUTCDay() === 0 && !excluded.has(date) && !specialDays.has(date))
    .map(date => ({date, type: 'weekly', slug: 'sunday'}));
  return [...regular, ...services.filter(entry => !entry.lunarDay || !specialDays.has(entry.date))]
    .sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type) || a.slug.localeCompare(b.slug));
}
