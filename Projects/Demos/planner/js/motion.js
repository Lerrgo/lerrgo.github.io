const KEY = 'ldp_motion_v1';
const CLEAN_MS = 1400;

export const RISERS = [
  '.fronts-head',
  '.front-row',
  '.fronts-more',
  '.add-front',
  '.inbox',
  '.new-task',
  '.resume',
  '.empty',
  '.today__title',
  '.today__empty',
  '.today .task-row',
  '.today .quick-add',
  '.week',
  '.media',
  '.front-head',
  '.front-work > .note',
  '.front-work > .link-btn',
  '.steps > .col-label',
  '.step-row',
  '.steps > .quick-add',
  '.context__tabs',
  '.context__panel > *',
  '.timeline > *',
  '.gantt__head',
  '.gantt__body',
  '.cal__head',
  '.cal__weekdays',
  '.cal-week',
  '.report__head',
  '.report__section',
  '.report__body > p',
  '.diagrams__bar',
  '.diagrams__note',
  '.diagrams__empty',
  '.diagram-card',
  '.templates__title',
  '.templates__head',
  '.template-card',
  '.templates__section > .context__empty',
  '.parked__title',
  '.parked__heading',
  '.parked__row',
  '.parked > .context__empty',
  '.settings__title',
  '.settings__section',
  '.settings__version'
].join(', ');

export function createMotion({ storage = null, win = globalThis.window } = {}) {
  const query = win?.matchMedia?.('(prefers-reduced-motion: reduce)') ?? null;
  let memory = null;
  const full = () => {
    if (memory !== null) return memory;
    try {
      return storage?.getItem(KEY) === '1';
    } catch {
      return false;
    }
  };
  const systemCalm = () => Boolean(query?.matches);
  const on = () => !systemCalm() || full();
  const mark = () => {
    win?.document?.documentElement.classList.toggle('calm', !on());
  };
  const setFull = (value) => {
    memory = value === true;
    try {
      storage?.setItem(KEY, memory ? '1' : '0');
    } catch {
      memory = value === true;
    }
    mark();
  };
  query?.addEventListener?.('change', mark);
  mark();
  return { on, full, setFull, systemCalm, mark };
}

export function flash(node, name, ms, win = globalThis.window) {
  node.classList.remove(name);
  void node.offsetWidth;
  node.classList.add(name);
  win.setTimeout(() => node.classList.remove(name), ms);
}

function rise(node, index, win, elapsed) {
  node.style.setProperty('--i', String(index));
  if (elapsed) node.style.setProperty('--t', `${Math.round(elapsed)}ms`);
  node.classList.remove('rise');
  void node.offsetWidth;
  node.classList.add('rise');
  let timer = 0;
  const clean = () => {
    win.clearTimeout(timer);
    node.removeEventListener('animationend', onEnd);
    node.classList.remove('rise');
    node.style.removeProperty('--i');
    node.style.removeProperty('--t');
  };
  const onEnd = (event) => {
    if (event.target === node) clean();
  };
  node.addEventListener('animationend', onEnd);
  timer = win.setTimeout(clean, Math.max(50, CLEAN_MS - elapsed));
}

export function cascade(root, { win = globalThis.window, groups = '.col', risers = RISERS, cap = 12, elapsed = 0 } = {}) {
  const buckets = new Map();
  for (const node of root.querySelectorAll(risers)) {
    const outer = node.parentElement?.closest(risers);
    if (outer && root.contains(outer)) continue;
    const group = (groups && node.closest(groups)) || root;
    const key = root.contains(group) ? group : root;
    if (!buckets.has(key)) buckets.set(key, []);
    buckets.get(key).push(node);
  }
  let groupIndex = 0;
  for (const nodes of buckets.values()) {
    nodes.forEach((node, k) => rise(node, Math.min(groupIndex + k, cap), win, elapsed));
    groupIndex++;
  }
}

export function countTo(node, from, to, { win = globalThis.window, ms = 600, text = (n) => String(n) } = {}) {
  const steps = Math.abs(to - from);
  if (!steps) {
    node.textContent = text(to);
    return;
  }
  const dir = Math.sign(to - from);
  let n = 0;
  node.textContent = text(from);
  const timer = win.setInterval(() => {
    n++;
    if (n >= steps) return;
    node.textContent = text(from + dir * n);
  }, ms / steps);
  win.setTimeout(() => {
    win.clearInterval(timer);
    node.textContent = text(to);
  }, ms + 20);
}

