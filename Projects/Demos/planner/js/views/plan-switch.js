const VIEWS = [['gantt', 'Gantt'], ['calendario', 'Calendario']];

export function planSwitch(current, onPick) {
  const box = document.createElement('div');
  box.className = 'segmented plan-switch';
  box.setAttribute('role', 'radiogroup');
  box.setAttribute('aria-label', 'Vista del plan');
  for (const [key, label] of VIEWS) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'segmented__btn';
    b.textContent = label;
    b.dataset.planView = key;
    b.setAttribute('role', 'radio');
    b.setAttribute('aria-checked', String(key === current));
    b.addEventListener('click', () => {
      if (key !== current) onPick?.(key);
    });
    box.append(b);
  }
  return box;
}
