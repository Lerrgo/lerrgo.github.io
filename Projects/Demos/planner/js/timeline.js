import { MONTHS_ES, addDaysIso, diffDaysIso, parseIso, todayIso, weekStartIso } from './dates.js';
import { isLive } from './derive.js';

export const ZOOMS = { dias: 7, semanas: 28, meses: 91 };
const LETTERS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
const MAX_LANES = 3;

const isWeekend = (iso) => [0, 6].includes(parseIso(iso).getDay());
const monthShort = (iso) => MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3);
const live = (fronts, space) => fronts.filter((f) => f.space === space && isLive(f));

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function fitLength(zoom, timelinePx) {
  const px = Math.max(0, timelinePx || 0);
  if (zoom === 'dias') return 7;
  if (zoom === 'meses') return 7 * clamp(Math.floor(px / 34), 4, 13);
  return 7 * clamp(Math.floor(px / 126), 1, 4);
}

export const namesWidth = (viewportPx) => (viewportPx <= 700 ? 110 : viewportPx <= 1000 ? 140 : 200);

export const ganttLength = (zoom, viewportPx) => fitLength(zoom, (viewportPx ?? 1024) - namesWidth(viewportPx ?? 1024));

export function pageRange(zoom, today, offset, length = ZOOMS[zoom] ?? ZOOMS.semanas) {
  const start = addDaysIso(weekStartIso(today), offset * length);
  const days = Array.from({ length }, (_, i) => addDaysIso(start, i));
  return { zoom, start, end: days[days.length - 1], days };
}

export function columnsFor(zoom, range, today) {
  if (zoom === 'meses') {
    const columns = [];
    for (let i = 0; i < range.days.length; i += 7) {
      const start = range.days[i];
      const days = range.days.slice(i, i + 7);
      const top = monthShort(start);
      const bottom = String(parseIso(start).getDate());
      columns.push({ start, days: days.length, top, bottom, label: `${bottom} ${top}`, weekend: false, today: days.includes(today) });
    }
    return columns;
  }
  return range.days.map((day) => {
    const top = LETTERS[parseIso(day).getDay()];
    const bottom = String(parseIso(day).getDate());
    return { start: day, days: 1, top, bottom, label: `${top} ${bottom}`, weekend: isWeekend(day), today: day === today };
  });
}

export function taskSpan(task) {
  if (!task.dueDate) return null;
  const start = task.startDate && task.startDate <= task.dueDate ? task.startDate : task.dueDate;
  return { start, end: task.dueDate };
}

export function frontSpan(front, tasks) {
  if (front.startDate) return { start: front.startDate, end: front.endDate && front.endDate >= front.startDate ? front.endDate : front.startDate, derived: false };
  const spans = tasks.filter((t) => t.frontId === front.id && !t.completedAt).map(taskSpan).filter(Boolean);
  if (!spans.length) return null;
  return {
    start: spans.reduce((min, s) => (s.start < min ? s.start : min), spans[0].start),
    end: spans.reduce((max, s) => (s.end > max ? s.end : max), spans[0].end),
    derived: true
  };
}

export function placeBar(span, range) {
  if (!span || span.end < range.start || span.start > range.end) return null;
  const clipLeft = span.start < range.start;
  const clipRight = span.end > range.end;
  return {
    fromDay: clipLeft ? 0 : diffDaysIso(range.start, span.start),
    toDay: clipRight ? range.days.length - 1 : diffDaysIso(range.start, span.end),
    clipLeft,
    clipRight
  };
}

function taskRowsFor(tasks, range, today) {
  const showOverdue = range.days.includes(today);
  const overdue = [];
  const inPage = [];
  for (const task of tasks) {
    const span = taskSpan(task);
    if (!span) continue;
    if (placeBar(span, range)) inPage.push({ kind: 'task', id: task.id, task, span });
    else if (showOverdue && !task.completedAt && span.end < range.start) {
      overdue.push({ kind: 'task', id: task.id, task, span: { start: range.start, end: range.start }, overdue: true });
    }
  }
  const order = (a, b) => a.span.start.localeCompare(b.span.start) || (a.task.priority ?? 4) - (b.task.priority ?? 4);
  return [...overdue.sort(order), ...inPage.sort(order)];
}

export function ganttRows(state, range, today, folded = {}) {
  const fronts = live(state.fronts, state.space).sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
  const ids = new Set(fronts.map((f) => f.id));
  const tasks = state.tasks.filter((t) => t.space === state.space);
  const rows = [];
  for (const front of fronts) {
    const own = tasks.filter((t) => t.frontId === front.id);
    rows.push({ kind: 'front', id: front.id, front, span: frontSpan(front, own), undated: own.filter((t) => !t.dueDate && !t.completedAt).length });
    if (!folded[front.id]) rows.push(...taskRowsFor(own, range, today));
  }
  const hidden = new Set(state.fronts.filter((f) => f.status === 'oculto').map((f) => f.id));
  const loose = taskRowsFor(tasks.filter((t) => !t.frontId || (!ids.has(t.frontId) && !hidden.has(t.frontId))), range, today);
  if (loose.length) rows.push({ kind: 'group', id: 'sin-frente' }, ...loose);
  return rows;
}

export function monthGrid(today, offset) {
  const base = parseIso(today);
  const first = new Date(base.getFullYear(), base.getMonth() + offset, 1);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const weeks = [];
  let cursor = weekStartIso(todayIso(first));
  const end = todayIso(last);
  while (cursor <= end) {
    weeks.push(Array.from({ length: 7 }, (_, i) => addDaysIso(cursor, i)));
    cursor = addDaysIso(cursor, 7);
  }
  return { year: first.getFullYear(), month: first.getMonth() + 1, weeks };
}

export function weekSpans(fronts, week) {
  const range = { start: week[0], end: week[week.length - 1], days: week };
  const placed = fronts
    .filter((f) => f.startDate && isLive(f))
    .map((front) => ({ front, bar: placeBar(frontSpan(front, []), range) }))
    .filter((p) => p.bar)
    .sort((a, b) => a.bar.fromDay - b.bar.fromDay || b.bar.toDay - a.bar.toDay);
  const laneEnds = [];
  const spans = [];
  let more = 0;
  for (const { front, bar } of placed) {
    let lane = laneEnds.findIndex((end) => end < bar.fromDay);
    if (lane === -1 && laneEnds.length < MAX_LANES) lane = laneEnds.length;
    if (lane === -1) {
      more++;
      continue;
    }
    laneEnds[lane] = bar.toDay;
    spans.push({ front, from: bar.fromDay, to: bar.toDay, lane, clipLeft: bar.clipLeft, clipRight: bar.clipRight });
  }
  return { spans, more };
}

export function dayWeights(zoom, range) {
  return range.days.map((day) => (zoom === 'dias' && isWeekend(day) ? 0.7 : 1));
}
