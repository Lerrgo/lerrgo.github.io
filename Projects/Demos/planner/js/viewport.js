const FIELD = 'input, textarea, select, [contenteditable="true"]';

export function resetViewport(win) {
  if ((win.scrollY ?? 0) !== 0) win.scrollTo(0, 0);
}

export function dropKeyboard(doc) {
  const active = doc.activeElement;
  if (active?.matches?.(FIELD)) active.blur();
}

export function pinViewport(doc, win) {
  doc.addEventListener('visibilitychange', () => {
    if (doc.visibilityState !== 'visible') return;
    win.setTimeout(() => {
      if (doc.activeElement?.matches?.(FIELD)) return;
      if (win.matchMedia?.('(max-width: 700px)').matches) return;
      resetViewport(win);
    }, 0);
  });
  doc.addEventListener('focusout', () => {
    win.setTimeout(() => {
      if (doc.activeElement?.matches?.(FIELD)) return;
      if (win.matchMedia?.('(max-width: 700px)').matches) return;
      resetViewport(win);
    }, 0);
  });
}
