const block = (className, style = {}) => {
  const node = document.createElement('div');
  node.className = `sk ${className}`;
  Object.assign(node.style, style);
  return node;
};

const wrap = (className, children) => {
  const node = document.createElement('div');
  node.className = className;
  node.append(...children);
  return node;
};

const FRONT_WIDTHS = ['80%', '65%', '90%', '70%'];
const TASK_WIDTHS = ['70%', '55%', '80%'];

export function renderHoySkeleton(container) {
  const fronts = wrap('sk-col', [
    block('sk-label'),
    ...FRONT_WIDTHS.map((w) =>
      wrap('sk-front', [block('sk-circle'), wrap('sk-lines', [block('sk-line', { width: w }), block('sk-line sk-line--short')])])
    ),
    wrap('sk-inbox', [block('sk-chip'), block('sk-chip')])
  ]);

  const note = wrap('sk-note', [
    block('sk-line', { width: '80%' }),
    block('sk-line', { width: '55%' }),
    wrap('sk-dots', Array.from({ length: 5 }, () => block('sk-dot')))
  ]);
  const center = wrap('sk-col', [
    block('sk-title'),
    note,
    block('sk-label sk-label--gap'),
    ...TASK_WIDTHS.map((w) => wrap('sk-task', [block('sk-circle'), block('sk-line', { width: w }), block('sk-tag')]))
  ]);

  const week = wrap('sk-week', [
    ...Array.from({ length: 7 }, (_, i) => wrap(`sk-week__col${i >= 5 ? ' is-weekend' : ''}`, [])),
    block('sk-bar', { left: '0', width: '90%', top: '40px' }),
    block('sk-bar', { left: '20%', width: '40%', top: '80px' }),
    block('sk-bar', { left: '55%', width: '35%', top: '120px' })
  ]);
  const right = wrap('sk-col', [block('sk-label'), week, block('sk-photo'), block('sk-line', { width: '85%' })]);

  const skeleton = wrap('sk-hoy', [fronts, center, right]);
  skeleton.setAttribute('aria-busy', 'true');
  skeleton.setAttribute('aria-label', 'Cargando tus frentes');
  container.replaceChildren(skeleton);
  return skeleton;
}
