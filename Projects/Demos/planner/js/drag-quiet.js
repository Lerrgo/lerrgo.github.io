const QUIET_MS = 150;
const until = new WeakMap();

export function trackDrags(doc) {
  if (until.has(doc)) return;
  until.set(doc, 0);
  doc.addEventListener('dragend', () => until.set(doc, Date.now() + QUIET_MS));
}

export function isQuiet(doc) {
  return Date.now() < (until.get(doc) ?? 0);
}
