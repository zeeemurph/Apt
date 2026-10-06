const DAY_MS = 24 * 60 * 60 * 1000;

function addMonths(date, months) {
  const year = date.getUTCFullYear();
  const month = date.getUTCMonth() + months;
  const lastDayOfMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDayOfMonth)));
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

// Describes the time between two dates, e.g. "4 months" or "3 months, 2 weeks"
function formatSubleaseLength(from, until) {
  let months = 0;
  while (addMonths(from, months + 1) <= until) months++;

  const days = Math.round((until - addMonths(from, months)) / DAY_MS);
  const weeks = Math.floor(days / 7);

  if (months === 0) return weeks > 0 ? plural(weeks, 'week') : plural(days, 'day');
  return weeks > 0 ? `${plural(months, 'month')}, ${plural(weeks, 'week')}` : plural(months, 'month');
}

module.exports = { formatSubleaseLength };
