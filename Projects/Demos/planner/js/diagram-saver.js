const CACHE_KEY = 'ldp_diagram_cache_v1';
const LISTS_KEY = 'ldp_diagram_lists_v1';
const CACHE_LIMIT = 20;
const RETRY_MS = 15000;

export const draftKey = (id) => `ldp_diagram_draft_${id}`;

const COPY_SUFFIX = ' (copia)';
export const copyTitle = (title) => `${String(title ?? '').slice(0, 120 - COPY_SUFFIX.length).trim()}${COPY_SUFFIX}`;

function readJson(storage, key) {
  try {
    const raw = storage?.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function writeJson(storage, key, value) {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch {
    return false;
  }
  return true;
}

function remove(storage, key) {
  try {
    storage?.removeItem(key);
  } catch {
    return false;
  }
  return true;
}

export function draftIds(storage) {
  const ids = [];
  try {
    const total = storage?.length ?? 0;
    for (let i = 0; i < total; i++) {
      const key = storage.key(i);
      if (key?.startsWith('ldp_diagram_draft_')) ids.push(key.slice('ldp_diagram_draft_'.length));
    }
  } catch {
    return ids;
  }
  return ids;
}

export function readDraft(storage, id) {
  const draft = readJson(storage, draftKey(id));
  return draft && draft.data && Array.isArray(draft.data.nodes) ? draft : null;
}

export function restoreDraft(storage, serverDiagram) {
  const draft = readDraft(storage, serverDiagram.id);
  if (draft) return { data: draft.data, title: draft.title ?? serverDiagram.title, baseUpdatedAt: draft.baseUpdatedAt, fromDraft: true };
  return { data: serverDiagram.data, title: serverDiagram.title, baseUpdatedAt: serverDiagram.updatedAt, fromDraft: false };
}

export function cacheDiagram(storage, diagram) {
  const all = readJson(storage, CACHE_KEY) ?? {};
  all[diagram.id] = { diagram, at: Math.max(0, ...Object.values(all).map((v) => v.at ?? 0)) + 1 };
  const ids = Object.keys(all).sort((a, b) => all[b].at - all[a].at);
  for (const id of ids.slice(CACHE_LIMIT)) delete all[id];
  writeJson(storage, CACHE_KEY, all);
}

export function cachedDiagram(storage, id) {
  return readJson(storage, CACHE_KEY)?.[id]?.diagram ?? null;
}

export function forgetDiagram(storage, id) {
  const all = readJson(storage, CACHE_KEY);
  if (all?.[id]) {
    delete all[id];
    writeJson(storage, CACHE_KEY, all);
  }
  remove(storage, draftKey(id));
}

export function cacheList(storage, key, list) {
  const all = readJson(storage, LISTS_KEY) ?? {};
  all[key] = list;
  writeJson(storage, LISTS_KEY, all);
}

export function cachedList(storage, key) {
  return readJson(storage, LISTS_KEY)?.[key] ?? null;
}

const offline = (status) => status === 0 || status >= 500;

const unlinked = (data) => ({ ...data, nodes: (data?.nodes ?? []).map((n) => (n.stepId ? { ...n, stepId: null } : n)) });

const canonical = (data) => JSON.stringify({
  nodes: (data?.nodes ?? []).map((n) => [n.id, n.kind, n.x, n.y, n.stepId || n.kind === 'inicio' || n.kind === 'fin' ? '' : n.text ?? '', n.kind === 'inicio' || n.kind === 'fin' ? null : n.stepId ?? null]),
  edges: (data?.edges ?? []).map((e) => [e.id, e.from, e.to, e.text ?? '', e.arrow ?? 'end', e.fromSide ?? null, e.toSide ?? null, e.points?.length ? e.points.map((p) => [p.x, p.y]) : null])
});

export const sameContent = (a, b) => (a?.title ?? '') === (b?.title ?? '') && canonical(a?.data) === canonical(b?.data);

export function createDiagramSaver({ apiFn, storage, win, diagram, delayMs = 1000, onStatus = () => {}, onCopied = () => {}, onExpired = () => {} }) {
  let current = { ...diagram };
  let base = diagram.updatedAt;
  let latest = { data: diagram.data, title: diagram.title };
  let seq = 0;
  let savedSeq = 0;
  let timer = null;
  let retry = null;
  let running = null;
  let stopped = false;
  let failed = false;
  let draftMissing = false;

  const status = (s) => {
    if (stopped) return;
    if (s === 'error') failed = true;
    onStatus(s === 'sin_conexion' && draftMissing ? 'sin_borrador' : s);
  };
  const clearTimers = () => {
    if (timer) win.clearTimeout(timer);
    if (retry) win.clearTimeout(retry);
    timer = null;
    retry = null;
  };
  const writeDraft = () => {
    const draft = { data: latest.data, title: latest.title, baseUpdatedAt: base, savedAt: Date.now() };
    draftMissing = false;
    if (writeJson(storage, draftKey(current.id), draft)) return true;
    if (!storage) return false;
    remove(storage, CACHE_KEY);
    remove(storage, LISTS_KEY);
    if (writeJson(storage, draftKey(current.id), draft)) return true;
    draftMissing = true;
    status('sin_borrador');
    return false;
  };
  const dirty = () => seq !== savedSeq;

  const confirm = (saved, sentSeq) => {
    base = saved.updatedAt;
    current = { ...current, ...saved };
    cacheDiagram(storage, { ...current, data: saved.data ?? latest.data, title: saved.title ?? latest.title });
    if (sentSeq === seq) {
      savedSeq = sentSeq;
      remove(storage, draftKey(current.id));
      status('guardado');
    } else {
      savedSeq = sentSeq;
      writeDraft();
    }
  };

  const goOffline = () => {
    status('sin_conexion');
    if (stopped) return;
    if (retry) win.clearTimeout(retry);
    retry = win.setTimeout(() => {
      retry = null;
      save();
    }, RETRY_MS);
  };

  async function makeCopy(sentSeq, sent) {
    let body = { title: copyTitle(sent.title), space: current.space, frontId: current.frontId ?? null, data: sent.data, clientUuid: `copy-${current.id}-${base}` };
    if (current.template) body = { ...body, frontId: null, template: true };
    let res = await apiFn('/api/diagrams', { method: 'POST', body });
    if (res.status === 400 && body.frontId) {
      body = { ...body, frontId: null, data: unlinked(body.data) };
      res = await apiFn('/api/diagrams', { method: 'POST', body });
    }
    if ((res.status === 201 || res.status === 200) && res.data) {
      remove(storage, draftKey(current.id));
      current = { ...res.data };
      latest = { ...latest, title: res.data.title };
      onCopied(res.data);
      if (res.status === 200 && !sameContent(res.data, { title: body.title, data: body.data })) {
        base = res.data.updatedAt;
        writeDraft();
        return;
      }
      confirm(res.data, sentSeq);
      return;
    }
    if (offline(res.status)) goOffline();
    else status('error');
  }

  async function settleConflict(sentSeq, sent) {
    const res = await apiFn(`/api/diagrams/${current.id}`);
    if (stopped) return;
    if (res.status === 200 && res.data && sameContent(res.data, sent)) {
      confirm(res.data, sentSeq);
      return;
    }
    if (res.status === 200 || res.status === 404) {
      await makeCopy(sentSeq, sent);
      return;
    }
    if (offline(res.status)) goOffline();
    else status('error');
  }

  async function send() {
    const sentSeq = seq;
    const sent = { data: latest.data, title: latest.title };
    status('guardando');
    const res = await apiFn(`/api/diagrams/${current.id}`, { method: 'PUT', body: { title: sent.title, data: sent.data, updatedAt: base } });
    if (stopped && res.status !== 200) return;
    if (res.status === 401) {
      status('error');
      onExpired();
      return;
    }
    if (res.status === 200 && res.data) confirm(res.data, sentSeq);
    else if (res.status === 409) await settleConflict(sentSeq, sent);
    else if (res.status === 404) await makeCopy(sentSeq, sent);
    else if (offline(res.status)) goOffline();
    else status('error');
  }

  function save() {
    if (timer) win.clearTimeout(timer);
    timer = null;
    if (running) return running;
    if (!dirty()) return Promise.resolve();
    running = send().finally(() => {
      running = null;
      if (dirty() && !stopped && !retry && !failed) schedule();
    });
    return running;
  }

  function schedule() {
    if (timer) win.clearTimeout(timer);
    timer = win.setTimeout(() => {
      timer = null;
      save();
    }, delayMs);
  }

  const onOnline = () => {
    if (retry) win.clearTimeout(retry);
    retry = null;
    save();
  };
  win.addEventListener('online', onOnline);

  return {
    change(data, title) {
      latest = { data, title: title ?? latest.title };
      seq += 1;
      failed = false;
      writeDraft();
      if (!retry) schedule();
    },
    async flush() {
      if (retry) {
        win.clearTimeout(retry);
        retry = null;
      }
      if (running) await running;
      if (dirty()) await save();
    },
    pending: () => dirty() || Boolean(running),
    get diagram() {
      return { ...current, updatedAt: base };
    },
    stop() {
      stopped = true;
      clearTimers();
      win.removeEventListener('online', onOnline);
    }
  };
}
