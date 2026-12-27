import { el, button } from '../dom.js';
import { icon } from '../icons.js';
import { revealField } from '../dom.js';

let counter = 0;
let submitting = 0;

export const isSubmitting = () => submitting > 0;
const queues = new Map();

function queueFor(key) {
  if (!queues.has(key)) queues.set(key, { pending: [], busy: false });
  return queues.get(key);
}

function restoreText(key, input, text) {
  const live = key ? input.ownerDocument.querySelector(`[data-qa-key="${key}"]`) ?? input : input;
  if (!live.value) live.value = text;
}

async function pump(queue) {
  if (queue.busy || !queue.pending.length) return;
  queue.busy = true;
  const { text, onSubmit, key, input } = queue.pending.shift();
  let ok = false;
  submitting += 1;
  try {
    ok = (await onSubmit(text)) !== false;
  } catch {
    ok = false;
  } finally {
    submitting -= 1;
  }
  if (!ok) restoreText(key, input, text);
  queue.busy = false;
  pump(queue);
}

export function quickAdd({ label, onSubmit, extras = null, className = '', key = null }) {
  const id = `qa-${++counter}`;
  const box = el('div', `quick-add ${className}`.trim());
  const caption = el('label', 'quick-add__label', label);
  caption.htmlFor = id;
  const row = el('div', 'quick-add__row');
  const input = el('input', 'quick-add__input');
  input.id = id;
  input.type = 'text';
  input.autocomplete = 'off';
  input.enterKeyHint = 'enter';
  if (key) input.dataset.qaKey = key;
  const queue = key ? queueFor(key) : { pending: [], busy: false };

  const submit = () => {
    const text = input.value.trim();
    if (!text) return;
    input.value = '';
    queue.pending.push({ text, onSubmit, key, input });
    pump(queue);
  };

  input.addEventListener('focus', () => {
    globalThis.setTimeout(() => revealField(input), 60);
    const view = input.ownerDocument.defaultView?.visualViewport;
    if (!view) return;
    const again = () => {
      view.removeEventListener('resize', again);
      input.removeEventListener('blur', stop);
      revealField(input);
    };
    const stop = () => view.removeEventListener('resize', again);
    view.addEventListener('resize', again);
    input.addEventListener('blur', stop, { once: true });
  });
  input.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    submit();
  });

  const send = button('icon-btn quick-add__submit', null, () => {
    send.classList.remove('is-revealing');
    void send.offsetWidth;
    send.classList.add('is-revealing');
    globalThis.setTimeout(() => send.classList.remove('is-revealing'), 400);
    submit();
  });
  send.setAttribute('aria-label', label);
  send.append(icon('plus', 18));
  send.addEventListener('mousedown', (event) => event.preventDefault());

  row.append(input, send);
  box.append(caption, row);
  if (extras) box.append(extras);
  return box;
}
