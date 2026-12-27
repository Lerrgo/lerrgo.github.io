import { addDaysIso, diffDaysIso, formatShortDay, todayIso, weekStartIso } from './dates.js';

const PAUSE_DAYS = 3;
const DEADLINE_DAYS = 7;

const open = (t) => !t.completedAt;
const ofFront = (front, tasks) => tasks.filter((t) => t.frontId === front.id);
const dayOf = (timestamp) => todayIso(new Date(timestamp));
const byPriority = (a, b) => a.priority - b.priority || (a.dueDate ?? '9999').localeCompare(b.dueDate ?? '9999');

export function frontProgress(front, tasks, steps = []) {
  const mine = ofFront(front, tasks);
  const own = steps.filter((s) => s.frontId === front.id);
  return {
    done: mine.filter((t) => t.completedAt).length + own.filter((s) => s.done).length,
    total: mine.length + own.length
  };
}

export function nextFor(resume, steps, tasks) {
  const pending = steps.filter((s) => !s.done).sort((a, b) => a.sort - b.sort);
  const next = resume?.next;
  if (next?.kind === 'step') {
    const step = pending.find((s) => s.id === next.id);
    if (step) return { kind: 'step', id: step.id, label: step.text };
  }
  if (next?.kind === 'task') {
    const task = tasks.find((t) => t.id === next.id && !t.completedAt);
    if (task) return { kind: 'task', id: task.id, label: task.content };
  }
  return pending[0] ? { kind: 'step', id: pending[0].id, label: pending[0].text } : null;
}

export const needsClosing = (frontId, activity = {}) => (activity[frontId]?.sinceResume ?? 0) > 0;

export const touchedToday = (fronts, activity = {}) => fronts.filter((f) => (activity[f.id]?.today ?? 0) > 0);

export function lastActivity(front, tasks) {
  const stamps = [front.updatedAt];
  for (const t of ofFront(front, tasks)) stamps.push(t.assignedAt, t.completedAt);
  return stamps.filter(Boolean).sort().at(-1);
}

export function statusLine(front, tasks, today) {
  const idle = diffDaysIso(dayOf(lastActivity(front, tasks)), today);
  if (front.status === 'pausa' || (front.status === 'activo' && idle >= PAUSE_DAYS)) return { kind: 'pausa', days: Math.max(idle, 0) };
  const mine = ofFront(front, tasks).filter(open);
  const limit = addDaysIso(today, DEADLINE_DAYS);
  const upcoming = [front.endDate, ...mine.map((t) => t.dueDate)].filter((d) => d && d > today && d <= limit).sort();
  if (upcoming.length) return { kind: 'entrega', date: upcoming[0] };
  const dueToday = mine.filter((t) => t.dueDate === today).length;
  if (dueToday) return { kind: 'hoy', count: dueToday };
  const { done, total } = frontProgress(front, tasks);
  return { kind: 'progreso', done, total };
}

export function statusText(line) {
  if (line.kind === 'pausa') return `en pausa - ${line.days} d`;
  if (line.kind === 'entrega') return `entrega ${formatShortDay(line.date)}`;
  if (line.kind === 'hoy') return `${line.count} hoy`;
  return `${line.done}/${line.total}`;
}

export function todayTasks(tasks, space, today) {
  return tasks.filter((t) => open(t) && t.space === space && t.dueDate && t.dueDate <= today).sort(byPriority);
}

export function doneToday(tasks, space, today) {
  return tasks.filter((t) => t.space === space && t.completedAt && dayOf(t.completedAt) === today);
}

export const isLive = (front) => front.status !== 'archivado' && front.status !== 'oculto';

export function inboxTasks(tasks, space, fronts = null) {
  const live = fronts && new Set(fronts.filter((f) => f.space === space && isLive(f)).map((f) => f.id));
  const hidden = new Set((fronts ?? []).filter((f) => f.status === 'oculto').map((f) => f.id));
  const unassigned = (t) => !t.frontId || (live && !live.has(t.frontId) && !hidden.has(t.frontId));
  return tasks.filter((t) => open(t) && t.space === space && unassigned(t)).sort(byPriority);
}

export function weekBars(fronts, tasks, today) {
  const start = weekStartIso(today);
  const end = addDaysIso(start, 6);
  const bars = [];
  for (const front of fronts) {
    let from;
    let to;
    if (front.startDate || front.endDate) {
      from = front.startDate ?? front.endDate;
      to = front.endDate ?? front.startDate;
    } else {
      const days = ofFront(front, tasks).map((t) => t.dueDate).filter((d) => d && d >= start && d <= end).sort();
      if (!days.length) continue;
      [from, to] = [days[0], days.at(-1)];
    }
    if (to < start || from > end) continue;
    bars.push({ frontId: front.id, color: front.color, from: diffDaysIso(start, from < start ? start : from), to: diffDaysIso(start, to > end ? end : to) });
  }
  const laneEnds = [];
  for (const bar of [...bars].sort((a, b) => a.from - b.from)) {
    let lane = laneEnds.findIndex((endCol) => endCol < bar.from);
    if (lane < 0) lane = laneEnds.length;
    laneEnds[lane] = bar.to;
    bar.lane = lane;
  }
  return bars;
}

export function daySummary(tasks, fronts, space, today) {
  const done = tasks.filter((t) => t.space === space && t.completedAt && dayOf(t.completedAt) === today).length;
  const total = done + todayTasks(tasks, space, today).length;
  const live = fronts.filter((f) => f.space === space && isLive(f));
  const nameOf = (id) => live.find((f) => f.id === id)?.name;
  const candidates = [
    ...live.filter((f) => f.endDate && f.endDate > today).map((f) => ({ label: f.name, date: f.endDate })),
    ...tasks
      .filter((t) => open(t) && t.space === space && t.dueDate && t.dueDate > today)
      .map((t) => ({ label: nameOf(t.frontId) ?? t.content, date: t.dueDate }))
  ];
  const next = candidates.sort((a, b) => a.date.localeCompare(b.date))[0] ?? null;
  return { done, total, next };
}

export function shouldPromptClosing(frontId, activity = {}, silenced = {}) {
  if (!frontId) return false;
  const count = activity[frontId]?.sinceResume ?? 0;
  return count > 0 && silenced[frontId] !== count;
}
