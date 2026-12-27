import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { nextFor } from '../derive.js';
import { formatShortDay, todayIso } from '../dates.js';

const pad = (n) => String(n).padStart(2, '0');

export function whenLabel(iso, today) {
  const d = new Date(iso);
  const day = todayIso(d);
  const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (day === today) return `hoy ${time}`;
  const y = new Date(`${today}T12:00:00`);
  y.setDate(y.getDate() - 1);
  if (day === todayIso(y)) return `ayer ${time}`;
  return formatShortDay(day);
}

export function frontActions(front, actions, { closing = false } = {}) {
  const box = el('div', 'front-actions');
  if (closing) {
    const write = button('icon-btn closing-btn', null, () => actions.openClosingNow?.(front.id));
    write.setAttribute('aria-label', 'Escribir dónde quedaste');
    write.append(icon('notebook-pen', 16));
    box.append(write);
  }
  const paused = front.status === 'pausa';
  const pause = button('icon-btn pause-btn', null, () => actions.togglePause(front));
  pause.setAttribute('aria-label', paused ? 'Reanudar frente' : 'Pausar frente');
  pause.append(icon(paused ? 'play' : 'pause', 16));
  const edit = button('icon-btn', null, () => actions.openFrontEditor(front));
  edit.setAttribute('aria-label', `Editar ${front.name}`);
  edit.append(icon('pencil', 16));
  box.append(pause, edit);
  return box;
}

function sequence(steps) {
  const ordered = [...steps].sort((a, b) => a.sort - b.sort);
  const nextId = ordered.find((s) => !s.done)?.id;
  const seq = el('div', 'seq');
  ordered.forEach((s, i) => {
    if (i) seq.append(el('b', s.done ? 'seq__line is-done' : 'seq__line'));
    seq.append(el('i', s.done ? 'seq__dot is-done' : s.id === nextId ? 'seq__dot is-next' : 'seq__dot'));
  });
  return seq;
}

export function resumeNote(front, state) {
  const resume = state.resumes?.[front.id] ?? null;
  const steps = (state.steps ?? []).filter((s) => s.frontId === front.id);
  const tasks = state.tasks.filter((t) => t.frontId === front.id);
  const note = el('div', 'note');
  const tag = el('span', 'note__tag', resume ? `Dónde quedaste - ${whenLabel(resume.createdAt, state.today)}` : 'Dónde quedaste');
  const text = el('p', resume ? 'note__text' : 'note__text is-empty', resume ? resume.text : 'Todavía no dejaste dónde quedaste en este frente.');
  note.append(tag, text);
  if (steps.length) note.append(sequence(steps));
  const next = nextFor(resume, steps, tasks);
  if (next) {
    const row = el('div', 'note__next');
    const done = steps.filter((s) => s.done).length;
    row.append(el('em', 'note__next-tag', 'Siguiente'), el('span', 'note__next-label', next.label));
    if (steps.length) row.append(el('small', 'note__next-count', `${done} de ${steps.length}`));
    note.append(row);
  }
  return note;
}
