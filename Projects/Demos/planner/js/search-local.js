const LIMIT = 8;
const MARKS = /\p{Diacritic}/gu;

export const normalize = (value) => String(value ?? '').normalize('NFD').replace(MARKS, '').toLowerCase();

export const wordsOf = (q) => normalize(q).split(/\s+/).filter(Boolean);

const matches = (text, words) => {
  const n = normalize(text);
  return words.every((w) => n.includes(w));
};

export function foldWithIndex(text) {
  let out = '';
  const index = [];
  let pos = 0;
  for (const ch of String(text ?? '')) {
    const n = normalize(ch);
    for (let i = 0; i < n.length; i++) index.push(pos);
    out += n;
    pos += ch.length;
  }
  return { out, index };
}

export function searchLocal(state, q) {
  const groups = { front: [], step: [], note: [], log: [], resume: [], diagram: [], task: [] };
  const words = wordsOf(q);
  if (normalize(q).replace(/\s+/g, '').length < 2 || !words.length) return groups;
  const push = (type, item) => {
    if (groups[type].length < LIMIT) groups[type].push({ type, snippet: '', ...item });
  };
  const fronts = (state.fronts ?? []).filter((f) => f.space === state.space && f.status !== 'oculto' && f.status !== 'archivado');
  const ids = new Set(fronts.map((f) => f.id));
  for (const f of fronts) if (matches(f.name, words)) push('front', { id: f.id, frontId: f.id, title: f.name });
  for (const s of state.steps ?? []) if (ids.has(s.frontId) && matches(s.text, words)) push('step', { id: s.id, frontId: s.frontId, title: s.text, done: Boolean(s.done) });
  for (const [frontId, detail] of Object.entries(state.detail ?? {})) {
    if (!ids.has(frontId)) continue;
    for (const n of detail?.notes ?? []) if (matches(`${n.title} ${n.body ?? ''}`, words)) push('note', { id: n.id, frontId, title: n.title });
    for (const l of detail?.log ?? []) if (l.kind === 'manual' && matches(l.text, words)) push('log', { id: l.id, frontId, title: l.text });
  }
  for (const [frontId, r] of Object.entries(state.resumes ?? {})) if (r && ids.has(frontId) && matches(r.text, words)) push('resume', { id: r.id, frontId, title: r.text, latest: true });
  const lists = Object.entries(state.diagramLists ?? {}).filter(([key]) => key.startsWith(`${state.space}:`)).flatMap(([, list]) => list ?? []);
  for (const d of lists) if (matches(d.title, words)) push('diagram', { id: d.id, frontId: d.frontId ?? null, title: d.title });
  for (const t of state.tasks ?? []) if (t.space === state.space && matches(t.content, words)) push('task', { id: t.id, frontId: t.frontId ?? null, title: t.content, done: Boolean(t.completedAt) });
  return groups;
}
