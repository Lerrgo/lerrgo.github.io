import { dropKeyboard, resetViewport } from './viewport.js';
import { el, button } from './dom.js';
import { icon } from './icons.js';

const DISMISS_PX = 80;

export function openSheet({ title, content, onClose = () => {}, onStartClose = () => {}, win = document.defaultView, closeMs = 260, settleMs = 480, place = 'bottom' }) {
  const doc = document;
  dropKeyboard(doc);
  resetViewport(win);
  const backdrop = el('div', 'sheet-backdrop');
  const handle = el('div', 'sheet__handle');
  const close = button('icon-btn sheet__close', null, () => api.close());
  close.setAttribute('aria-label', 'Cerrar');
  close.append(icon('x', 18));
  const head = el('header', 'sheet__head');
  const heading = el('h2', 'sheet__title');
  for (const part of Array.isArray(title) ? title : [title]) heading.append(typeof part === 'string' ? part : el('span', 'sheet__name', part.name));
  head.append(heading, close);
  const label = heading.textContent;
  const body = el('div', 'sheet__body');
  body.append(content);
  const sheet = el('section', 'sheet');
  sheet.setAttribute('role', 'dialog');
  sheet.setAttribute('aria-modal', 'true');
  sheet.setAttribute('aria-label', label);
  sheet.append(handle, head, body);
  const layer = el('div', place === 'top' ? 'sheet-layer sheet-layer--top' : 'sheet-layer');
  layer.append(backdrop, sheet);
  doc.body.append(layer);

  let closing = false;
  const onKey = (e) => {
    if (e.key === 'Escape') api.close();
  };

  const api = {
    close() {
      if (closing) return;
      closing = true;
      onStartClose();
      doc.removeEventListener('keydown', onKey);
      sheet.classList.remove('is-settled');
      void sheet.offsetWidth;
      sheet.classList.remove('is-open');
      layer.classList.add('is-closing');
      sheet.style.transform = '';
      win.setTimeout(() => {
        layer.remove();
        doc.dispatchEvent(new win.Event('sheetclosed'));
        onClose();
      }, closeMs);
    }
  };

  backdrop.addEventListener('click', () => api.close());
  doc.addEventListener('keydown', onKey);

  handle.addEventListener('pointerdown', (down) => {
    const y0 = down.clientY;
    let dy = 0;
    sheet.classList.remove('is-settled');
    sheet.classList.add('is-dragging');
    const move = (e) => {
      dy = Math.max(0, e.clientY - y0);
      sheet.style.transform = `translateY(${dy}px)`;
    };
    const finish = (dismiss) => {
      doc.removeEventListener('pointermove', move, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', cancel, true);
      sheet.classList.remove('is-dragging');
      if (dismiss) api.close();
      else {
        sheet.style.transform = '';
        win.setTimeout(() => !closing && sheet.classList.add('is-settled'), settleMs);
      }
    };
    const up = () => finish(dy > DISMISS_PX);
    const cancel = () => finish(false);
    doc.addEventListener('pointermove', move, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', cancel, true);
  }, { passive: true });

  win.setTimeout(() => {
    layer.classList.add('is-visible');
    sheet.classList.add('is-open', 'is-entering');
    win.setTimeout(() => {
      sheet.classList.remove('is-entering');
      if (!closing) sheet.classList.add('is-settled');
    }, settleMs);
  }, 16);
  return api;
}