export function leaveGhost(content, { win = globalThis.window, ms = 160 } = {}) {
  const host = content.parentElement;
  if (!host || !content.firstChild) return null;
  for (const old of host.querySelectorAll(':scope > .view-ghost')) old.remove();
  const tops = [...content.querySelectorAll('.col')].map((col) => col.scrollTop);
  const ghost = content.ownerDocument.createElement('div');
  ghost.className = 'view-ghost';
  ghost.inert = true;
  ghost.setAttribute('inert', '');
  ghost.setAttribute('aria-hidden', 'true');
  ghost.append(...content.childNodes);
  host.append(ghost);
  ghost.querySelectorAll('.col').forEach((col, i) => {
    if (tops[i]) col.scrollTop = tops[i];
  });
  void ghost.offsetWidth;
  ghost.classList.add('is-leaving');
  win.setTimeout(() => ghost.remove(), ms);
  return ghost;
}

const ROWS = '[data-task-id], [data-step-id], [data-log-id], [data-note-id]';
const TOPS_CAP = 120;

const rowKey = (node) => `${node.classList[0]}|${node.dataset.taskId ?? node.dataset.stepId ?? node.dataset.logId ?? node.dataset.noteId}`;

export function snapshot(root) {
  const rows = new Map();
  const nodes = [...root.querySelectorAll(ROWS)];
  nodes.forEach((node, i) => {
    rows.set(rowKey(node), {
      done: node.classList.contains('is-done'),
      next: node.classList.contains('is-next'),
      top: i < TOPS_CAP ? node.getBoundingClientRect().top : null
    });
  });
  const seq = [...root.querySelectorAll('.seq__dot')].map((dot) => dot.className);
  return { rows, seq };
}

function glide(node, delta, late, win, ms) {
  node.style.setProperty('transition', 'none');
  node.style.setProperty('transform', `translateY(${delta}px)`);
  void node.offsetWidth;
  node.style.removeProperty('transition');
  node.classList.add('is-moving');
  if (late) node.classList.add('is-late');
  node.style.removeProperty('transform');
  win.setTimeout(() => node.classList.remove('is-moving', 'is-late'), ms);
}

export function playDiff(root, before, { win = globalThis.window, cap = 12, freshMs = 560, moveMs = 700 } = {}) {
  const nodes = [...root.querySelectorAll(ROWS)];
  let fresh = 0;
  nodes.forEach((node, i) => {
    const was = before.rows.get(rowKey(node));
    if (!was) {
      if (!before.rows.size || fresh > cap) return;
      node.style.setProperty('--i', String(fresh++));
      flash(node, 'is-new', CLEAN_MS, win);
      return;
    }
    const done = node.classList.contains('is-done') && !was.done;
    if (done) flash(node, 'is-fresh', freshMs, win);
    if (node.classList.contains('is-next') && !was.next) flash(node, 'is-next-fresh', freshMs, win);
    if (was.top === null || i >= TOPS_CAP) return;
    const delta = was.top - node.getBoundingClientRect().top;
    if (Math.abs(delta) > 1) glide(node, delta, done, win, moveMs);
  });
  root.querySelectorAll('.seq__dot').forEach((dot, i) => {
    if (before.seq[i] !== undefined && before.seq[i] !== dot.className && /is-(done|next)/.test(dot.className)) flash(dot, 'is-fresh', freshMs, win);
  });
}

const marks = new Map();

export function forgetMarks() {
  marks.clear();
}

export function slideMark(container, active, key) {
  if (!container) return;
  let mark = container.querySelector(':scope > .slide-mark');
  if (!active) {
    mark?.remove();
    container.classList.remove('has-mark');
    return;
  }
  container.classList.add('has-mark');
  if (!mark) {
    mark = container.ownerDocument.createElement('span');
    mark.className = 'slide-mark';
    mark.setAttribute('aria-hidden', 'true');
    container.prepend(mark);
  }
  const to = { x: active.offsetLeft, y: active.offsetTop, w: active.offsetWidth, h: active.offsetHeight };
  const from = marks.get(key);
  marks.set(key, to);
  const at = (r) => `translate(${r.x}px, ${r.y}px)`;
  mark.style.width = `${to.w}px`;
  mark.style.height = `${to.h}px`;
  mark.classList.remove('is-sliding');
  if (from && (from.x !== to.x || from.y !== to.y)) {
    mark.style.transform = at(from);
    void mark.offsetWidth;
    mark.classList.add('is-sliding');
  }
  mark.style.transform = at(to);
}

export function growBars(root, { win = globalThis.window, cap = 12, elapsed = 0 } = {}) {
  root.querySelectorAll('.week__bar, .gbar').forEach((bar, i) => {
    bar.style.setProperty('--i', String(Math.min(i, cap)));
    if (elapsed) bar.style.setProperty('--t', `${Math.round(elapsed)}ms`);
    flash(bar, 'is-growing', Math.max(50, CLEAN_MS + 400 - elapsed), win);
  });
}
