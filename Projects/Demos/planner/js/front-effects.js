const emptyDetail = () => ({ notes: [], log: [], history: [] });

function applyOne(acc, frontId, effect) {
  switch (effect?.type) {
    case 'step-add':
      if (!acc.steps.some((s) => s.id === effect.step.id)) acc.steps = [...acc.steps, effect.step];
      break;
    case 'step-patch':
      acc.steps = acc.steps.map((s) => (s.id === effect.id ? { ...s, ...effect.patch } : s));
      break;
    case 'step-delete':
      acc.steps = acc.steps.filter((s) => s.id !== effect.id);
      break;
    case 'step-order': {
      const ids = effect.ids ?? [];
      const rest = acc.steps.filter((s) => s.frontId === effect.frontId && !ids.includes(s.id)).sort((a, b) => a.sort - b.sort).map((s) => s.id);
      const order = [...ids, ...rest];
      acc.steps = acc.steps.map((s) => (s.frontId === effect.frontId && order.includes(s.id) ? { ...s, sort: order.indexOf(s.id) } : s));
      break;
    }
    case 'log-add': {
      const d = acc.detail[frontId] ?? emptyDetail();
      if (!d.log.some((l) => l.id === effect.entry.id)) acc.detail = { ...acc.detail, [frontId]: { ...d, log: [effect.entry, ...d.log] } };
      break;
    }
    case 'note-save': {
      const d = acc.detail[frontId] ?? emptyDetail();
      const rest = d.notes.filter((n) => n.id !== effect.note.id);
      acc.detail = { ...acc.detail, [frontId]: { ...d, notes: [effect.note, ...rest] } };
      break;
    }
    case 'note-delete': {
      const d = acc.detail[frontId] ?? emptyDetail();
      acc.detail = { ...acc.detail, [frontId]: { ...d, notes: d.notes.filter((n) => n.id !== effect.id) } };
      break;
    }
    case 'resume-add':
      acc.resumes = { ...acc.resumes, [frontId]: effect.resume };
      break;
    default:
      break;
  }
}

export function applyFrontEffects(state, entries) {
  const acc = { steps: state.steps ?? [], resumes: state.resumes ?? {}, detail: state.detail ?? {} };
  for (const entry of entries) {
    const effects = Array.isArray(entry.effect) ? entry.effect : [entry.effect];
    for (const effect of effects) applyOne(acc, entry.frontId, effect);
  }
  return acc;
}

export function rememberDetail(all, frontId, detail, keep) {
  const next = { ...all };
  delete next[frontId];
  next[frontId] = detail;
  const keys = Object.keys(next);
  for (const key of keys.slice(0, Math.max(0, keys.length - keep))) delete next[key];
  return next;
}
