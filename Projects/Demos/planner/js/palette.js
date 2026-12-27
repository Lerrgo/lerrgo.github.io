export const PALETTE = [
  { key: 'naranja', color: '#f0a81c', label: 'Naranja' },
  { key: 'celeste', color: '#6cc3f0', label: 'Celeste' },
  { key: 'verde', color: '#13b083', label: 'Verde' },
  { key: 'amarillo', color: '#f2e65a', label: 'Amarillo' },
  { key: 'azul', color: '#1f83c4', label: 'Azul' },
  { key: 'bermellon', color: '#e2701c', label: 'Bermellón' },
  { key: 'purpura', color: '#d68ab3', label: 'Púrpura' },
  { key: 'indigo', color: '#8a7fe0', label: 'Índigo' },
  { key: 'oliva', color: '#b0ab45', label: 'Oliva' },
  { key: 'vino', color: '#b13e6e', label: 'Vino' }
];

export const colorOf = (key) => (PALETTE.find((p) => p.key === key) ?? PALETTE[0]).color;
