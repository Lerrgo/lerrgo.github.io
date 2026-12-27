const el = (tag, className, text) => {
  const node = document.createElement(tag);
  node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function showSplash(root, { minMs = 600, fadeMs = 200, win = root.ownerDocument.defaultView } = {}) {
  const mark = el('div', 'splash__mark');
  mark.append(
    el('i', 'splash__dot splash__dot--1'),
    el('b', 'splash__line splash__line--1'),
    el('i', 'splash__dot splash__dot--2'),
    el('b', 'splash__line splash__line--2'),
    el('i', 'splash__dot splash__dot--3'),
    el('span', 'splash__halo')
  );
  const splash = el('div', 'splash');
  splash.setAttribute('role', 'status');
  splash.setAttribute('aria-label', 'Cargando Planner');
  splash.append(mark, el('div', 'splash__name', 'Planner'));
  root.append(splash);
  const shownAt = Date.now();

  return {
    hide() {
      const wait = Math.max(0, minMs - (Date.now() - shownAt));
      return new Promise((resolve) => {
        win.setTimeout(() => {
          splash.classList.add('is-leaving');
          win.setTimeout(() => {
            splash.remove();
            resolve();
          }, fadeMs);
        }, wait);
      });
    }
  };
}
