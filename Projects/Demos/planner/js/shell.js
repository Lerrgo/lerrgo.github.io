import { formatShortDay } from './dates.js';
import { icon } from './icons.js';
import { toast } from './toast.js';
import { countTo, flash } from './motion.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export const PLACES = [['hoy', 'Hoy', 'sun'], ['frentes', 'Frentes', 'flag'], ['plan', 'Plan', 'calendar-range'], ['diagramas', 'Diagramas', 'workflow'], ['reportes', 'Reportes', 'chart-line'], ['plantillas', 'Plantillas', 'layout-template'], ['mas', 'Más', 'ellipsis']];
const SPACES = [['trabajo', 'Trabajo'], ['personal', 'Personal']];
const STATUS_TEXT = { sin_token: 'Falta el token de Todoist', proyecto_no_encontrado: 'No encuentro el proyecto en Todoist' };
export const statusText = (code) => (code ? STATUS_TEXT[code] ?? 'Todoist sin conexión' : null);
const PLACE_OF = { gantt: 'plan', calendario: 'plan', ajustes: 'mas', reportes: 'mas', ocultos: 'mas' };

export function renderShell(root, { offline = false, space = 'trabajo', view = 'hoy', onSpaceChange = () => {}, onNavigate = () => {}, onCloseDay = () => {}, onSearch = () => {} } = {}) {
  const summary = el('div', 'day');

  const nav = el('nav', 'tabbar');
  nav.setAttribute('aria-label', 'Secciones');
  const tabs = PLACES.map(([place, label, glyph]) => {
    const item = el('button', 'tabbar__tab');
    item.type = 'button';
    item.dataset.place = place;
    item.append(icon(glyph, 22), el('span', 'tabbar__label', label));
    item.addEventListener('click', () => onNavigate(place));
    nav.append(item);
    return item;
  });
  const pill = el('span', 'tabbar__pill');
  nav.prepend(pill);
  const placePill = () => {
    const active = tabs.find((t) => t.getAttribute('aria-current') === 'page');
    pill.hidden = !active;
    if (!active) return;
    pill.dataset.at = active.dataset.place;
    if (!active.offsetWidth && pill.style.width && pill.style.width !== '0px') return;
    pill.style.width = `${active.offsetWidth}px`;
    pill.style.transform = `translateX(${active.offsetLeft}px)`;
  };
  const setView = (key) => {
    const place = PLACE_OF[key] ?? key;
    const narrow = Boolean(root.ownerDocument?.defaultView?.matchMedia?.('(max-width: 700px)')?.matches);
    const current = narrow && place === 'plantillas' ? 'mas' : place;
    for (const t of tabs) {
      if (t.dataset.place === 'mas') t.classList.toggle('is-active-narrow', key === 'plantillas');
      t.classList.toggle('is-active', t.dataset.place === place);
      if (t.dataset.place === current) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    }
    placePill();
  };
  setView(view);
  const view0 = root.ownerDocument?.defaultView;
  view0?.addEventListener?.('resize', placePill);
  view0?.requestAnimationFrame?.(() => {
    placePill();
    view0.requestAnimationFrame(() => pill.classList.add('is-ready'));
  });
  const closeDay = el('button', 'hd__close-day');
  closeDay.type = 'button';
  closeDay.setAttribute('aria-label', 'Cerrar el día');
  closeDay.append(icon('history', 16), el('span', null, 'Cerrar el día'));
  closeDay.addEventListener('click', () => onCloseDay());

  const search = el('button', 'hd__search');
  search.type = 'button';
  search.setAttribute('aria-label', 'Buscar');
  search.append(icon('search', 18));
  search.addEventListener('click', () => onSearch());

  const status = el('div', 'hd__status-slot');
  status.setAttribute('role', 'status');
  const spaceBox = el('div', 'hd__space');
  const spaceButtons = SPACES.map(([key, label]) => {
    const item = el('button', 'hd__space-btn', label);
    item.type = 'button';
    item.dataset.space = key;
    item.addEventListener('click', () => onSpaceChange(key));
    spaceBox.append(item);
    return item;
  });
  const setSpace = (key) => {
    for (const b of spaceButtons) b.classList.toggle('is-active', b.dataset.space === key);
  };
  setSpace(space);

  const header = el('header', 'hd');
  header.append(summary, status, search, closeDay, spaceBox);

  const body = el('main', 'shell__body');
  let offlineNote = null;
  let isOffline = false;
  let pending = 0;
  const renderNote = () => {
    const parts = [];
    if (isOffline) parts.push('Sin conexión. Se muestra lo último guardado.');
    if (pending) parts.push(pending === 1 ? '1 cambio por enviar' : `${pending} cambios por enviar`);
    if (!parts.length) {
      offlineNote?.remove();
      offlineNote = null;
      return;
    }
    if (!offlineNote) {
      offlineNote = el('p', 'shell__offline');
      body.prepend(offlineNote);
    }
    offlineNote.textContent = parts.join(' - ');
  };
  const setOffline = (on) => {
    isOffline = Boolean(on);
    renderNote();
  };
  const setPending = (n) => {
    pending = n;
    renderNote();
  };
  const content = el('div', 'shell__content');
  content.append(el('p', 'shell__empty', 'Todo listo. Aquí aparecerán tus frentes.'));
  body.append(content);
  setOffline(offline);

  const shell = el('div', 'shell');
  shell.append(header, body, nav);

  let shown = null;
  const setSummary = ({ done, total, next }, { animate = false, enter = false } = {}) => {
    const win = root.ownerDocument?.defaultView ?? globalThis.window;
    const same = shown && shown.done === done && shown.total === total && shown.next?.label === next?.label && shown.next?.date === next?.date;
    if (same && !enter) return;
    const from = animate && shown && shown.total === total && shown.done !== done ? shown.done : null;
    shown = { done, total, next };
    const text = el('div', 'day__text');
    const count = el('div', 'day__count');
    if (total) count.append(el('span', 'day__num', `${done} de ${total}`), el('span', 'day__words', ' hechas hoy'));
    else count.textContent = 'Nada vence hoy';
    text.append(count);
    if (next) text.append(el('div', 'day__next', `Próxima: ${next.label} - ${formatShortDay(next.date)}`));
    summary.replaceChildren(text);
    if (!total) return;
    const bar = el('div', 'day__bar');
    for (let i = 0; i < total; i++) {
      const seg = el('i', i < done ? 'day__seg is-done' : 'day__seg');
      const fresh = enter ? i < done : from !== null && i >= from && i < done;
      if (fresh) {
        seg.style.setProperty('--i', String(enter ? i : i - from));
        flash(seg, 'is-fresh', 1400, win);
      }
      bar.append(seg);
    }
    summary.append(bar);
    if (from !== null) countTo(count.querySelector('.day__num'), from, done, { win, ms: 400, text: (n) => `${n} de ${total}` });
  };
  setSummary({ done: 0, total: 0, next: null });

  const setStatus = (code) => {
    status.replaceChildren();
    if (!code) return;
    const pill = el('button', 'hd__status');
    pill.type = 'button';
    const text = statusText(code);
    pill.title = text;
    pill.setAttribute('aria-label', text);
    pill.addEventListener('click', () => toast(text, { win: root.ownerDocument?.defaultView ?? document.defaultView }));
    pill.append(icon('cloud-off', 16), el('span', null, text));
    status.append(pill);
  };

  root.replaceChildren(shell);
  return { shell, body: content, setStatus, setSpace, setOffline, setPending, setSummary, setView };
}
