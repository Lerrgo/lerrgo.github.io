export function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined && text !== null) node.textContent = text;
  return node;
}

export function button(className, text, onClick) {
  const node = el('button', className, text);
  node.type = 'button';
  if (onClick) node.addEventListener('click', onClick);
  return node;
}

export function captureFocus(container) {
  const active = container.ownerDocument.activeElement;
  if (!active || !container.contains(active) || !active.dataset?.qaKey) return null;
  return { key: active.dataset.qaKey, value: active.value, start: active.selectionStart, end: active.selectionEnd };
}

export function restoreFocus(container, snap) {
  if (!snap) return;
  const input = container.querySelector(`[data-qa-key="${snap.key}"]`);
  if (!input) return;
  input.value = snap.value;
  input.focus();
  revealField(input);
  try {
    input.setSelectionRange(snap.start ?? snap.value.length, snap.end ?? snap.value.length);
  } catch {
    return;
  }
}

export function revealField(input) {
  const doc = input.ownerDocument;
  const win = doc.defaultView;
  const bar = doc.querySelector('.tabbar');
  const barRect = bar?.getBoundingClientRect();
  const view = win.visualViewport;
  const visible = view ? view.offsetTop + view.height : win.innerHeight;
  if (!barRect?.bottom && !visible) return;
  const limit = barRect?.bottom ? Math.min(barRect.top, visible) : visible;
  let gap = input.getBoundingClientRect().bottom + 12 - limit;
  if (gap <= 0) return;
  for (let node = input.parentElement; node && node !== doc.body && gap > 0; node = node.parentElement) {
    const overflow = win.getComputedStyle(node).overflowY;
    if (overflow !== 'auto' && overflow !== 'scroll') continue;
    const room = node.scrollHeight - node.clientHeight - node.scrollTop;
    if (room <= 0) continue;
    const step = Math.min(room, gap);
    node.scrollTop += step;
    gap -= step;
  }
  if (gap > 0 && win.matchMedia?.('(max-width: 700px)')?.matches) win.scrollBy?.(0, gap);
}

export function trackEmptyDate(input) {
  const mark = () => {
    input.dataset.empty = input.value ? 'false' : 'true';
  };
  mark();
  input.addEventListener('input', mark);
  input.addEventListener('change', mark);
  return input;
}
