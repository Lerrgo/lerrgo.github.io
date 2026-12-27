import { addDaysIso, formatDayMonth, todayIso } from './dates.js';

const QUIET = {
  paso_nuevo: 'Paso nuevo',
  tarea_creada: 'Tarea creada',
  tarea_asignada: 'Tarea asignada',
  tarea_editada: 'Tarea editada',
  tarea_reabierta: 'Reabierta',
  planificacion: 'Fechas',
  conflicto: 'Conflicto con Todoist',
  aviso: 'Aviso'
};

const pad = (n) => String(n).padStart(2, '0');

export function timeOf(iso) {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function groupByDay(entries, today) {
  const yesterday = addDaysIso(today, -1);
  const days = [];
  for (const e of entries) {
    const day = todayIso(new Date(e.createdAt));
    let group = days[days.length - 1];
    if (!group || group.day !== day) {
      const named = day === today ? 'Hoy' : day === yesterday ? 'Ayer' : null;
      group = { day, label: named ?? formatDayMonth(day), date: named ? formatDayMonth(day) : null, entries: [] };
      days.push(group);
    }
    group.entries.push(e);
  }
  return days;
}

const look = (mark, label, extra = {}) => ({ mark, label, quote: null, quiet: false, priority: null, ...extra });

export function entryLook(entry, tasks = []) {
  switch (entry.kind) {
    case 'paso_hecho':
      return look('done', `Paso hecho: ${entry.text}`);
    case 'tarea_completada': {
      const task = entry.ref ? tasks.find((t) => t.id === entry.ref) : null;
      return look('task', `Tarea completada: ${entry.text}`, { priority: task?.priority ?? null });
    }
    case 'retomar':
      return look('resume', 'Nota de Retomar', { quote: entry.text });
    case 'foco':
      return look('focus', `Foco ${entry.text}`);
    case 'manual':
      return look('manual', entry.text);
    default:
      return look('quiet', QUIET[entry.kind] ? `${QUIET[entry.kind]}: ${entry.text}` : entry.text, { quiet: true });
  }
}

export function mergeLog(first, older) {
  const seen = new Set();
  const all = [];
  for (const e of [...first, ...older]) {
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    all.push(e);
  }
  return all.sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
}
