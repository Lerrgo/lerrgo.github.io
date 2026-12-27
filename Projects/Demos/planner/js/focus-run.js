import { clearFocus, focusClock, focusMinutes, isStale, readFocus, writeFocus } from './focus.js';
import { toast } from './toast.js';
import { icon } from './icons.js';

const make = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function createFocusRun({ storage, root, win, now, tone, enter, leave, logMinutes, frontName, frontSpace = () => null, currentSpace = () => null, syncProblem = () => null, tickMs = 1000 }) {
  let focus = null;
  let strip = null;
  let problem = null;
  let timer = null;
  let notice = null;
  const doc = root.ownerDocument;

  const dropNotice = () => {
    notice?.remove();
    notice = null;
  };

  const buildStrip = () => {
    const box = make('div', 'focus-strip');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Modo foco');
    const time = make('span', 'focus-strip__time');
    time.setAttribute('role', 'timer');
    const caption = make('span', 'focus-strip__caption');
    caption.append(focus.goal ? `de ${focus.goal} min en ` : 'en ', make('span', 'focus-strip__name', frontName(focus.frontId) ?? ''));
    const end = make('button', 'btn-ghost focus-strip__end', 'Terminar');
    end.type = 'button';
    end.addEventListener('click', () => api.end());
    const track = make('div', 'focus-strip__track');
    track.append(make('div', 'focus-strip__bar'));
    track.hidden = !focus.goal;
    box.append(time, caption, end, track);
    return box;
  };

  const staleNotice = (name) =>
    toast(name ? ['Se descartó un foco de más de 12 h en ', { name }] : 'Se descartó un foco de más de 12 h', { win, ms: 5000 });

  const showProblem = () => {
    const next = syncProblem() ?? null;
    if (!strip || next === problem) return;
    problem = next;
    strip.querySelector('.focus-strip__status')?.remove();
    if (!next) return;
    const pill = make('button', 'focus-strip__status');
    pill.type = 'button';
    pill.setAttribute('aria-label', next);
    pill.title = next;
    pill.append(icon('cloud-off', 16));
    pill.addEventListener('click', () => toast(next, { win }));
    strip.querySelector('.focus-strip__end').before(pill);
  };

  const tick = () => {
    if (!focus || !strip) return;
    if (isStale(focus, now().getTime())) return discardStale();
    showProblem();
    const clock = focusClock(focus, now().getTime());
    strip.querySelector('.focus-strip__time').textContent = clock.time;
    strip.querySelector('.focus-strip__bar').style.transform = `scaleX(${clock.progress})`;
    if (clock.reached && !focus.notified) {
      focus = { ...focus, notified: true };
      writeFocus(storage, focus);
      tone?.play();
      notice = toast([`Llegaste a ${focus.goal} min en `, { name: frontName(focus.frontId) ?? '' }], {
        win,
        ms: 0,
        actions: [
          { label: 'Seguir', onClick: () => { notice = null; } },
          { label: 'Terminar', onClick: () => { notice = null; api.end(); } }
        ]
      });
    }
  };

  const onVisible = () => {
    if (doc.visibilityState !== 'hidden') tick();
  };
  const wake = () => tone?.unlock();

  const show = () => {
    enter(focus.frontId);
    strip?.remove();
    strip = buildStrip();
    root.prepend(strip);
    problem = null;
    root.classList.add('is-focus');
    doc.addEventListener('pointerdown', wake, { passive: true });
    win.clearInterval(timer);
    timer = win.setInterval(tick, tickMs);
    doc.addEventListener('visibilitychange', onVisible);
    tick();
  };

  const hide = () => {
    win.clearInterval(timer);
    timer = null;
    doc.removeEventListener('visibilitychange', onVisible);
    doc.removeEventListener('pointerdown', wake);
    strip?.remove();
    strip = null;
    root.classList.remove('is-focus');
    dropNotice();
  };

  const finish = (log) => {
    if (!focus) return;
    const ended = focus;
    const minutes = focusMinutes(ended, now().getTime());
    focus = null;
    clearFocus(storage);
    hide();
    leave();
    if (log && minutes >= 1 && !isStale(ended, now().getTime())) logMinutes(ended.frontId, minutes);
  };

  const discardStale = () => {
    const name = frontName(focus.frontId);
    finish(false);
    staleNotice(name);
  };

  const api = {
    active: () => focus,
    start(frontId, goal) {
      if (focus) finish(true);
      focus = { frontId, startedAt: now().getTime(), goal: goal ?? null, notified: false };
      writeFocus(storage, focus);
      show();
    },
    end() {
      finish(true);
    },
    resume() {
      const saved = readFocus(storage);
      if (!saved) return;
      const name = frontName(saved.frontId);
      if (isStale(saved, now().getTime())) {
        clearFocus(storage);
        staleNotice(name);
        return;
      }
      if (!name) {
        clearFocus(storage);
        toast('El foco terminó: el frente ya no está disponible', { win, ms: 5000 });
        return;
      }
      focus = saved;
      show();
    },
    check() {
      if (!focus) return;
      if (isStale(focus, now().getTime())) return discardStale();
      if (frontName(focus.frontId)) {
        const space = frontSpace(focus.frontId);
        if (space && space !== currentSpace()) enter(focus.frontId);
        showProblem();
        return;
      }
      finish(false);
      toast('El foco terminó: el frente ya no está disponible', { win, ms: 5000 });
    },
    stop() {
      hide();
      focus = null;
    }
  };
  return api;
}
