export const FOCUS_KEY = 'ldp_focus_v1';
export const GOAL_KEY = 'ldp_focus_goal';
export const GOALS = [null, 25, 50, 90];
export const STALE_MS = 12 * 3600 * 1000;
const MAX_MINUTES = 720;

const validGoal = (goal) => GOALS.includes(goal);

export function readFocus(storage) {
  try {
    const raw = JSON.parse(storage.getItem(FOCUS_KEY) ?? 'null');
    if (!raw || typeof raw.frontId !== 'string' || !Number.isFinite(raw.startedAt) || !validGoal(raw.goal ?? null)) return null;
    return { frontId: raw.frontId, startedAt: raw.startedAt, goal: raw.goal ?? null, notified: Boolean(raw.notified) };
  } catch {
    return null;
  }
}

export function writeFocus(storage, focus) {
  try {
    storage.setItem(FOCUS_KEY, JSON.stringify(focus));
  } catch {}
}

export function clearFocus(storage) {
  try {
    storage.removeItem(FOCUS_KEY);
  } catch {}
}

export function readGoal(storage) {
  try {
    const raw = storage.getItem(GOAL_KEY);
    if (raw === 'none') return null;
    const goal = Number(raw);
    return raw !== null && validGoal(goal) ? goal : 50;
  } catch {
    return 50;
  }
}

export function writeGoal(storage, goal) {
  try {
    storage.setItem(GOAL_KEY, goal === null ? 'none' : String(goal));
  } catch {}
}

const pad = (n) => String(n).padStart(2, '0');

function clockText(totalSeconds) {
  const s = Math.max(0, Math.floor(totalSeconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h ? `${h}:${pad(m)}:${pad(s % 60)}` : `${pad(m)}:${pad(s % 60)}`;
}

export function focusClock(focus, nowMs) {
  const elapsed = Math.max(0, (nowMs - focus.startedAt) / 1000);
  if (!focus.goal) return { time: clockText(elapsed), down: false, reached: false, progress: 0 };
  const goal = focus.goal * 60;
  if (elapsed >= goal) return { time: clockText(elapsed), down: false, reached: true, progress: 1 };
  return { time: clockText(Math.ceil(goal - elapsed)), down: true, reached: false, progress: elapsed / goal };
}

export function focusMinutes(focus, nowMs) {
  return Math.min(MAX_MINUTES, Math.max(0, Math.floor((nowMs - focus.startedAt) / 60000)));
}

export const isStale = (focus, nowMs) => nowMs - focus.startedAt > STALE_MS;

export function durationText(minutes) {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}
