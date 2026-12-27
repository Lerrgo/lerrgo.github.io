import { el, button } from '../dom.js';
import { colorOf } from '../palette.js';
import { openSheet } from '../sheet.js';
import { isLive } from '../derive.js';

export function openMoveSheet(task, fronts, { onPick, openSheetFn = openSheet }) {
  const list = el('div', 'move');
  const options = fronts.filter((f) => f.space === task.space && isLive(f));
  if (!options.length) list.append(el('p', 'context__empty', 'No hay frentes en este espacio.'));
  let sheet;
  for (const front of options) {
    const b = button('move__option', front.name, () => {
      onPick(front.id);
      sheet.close();
    });
    b.style.setProperty('--c', colorOf(front.color));
    list.append(b);
  }
  sheet = openSheetFn({ title: `Mover "${task.content}"`, content: list });
  return sheet;
}
