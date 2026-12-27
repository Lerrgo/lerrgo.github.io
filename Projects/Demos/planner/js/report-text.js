import { MONTHS_ES, addDaysIso, formatShortDay, parseIso, todayIso, weekStartIso } from './dates.js';

const EMPTY_DONE = 'No hay actividad registrada en este periodo.';
const EMPTY_PENDING = 'Nada pendiente.';
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const month3 = (iso) => MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3);

export const dayLabel = (iso) => `${formatShortDay(iso)} ${month3(iso)}`;

export function reportPeriod(mode, today, offset) {
  if (mode === 'mes') {
    const base = parseIso(today);
    const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
    const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
    const label = `${capital(MONTHS_ES[first.getMonth()])} ${first.getFullYear()}`;
    return { from: todayIso(first), to: todayIso(last), label, title: label };
  }
  const from = addDaysIso(weekStartIso(today), offset * 7);
  const to = addDaysIso(from, 6);
  const sameMonth = parseIso(from).getMonth() === parseIso(to).getMonth();
  const label = sameMonth
    ? `Semana del ${parseIso(from).getDate()} al ${parseIso(to).getDate()} ${month3(to)}`
    : `Semana del ${parseIso(from).getDate()} ${month3(from)} al ${parseIso(to).getDate()} ${month3(to)}`;
  return { from, to, label, title: `${label} ${parseIso(to).getFullYear()}` };
}

export function pendingDate(task) {
  if (!task.dueDate) return '';
  const day = dayLabel(task.dueDate);
  if (task.overdue) return `atrasada (${day})`;
  return task.dueTime ? `${day} ${task.dueTime}` : day;
}

export const movesLabel = (n) => (n === 1 ? '1 movimiento' : `${n} movimientos`);

export function reportText(report, period, spaceLabel) {
  const lines = [`${period.title} - ${spaceLabel}`, '', 'Lo que hice'];
  const { done, pending } = report;
  if (!done.fronts.length && !done.loose.length) lines.push(EMPTY_DONE);
  const named = (front) => (front.status === 'archivado' ? `${front.name} (archivado)` : front.name);
  for (const front of done.fronts) {
    lines.push(`- ${named(front)}`);
    for (const task of front.tasks) lines.push(`  - Completada: ${task.content}`);
    for (const step of front.steps) lines.push(`  - Paso hecho: ${step.text}`);
    if (front.resume) lines.push(`  - Quedé en: ${front.resume.text}`);
  }
  if (done.loose.length) {
    lines.push('- Sin frente');
    for (const task of done.loose) lines.push(`  - Completada: ${task.content}`);
  }
  lines.push('', 'Pendiente');
  if (!pending.fronts.length && !pending.loose.length) lines.push(EMPTY_PENDING);
  const item = (task) => {
    const when = pendingDate(task);
    return `  - ${task.content}${when ? ` - ${when}` : ''}`;
  };
  for (const front of pending.fronts) {
    lines.push(`- ${named(front)}${front.endDate ? ` - entrega ${dayLabel(front.endDate)}` : ''}`);
    if (front.next) lines.push(`  - Siguiente: ${front.next.label}`);
    for (const task of front.tasks) lines.push(item(task));
  }
  if (pending.loose.length) {
    lines.push('- Sin frente');
    for (const task of pending.loose) lines.push(item(task));
  }
  return lines.join('\n');
}

export { EMPTY_DONE, EMPTY_PENDING };
