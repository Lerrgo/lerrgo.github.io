import { el, button } from '../dom.js';

const FUERA = [
  ['Respaldo', 'Descarga y restaura un archivo con tus frentes, pasos, notas, bitácora y diagramas.'],
  ['Todoist', 'Trae las tareas de tu cuenta y envía los cambios en los dos sentidos.']
];

function notInDemo([title, text]) {
  const box = el('div', 'settings__section');
  box.append(el('h3', 'settings__heading', title), el('p', 'settings__text', text), el('span', 'demo-no', 'No disponible en el demo'));
  return box;
}

function motionSection(state, actions) {
  const box = el('div', 'settings__section settings__motion');
  box.append(el('h3', 'settings__heading', 'Movimiento'));
  const row = el('div', 'settings__row');
  const on = Boolean(state.fullMotion);
  const toggle = button(on ? 'switch is-on' : 'switch', null, () => actions.setFullMotion?.(!on));
  toggle.setAttribute('role', 'switch');
  toggle.setAttribute('aria-checked', String(on));
  toggle.setAttribute('aria-label', 'Movimiento completo');
  toggle.append(el('i', 'switch__knob'));
  row.append(el('span', 'settings__row-label', 'Movimiento completo'), toggle);
  box.append(row);
  if (state.systemCalm) box.append(el('p', 'settings__note', 'Este aparato pide reducir el movimiento. Enciéndelo si quieres ver las animaciones de todos modos.'));
  return box;
}

export function renderSettings(container, state, actions) {
  const screen = el('section', 'settings');
  screen.append(el('h2', 'settings__title', 'Ajustes'));

  screen.append(motionSection(state, actions), ...FUERA.map(notInDemo));

  if (state.appVersion) screen.append(el('p', 'settings__version', `Planner ${state.appVersion}`));
  container.replaceChildren(screen);
}
