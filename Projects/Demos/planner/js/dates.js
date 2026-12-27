export const MONTHS_ES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
export const WEEKDAYS_ES = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];

const pad = (n) => String(n).padStart(2, '0');
const capitalize = (s) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatClock(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatDayHeading(date) {
  return {
    day: `${capitalize(WEEKDAYS_ES[date.getDay()])} ${date.getDate()}`,
    month: MONTHS_ES[date.getMonth()]
  };
}

const SHORT_DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function todayIso(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseIso(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function addDaysIso(iso, n) {
  const d = parseIso(iso);
  d.setDate(d.getDate() + n);
  return todayIso(d);
}

export function diffDaysIso(from, to) {
  return Math.round((parseIso(to) - parseIso(from)) / 86400000);
}

export function weekStartIso(iso) {
  const day = parseIso(iso).getDay();
  return addDaysIso(iso, day === 0 ? -6 : 1 - day);
}

export function formatShortDay(iso) {
  const d = parseIso(iso);
  return `${SHORT_DAYS[d.getDay()]} ${d.getDate()}`;
}

export function formatDayMonth(iso) {
  return `${formatShortDay(iso)} ${MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3)}`;
}
