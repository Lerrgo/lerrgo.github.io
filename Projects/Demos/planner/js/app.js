import { ganttLength } from './timeline.js';
import { addDaysIso, todayIso } from './dates.js';
import { renderShell, statusText } from './shell.js';
import { showSplash } from './splash.js';
import { renderHoySkeleton } from './skeleton.js';
import { createStore, loadSnapshot, saveSnapshot } from './store.js';
import { renderHoy } from './views/hoy.js';
import { renderFrontView } from './views/front-view.js';
import { openNoteEditor, openHistorySheet } from './views/note-editor.js';
import { daySummary, isLive } from './derive.js';
import { isSubmitting } from './views/quick-add.js';
import { openClosing, openCloseDay } from './views/closing.js';
import { openMoveSheet } from './views/move-sheet.js';
import { openTaskSheet } from './views/task-sheet.js';
import { renderGantt } from './views/gantt.js';
import { renderReport } from './views/report.js';
import { reportPeriod, reportText } from './report-text.js';
import { openDayList, openFrontList, renderCalendar, tasksOfDay } from './views/calendar.js';
import { createOutbox } from './outbox.js';
import { applyFrontEffects, rememberDetail } from './front-effects.js';
import { openFrontEditor } from './views/front-editor.js';
import { toast } from './toast.js';
import { copyText } from './clipboard.js';
import { renderDiagrams, diagramKey, diagramThumb } from './views/diagrams.js';
import { confirmDialog } from './confirm.js';
import { openSheet } from './sheet.js';
import { el, button } from './dom.js';
import { cacheDiagram, cachedDiagram, cacheList, cachedList, copyTitle, draftIds, forgetDiagram, readDraft } from './diagram-saver.js';
import { openDiagramEditor } from './views/diagram-editor.js';
import { renderParked } from './views/parked.js';
import { renderSettings } from './views/settings.js';
import { icon } from './icons.js';
import { openSearch } from './views/search.js';
import { searchLocal } from './search-local.js';
import { openChecklistEditor, openChecklistPicker, renderTemplates } from './views/templates.js';
import { stripTexts } from './diagram-model.js';
import { createFocusRun } from './focus-run.js';
import { durationText, readGoal, writeGoal } from './focus.js';
import { openFocusSheet } from './views/focus-sheet.js';
import { createTone } from './tone.js';
import { mergeLog } from './log-timeline.js';
import { cascade, flash, forgetMarks, growBars, leaveGhost, playDiff, slideMark, snapshot as rowsNow } from './motion.js';

const SPACE_KEY = 'ldp_space';
const GANTT_KEY = 'ldp_gantt_v1';
const ZOOM_KEYS = ['dias', 'semanas', 'meses'];
const PLAN_KEY = 'ldp_plan_view';
const REPORT_KEY = 'ldp_report_v1';

const readReports = (storage) => {
  try {
    const saved = JSON.parse(storage.getItem(REPORT_KEY) ?? 'null');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

const savedReports = (storage) => {
  const out = {};
  for (const entry of Object.values(readReports(storage))) if (entry?.key && entry.report) out[entry.key] = entry.report;
  return out;
};

const writeReport = (storage, space, key, report) => {
  try {
    storage.setItem(REPORT_KEY, JSON.stringify({ ...readReports(storage), [space]: { key, report } }));
  } catch {
    return;
  }
};
const PLAN_VIEWS = ['gantt', 'calendario'];

const readPlanView = (storage) => {
  try {
    const saved = storage.getItem(PLAN_KEY);
    return PLAN_VIEWS.includes(saved) ? saved : 'gantt';
  } catch {
    return 'gantt';
  }
};

const writePlanView = (storage, view) => {
  try {
    storage.setItem(PLAN_KEY, view);
  } catch {
    return;
  }
};

const readGantt = (storage) => {
  try {
    const saved = JSON.parse(storage.getItem(GANTT_KEY) ?? 'null');
    return { zoom: ZOOM_KEYS.includes(saved?.zoom) ? saved.zoom : null, folded: saved?.folded && typeof saved.folded === 'object' ? saved.folded : {} };
  } catch {
    return { zoom: null, folded: {} };
  }
};

const writeGantt = (storage, value) => {
  try {
    storage.setItem(GANTT_KEY, JSON.stringify(value));
  } catch {
    return;
  }
};
const SPLASH_MAX_MS = 1500;
const REFRESH_GAP_MS = 60 * 1000;
const PEN_MS = 2000;
const RECOVERABLE = [0, 429, 502, 503, 504];
const QUEUE_TRIES = 3;
const TEXT_FIELD = 'input[type="text"], input:not([type]), textarea';
const LEAVE_MS = 220;
const HOLD_MS = 3000;
const DIAGRAM_OFFLINE = 'Sin conexión. Crear un diagrama necesita el servidor.';
const DETAIL_KEY = 'ldp_detail_v1';
const DETAIL_KEEP = 12;

const readDetails = (storage) => {
  try {
    const saved = JSON.parse(storage.getItem(DETAIL_KEY) ?? 'null');
    return saved && typeof saved === 'object' ? saved : {};
  } catch {
    return {};
  }
};

const writeDetail = (storage, frontId, detail) => {
  try {
    storage.setItem(DETAIL_KEY, JSON.stringify(rememberDetail(readDetails(storage), frontId, detail, DETAIL_KEEP)));
  } catch {
    return;
  }
};

const newUuid = () => {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  const bytes = new Uint8Array(16);
  if (globalThis.crypto?.getRandomValues) globalThis.crypto.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
};

const readSpace = (storage) => {
  try {
    return storage.getItem(SPACE_KEY) === 'personal' ? 'personal' : 'trabajo';
  } catch {
    return 'trabajo';
  }
};

const TEMPLATES_KEY = 'ldp_templates_v1';
const readTemplates = (storage) => {
  try {
    return JSON.parse(storage.getItem(TEMPLATES_KEY) ?? '{}') ?? {};
  } catch {
    return {};
  }
};
const saveTemplates = (storage, patch) => {
  try {
    storage.setItem(TEMPLATES_KEY, JSON.stringify({ ...readTemplates(storage), ...patch }));
  } catch {}
};

const writeSpace = (storage, space) => {
  try {
    storage.setItem(SPACE_KEY, space);
  } catch {
    return;
  }
};

const pickSelected = (state, preferred) => {
  const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f));
  const keep = fronts.find((f) => f.id === preferred);
  return (keep ?? fronts.find((f) => f.status === 'activo') ?? fronts[0])?.id ?? null;
};

export async function startApp(root, options) {
  const { win, splashMinMs = 600 } = options;
  const splash = showSplash(root.ownerDocument.body, { win, minMs: splashMinMs });
  return mountApp({ ...options, root, offline: false, splash });
}

async function mountApp(options) {
  const { root, apiFn: rawApi, storage, win, offline, splash, extraActions = () => ({}), now = () => new Date(), clockMs = 60 * 1000, undoMs = 5000, focusTickMs = 1000, stampMs = 20000, motion = null } = options;
  const doc = root.ownerDocument;
  const timers = [];
  let writes = 0;
  let writeSeq = 0;
  const apiFn = async (path, opts = {}) => {
    if (!opts.method || opts.method === 'GET') return rawApi(path, opts);
    writes++;
    writeSeq++;
    try {
      return await rawApi(path, opts);
    } finally {
      writes--;
    }
  };
  const fresh = (seq) => writes === 0 && seq === writeSeq;
  const store = createStore({
    fronts: [],
    tasks: [],
    media: null,
    sync: { lastSyncAt: null, error: null },
    space: readSpace(storage),
    selectedFrontId: null,
    weekOffset: 0,
    weekDir: 0,
    view: 'hoy',
    contextTab: 'bitacora',
    steps: [],
    resumes: {},
    activity: {},
    detail: {},
    frontsOpen: false,
    ganttZoom: readGantt(storage).zoom ?? ((win.innerWidth ?? 1024) <= 1000 ? 'dias' : 'semanas'),
    ganttOffset: 0,
    ganttFolded: readGantt(storage).folded,
    calendarOffset: 0,
    reportMode: 'semana',
    reportOffset: 0,
    reports: savedReports(storage),
    reportStatus: {},
    diagramFrontId: null,
    diagramLists: {},
    diagramStatus: {},
    archivedFronts: [],
    focus: null,
    logOlder: {},
    fullMotion: motion?.full() ?? false,
    systemCalm: motion?.systemCalm() ?? false,
    today: todayIso(now()),
    loaded: false
  });

  const shell = renderShell(root, {
    offline,
    space: store.get().space,
    onNavigate: (place) => {
      if (focusRun.active()) return;
      if (place === 'mas') {
        actions.openMore();
        return;
      }
      const current = store.get().view;
      const same = place === 'plan' ? ['gantt', 'calendario'].includes(current) : place === current;
      if (!same) actions.navigate(place);
    },
    onCloseDay: () => actions.closeDay?.(),
    onSearch: () => actions.openSearch(),
    onSpaceChange: (space) => {
      if (focusRun.active()) return;
      writeSpace(storage, space);
      shell.setSpace(space);
      const next = { ...store.get(), space };
      store.set({ space, selectedFrontId: pickSelected(next, null) });
      if (store.get().view === 'reportes') actions.loadReport();
      if (store.get().view === 'diagramas') actions.setDiagramFront(store.get().selectedFrontId ?? 'none');
    }
  });

  const tone = createTone(win);
  const focusRun = createFocusRun({
    storage,
    root: shell.shell,
    win,
    now,
    tone,
    tickMs: focusTickMs,
    frontName: (id) => store.get().fronts.find((f) => f.id === id && isLive(f))?.name ?? null,
    frontSpace: (id) => store.get().fronts.find((f) => f.id === id)?.space ?? null,
    currentSpace: () => store.get().space,
    syncProblem: () => statusText(store.get().sync?.error ?? null),
    enter: (frontId) => {
      const front = store.get().fronts.find((f) => f.id === frontId);
      const space = front?.space ?? store.get().space;
      if (space !== store.get().space) {
        writeSpace(storage, space);
        shell.setSpace(space);
      }
      store.set({ focus: focusRun.active(), view: 'frentes', space, selectedFrontId: frontId });
      shell.setView('frentes');
      loadDetail(frontId);
    },
    leave: () => {
      store.set({ focus: null });
      shell.setView(store.get().view);
    },
    logMinutes: (frontId, minutes) => actions.addFocusLog(frontId, minutes)
  });
  let focusChecked = false;
  const syncFocus = () => {
    if (focusChecked) return focusRun.check();
    focusChecked = true;
    focusRun.resume();
  };

  let stopped = false;
  const stop = () => {
    stopped = true;
    for (const t of timers) win.clearInterval(t);
    focusRun.stop();
  };

  // El demo no tiene sesión: nunca caduca.
  const expire = () => null;

  const replaceTask = (taskId, patch) =>
    store.set({ tasks: store.get().tasks.map((t) => (t.id === taskId ? { ...t, ...patch } : t)) });

  const loadDetail = async (frontId) => {
    if (!frontId) return;
    const res = await apiFn(`/api/fronts/${frontId}/detail`);
    if (res.status === 401) return expire();
    if (res.status !== 200 || !res.data) return;
    writeDetail(storage, frontId, res.data);
    const fx = withFrontEffects({ steps: store.get().steps, resumes: store.get().resumes, detail: { ...store.get().detail, [frontId]: res.data } });
    const patch = { detail: fx.detail };
    const older = store.get().logOlder?.[frontId];
    if (older) {
      const fresh = new Set((res.data.log ?? []).map((l) => l.id));
      const dropped = (store.get().detail?.[frontId]?.log ?? []).filter((l) => !fresh.has(l.id));
      if (dropped.length) patch.logOlder = { ...store.get().logOlder, [frontId]: { ...older, entries: mergeLog(dropped, older.entries) } };
    }
    store.set(patch);
  };

  let reloadTimer = null;
  const scheduleReload = (frontId) => {
    win.clearTimeout(reloadTimer);
    reloadTimer = win.setTimeout(async () => {
      const seq = writeSeq;
      const res = await apiFn('/api/today');
      if (stopped) return;
      if (res.status === 200) showNotices(res.data);
      if (res.status === 200 && fresh(seq)) apply(res.data);
      else if (res.status === 200 && writes === 0) scheduleReload(frontId);
      if (frontId && store.get().view === 'frentes') loadDetail(frontId);
    }, 250);
  };

  const setSteps = (steps) => store.set({ steps });
  const failed = (res, text) => {
    if (res.status === 401) return expire();
    toast(text, { win });
    return false;
  };
  let closingOpen = false;
  const openClosingFor = (frontId, { afterClose = null } = {}) => {
    const state = store.get();
    const front = state.fronts.find((f) => f.id === frontId);
    if (!front || closingOpen) return;
    closingOpen = true;
    openClosing(front, {
      onClosed: () => {
        closingOpen = false;
        if (afterClose && !stopped) afterClose();
      },
      steps: state.steps,
      tasks: state.tasks,
      resume: state.resumes?.[frontId] ?? null,
      onSave: (input) => actions.saveResume(frontId, input),
      onSkip: () => {}
    });
  };
  const openClosingNow = (frontId) => openClosingFor(frontId);

  const pendingUuids = new Map();
  const reportLoads = new Map();
  const outbox = createOutbox(storage);
  const inFlight = new Set();
  const pendingCount = () => outbox.list().filter((e) => !inFlight.has(e.uuid) && !e.chained).length;
  const waiters = new Map();
  const settle = (uuid, value) => {
    waiters.get(uuid)?.(value);
    waiters.delete(uuid);
  };
  const goOffline = () => {
    for (const e of outbox.list()) if (e.chained) outbox.update(e.uuid, { chained: false, offline: true });
    for (const uuid of [...waiters.keys()]) settle(uuid, 'queued');
  };
  const showPending = () => shell.setPending(pendingCount());
  const frontEntries = () => outbox.list().filter((e) => e.frontId && e.effect);
  const withFrontEffects = (base) => applyFrontEffects(base, frontEntries());
  const queuedFront = (frontId) => outbox.list().some((e) => e.frontId === frontId);
  const frontWrite = async (...args) => Boolean(await frontWriteRaw(...args));
  const frontWriteRaw = async (frontId, { path, method, body, effect, ok = [200, 201], error, onOk = null, wait = false }) => {
    const entry = { uuid: newUuid(), path, method, body, frontId, effect, error };
    const state = store.get();
    const before = { steps: state.steps, resumes: state.resumes, detail: state.detail };
    store.set(applyFrontEffects(state, [entry]));
    if (queuedFront(frontId)) {
      const offline = outbox.list().some((e) => e.frontId === frontId && e.offline);
      const sent = !offline && wait ? new Promise((resolve) => waiters.set(entry.uuid, resolve)) : null;
      enqueue({ ...entry, offline, chained: !offline });
      win.setTimeout(() => flushOutbox(), 0);
      return sent ?? 'queued';
    }
    outbox.push({ ...entry, createdAt: new Date().toISOString() });
    inFlight.add(entry.uuid);
    let res;
    try {
      res = await apiFn(path, { method, body });
    } finally {
      inFlight.delete(entry.uuid);
    }
    if (RECOVERABLE.includes(res.status)) {
      outbox.update(entry.uuid, { offline: true });
      goOffline();
      showPending();
      return 'queued';
    }
    if (res.status === 401) {
      expire();
      return false;
    }
    outbox.remove(entry.uuid);
    if (ok.includes(res.status)) {
      onOk?.(res.data);
      if (outbox.size()) win.setTimeout(() => flushOutbox(), 0);
      return true;
    }
    if (effect?.type === 'step-patch' && effect.undo) undoStepPatch(effect);
    else store.set(before);
    scheduleReload(frontId);
    toast(error, { win });
    return false;
  };
  const undoStepPatch = (effect) =>
    store.set({ steps: store.get().steps.map((s) => (s.id === effect.id ? { ...s, ...effect.undo } : s)) });
  const queuedFor = (taskId) => String(taskId).startsWith('tmp-') || outbox.list().some((e) => e.taskId === taskId);
  const enqueue = (entry) => {
    outbox.push({ ...entry, createdAt: new Date().toISOString() });
    showPending();
  };
  const overlay = (tasks) => {
    let list = tasks;
    for (const entry of outbox.list()) {
      if (entry.create) {
        if (!list.some((t) => t.id === entry.taskId)) list = [...list, entry.create];
      } else if (entry.patch) {
        list = list.map((t) => (t.id === entry.taskId ? { ...t, ...entry.patch } : t));
      }
    }
    return list;
  };
  let flushing = false;
  const flushOutbox = async () => {
    if (flushing || stopped || !outbox.size()) return;
    flushing = true;
    let sentAny = false;
    const warned = new Set();
    try {
      while (outbox.size() && !stopped) {
        const entry = outbox.list()[0];
        if (inFlight.has(entry.uuid)) break;
        const res = await apiFn(entry.path, { method: entry.method, body: entry.body });
        if (RECOVERABLE.includes(res.status)) {
          if (entry.frontId) outbox.update(entry.uuid, { chained: false, offline: true });
          goOffline();
          break;
        }
        if (res.status === 401) {
          expire();
          break;
        }
        if (res.status >= 500 && (entry.tries ?? 0) + 1 < QUEUE_TRIES) {
          outbox.update(entry.uuid, { tries: (entry.tries ?? 0) + 1 });
          break;
        }
        outbox.remove(entry.uuid);
        sentAny = true;
        if (entry.frontId) settle(entry.uuid, res.status < 400 || (res.status === 404 && entry.method === 'DELETE'));
        if (entry.frontId) {
          const gone = res.status === 404 && entry.method === 'DELETE';
          if (res.status >= 400 && !gone) {
            if (entry.effect?.type === 'step-patch' && entry.effect.undo) undoStepPatch(entry.effect);
            scheduleReload(entry.frontId);
            if (!warned.has(`front:${entry.frontId}`)) {
              warned.add(`front:${entry.frontId}`);
              toast(entry.offline || !entry.error ? 'No se pudo enviar un cambio hecho sin conexión.' : entry.error, { win });
            }
          }
          continue;
        }
        if (res.status === 404 && entry.taskId && !entry.tempId && !entry.path.endsWith('/front')) {
          for (const other of outbox.list()) if (other.taskId === entry.taskId) outbox.remove(other.uuid);
        }
        if (entry.tempId) {
          if (res.status === 201 && res.data) {
            outbox.rewrite(entry.tempId, res.data.id);
            renamed.set(entry.tempId, res.data.id);
            store.set({ tasks: overlay([...store.get().tasks.filter((t) => t.id !== entry.tempId && t.id !== res.data.id), res.data]) });
          } else {
            store.set({ tasks: store.get().tasks.filter((t) => t.id !== entry.tempId) });
            if (res.status !== 202) toast('No se pudo crear una tarea guardada sin conexión.', { win });
          }
        } else if (res.status >= 400 && !warned.has(entry.taskId)) {
          warned.add(entry.taskId);
          toast('No se pudo enviar un cambio hecho sin conexión.', { win });
        }
      }
    } finally {
      flushing = false;
      showPending();
    }
    if (sentAny && !outbox.size()) scheduleReload(store.get().selectedFrontId);
  };
  const lanes = new Map();
  const laneSeq = new Map();
  const renamed = new Map();
  const currentId = (id) => renamed.get(id) ?? id;
  const latestTask = (task) => {
    const id = currentId(task.id);
    return id === task.id ? task : store.get().tasks.find((t) => t.id === id) ?? { ...task, id };
  };
  const inLane = (taskId, fn) => {
    const seq = (laneSeq.get(taskId) ?? 0) + 1;
    laneSeq.set(taskId, seq);
    const run = (lanes.get(taskId) ?? Promise.resolve()).then(() => fn(() => laneSeq.get(taskId) === seq));
    lanes.set(taskId, run.catch(() => {}));
    return run;
  };
  const taskWrite = (task, { path, body, apply, revert, error, patch }) => {
    apply();
    const entry = { uuid: body.data.uuid, path, method: body.method ?? 'POST', body: body.data, taskId: task.id, patch };
    return inLane(task.id, async (isLatest) => {
      if (queuedFor(task.id)) {
        enqueue({ ...entry, taskId: currentId(task.id), path: entry.path.split(task.id).join(currentId(task.id)) });
        return true;
      }
      const res = await apiFn(path, { method: entry.method, body: entry.body });
      if (RECOVERABLE.includes(res.status)) {
        enqueue(entry);
        return true;
      }
      if (res.status === 200 || res.status === 202) {
        if (res.status === 200 && res.data && isLatest()) replaceTask(task.id, res.data);
        if (outbox.size()) win.setTimeout(() => flushOutbox(), 0);
        return true;
      }
      if (isLatest()) revert();
      return failed(res, error);
    });
  };
  let diagramEditor = null;
  const frontLanes = new Map();
  const frontSeq = new Map();
  const frontInflight = new Map();
  const frontConfirmed = new Map();
  let openingDiagram = false;
  const orphansChecked = new Set();
  const TASK_ERRORS = { sin_token: 'Falta el token de Todoist.', proyecto_no_encontrado: 'No encuentro el proyecto en Todoist.' };

  const actions = {
    shiftWeek: (n) => {
      const current = store.get().weekOffset;
      const next = n === 0 ? 0 : current + n;
      if (next !== current) store.set({ weekOffset: next, weekDir: Math.sign(next - current) });
    },
    selectFront: (id) => {
      const focus = focusRun.active();
      if (focus && focus.frontId !== id) return;
      store.set({ selectedFrontId: id });
      apiFn('/api/settings/last-front', { method: 'PUT', body: { frontId: id } });
      if (store.get().view === 'frentes') loadDetail(id);
    },
    navigate: (place) => {
      if (focusRun.active() && place !== 'frentes') return;
      const view = place === 'plan' ? readPlanView(storage) : place;
      store.set({ view });
      shell.setView(view);
      if (view === 'frentes') loadDetail(store.get().selectedFrontId);
      if (view === 'reportes') actions.loadReport();
      if (view === 'ajustes') actions.loadVersion();
      if (view === 'plantillas') actions.loadTemplates();
      if (view === 'diagramas') {
        actions.loadDiagramTemplates();
        const state = store.get();
        const valid = state.diagramFrontId === 'none' || [...state.fronts, ...state.archivedFronts].some((f) => f.id === state.diagramFrontId && f.space === state.space);
        if (!valid) store.set({ diagramFrontId: state.selectedFrontId ?? 'none' });
        actions.loadDiagrams();
        actions.loadArchivedFronts();
      }
    },
    loadArchivedFronts: async () => {
      const res = await apiFn('/api/fronts');
      if (res.status === 200 && Array.isArray(res.data?.fronts)) store.set({ archivedFronts: res.data.fronts.filter((f) => f.status === 'archivado') });
    },
    setDiagramFront: (id) => {
      store.set({ diagramFrontId: id || 'none' });
      actions.loadDiagrams();
    },
    openDiagramsFor: (frontId) => {
      store.set({ diagramFrontId: frontId });
      actions.navigate('diagramas');
    },
    loadDiagrams: async () => {
      const state = store.get();
      const frontId = state.diagramFrontId ?? 'none';
      const key = diagramKey(state.space, frontId);
      const setStatus = (value) => store.set({ diagramStatus: { ...store.get().diagramStatus, [key]: value } });
      setStatus('loading');
      const res = await apiFn(`/api/diagrams?space=${state.space}&frontId=${encodeURIComponent(frontId)}`);
      if (res.status === 401) return expire();
      if (res.status === 200 && Array.isArray(res.data?.diagrams)) {
        cacheList(storage, key, res.data.diagrams);
        store.set({ diagramLists: { ...store.get().diagramLists, [key]: res.data.diagrams }, diagramStatus: { ...store.get().diagramStatus, [key]: 'ok' } });
        actions.rescueOrphans();
        return;
      }
      const cached = store.get().diagramLists[key] ?? cachedList(storage, key);
      store.set({ diagramLists: { ...store.get().diagramLists, ...(cached ? { [key]: cached } : {}) }, diagramStatus: { ...store.get().diagramStatus, [key]: 'offline' } });
    },
    setDiagramList: (key, list) => {
      cacheList(storage, key, list);
      store.set({ diagramLists: { ...store.get().diagramLists, [key]: list } });
    },
    newDiagramSheet: () => {
      const state = store.get();
      const key = diagramKey(state.space, state.diagramFrontId);
      if (state.diagramStatus[key] === 'offline') {
        toast(DIAGRAM_OFFLINE, { win });
        return null;
      }
      const form = el('form', 'editor');
      form.noValidate = true;
      const field = el('label', 'field');
      const input = el('input', 'input');
      input.name = 'title';
      input.maxLength = 120;
      field.append(el('span', 'field__label', 'Título'), input);
      const error = el('p', 'editor__general');
      error.setAttribute('role', 'alert');
      const row = el('div', 'editor__actions');
      const create = button('btn-primary', 'Crear');
      create.type = 'submit';
      row.append(create);
      form.append(field);
      let from = null;
      const addFrom = (templates) => {
        if (from || !templates.length) return;
        const fromField = el('label', 'field');
        from = el('select', 'input');
        from.name = 'from';
        const blank = el('option', null, 'En blanco');
        blank.value = '';
        from.append(blank);
        for (const t of templates) {
          const option = el('option', null, t.title);
          option.value = t.id;
          from.append(option);
        }
        fromField.append(el('span', 'field__label', 'Empezar desde'), from);
        if (error.isConnected) error.before(fromField);
        else form.append(fromField);
      };
      addFrom(store.get().diagramTemplates ?? []);
      form.append(error, row);
      if (!from) actions.loadDiagramTemplates?.().then((list) => { if (form.isConnected) addFrom(list ?? []); });
      const sheet = openSheet({ title: 'Nuevo diagrama', content: form, win });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = input.value.trim();
        if (!title) {
          error.textContent = 'Escribe un título.';
          return;
        }
        create.disabled = true;
        const result = await actions.newDiagram(title, from?.value || null);
        create.disabled = false;
        if (result === true) sheet.close();
        else error.textContent = result?.error ?? 'No se pudo crear el diagrama.';
      });
      return sheet;
    },
    newDiagram: async (title, templateId = null) => {
      const state = store.get();
      const frontId = state.diagramFrontId && state.diagramFrontId !== 'none' ? state.diagramFrontId : null;
      const key = diagramKey(state.space, frontId ?? 'none');
      const body = { title, space: state.space, frontId };
      if (templateId) {
        const source = await apiFn(`/api/diagrams/${templateId}`);
        if (source.status === 401) {
          expire();
          return { error: 'La sesión caducó.' };
        }
        if (source.status !== 200 || !source.data?.data) return { error: RECOVERABLE.includes(source.status) ? DIAGRAM_OFFLINE : 'No se pudo leer la plantilla.' };
        body.data = stripTexts(source.data.data);
      }
      const res = await apiFn('/api/diagrams', { method: 'POST', body });
      if (res.status === 401) {
        expire();
        return { error: 'La sesión caducó.' };
      }
      if (res.status !== 201 || !res.data) return { error: RECOVERABLE.includes(res.status) ? DIAGRAM_OFFLINE : 'No se pudo crear el diagrama.' };
      actions.setDiagramList(key, [res.data, ...(store.get().diagramLists[key] ?? []).filter((d) => d.id !== res.data.id)]);
      actions.openDiagram?.(res.data.id, res.data);
      return true;
    },
    loadDiagramTemplates: async () => {
      const res = await apiFn('/api/diagrams?templates=1');
      if (res.status === 401) return expire();
      if (res.status === 200 && res.data) {
        store.set({ diagramTemplates: res.data.diagrams, templatesOffline: false });
        saveTemplates(storage, { diagramTemplates: res.data.diagrams });
      } else if (!store.get().diagramTemplates) store.set({ diagramTemplates: readTemplates(storage).diagramTemplates ?? [], templatesOffline: true });
      return store.get().diagramTemplates ?? [];
    },
    renderDiagramTemplates: (state) => {
      const section = el('div', 'templates__section');
      const head = el('div', 'templates__head');
      head.append(el('h3', 'templates__heading', 'Diagramas'));
      if (!state.compact) {
        const add = button('btn-ghost templates__new-diagram', null, () => actions.newDiagramTemplate());
        add.append(icon('plus', 16), el('span', null, 'Nueva plantilla'));
        head.append(add);
      }
      section.append(head);
      const list = state.diagramTemplates ?? null;
      if (!list) section.append(el('p', 'context__empty', 'Cargando.'));
      else if (!list.length) section.append(el('p', 'context__empty', 'Una plantilla de diagrama guarda solo las formas y las flechas de un flujo que se repite. También puedes convertir un diagrama desde su tarjeta.'));
      else {
        const grid = el('div', 'templates__grid');
        for (const t of list) {
          const tplCard = button('template-card template-card--diagram', null, () => actions.openDiagram(t.id));
          tplCard.append(diagramThumb(t.preview), el('span', 'template-card__name', t.title));
          grid.append(tplCard);
        }
        section.append(grid);
      }
      return section;
    },
    askName: ({ title, label, value = '', confirm }) =>
      new Promise((resolve) => {
        const form = el('form', 'editor');
        form.noValidate = true;
        const field = el('label', 'field');
        const input = el('input', 'input');
        input.name = 'title';
        input.maxLength = 120;
        input.value = value;
        field.append(el('span', 'field__label', label), input);
        const error = el('p', 'editor__general');
        const row = el('div', 'editor__actions');
        const ok = button('btn-primary', confirm);
        ok.type = 'submit';
        row.append(ok);
        form.append(field, error, row);
        let done = false;
        const sheet = openSheet({ title, content: form, win, onClose: () => { if (!done) resolve(null); } });
        form.addEventListener('submit', (e) => {
          e.preventDefault();
          const text = input.value.trim();
          if (!text) {
            error.textContent = 'Escribe un nombre.';
            return;
          }
          done = true;
          resolve(text);
          sheet.close();
        });
      }),
    newDiagramTemplate: async () => {
      const name = await actions.askName({ title: 'Nueva plantilla de diagrama', label: 'Nombre', confirm: 'Crear' });
      if (!name) return null;
      const res = await apiFn('/api/diagrams', { method: 'POST', body: { title: name, space: store.get().space, frontId: null, template: true } });
      if (res.status === 401) return expire();
      if (res.status !== 201 || !res.data) {
        toast(RECOVERABLE.includes(res.status) ? DIAGRAM_OFFLINE : 'No se pudo crear la plantilla.', { win });
        return null;
      }
      store.set({ diagramTemplates: [...(store.get().diagramTemplates ?? []), res.data] });
      return actions.openDiagram(res.data.id, res.data);
    },
    diagramOptions: (diagram) => {
      const box = el('div', 'more');
      let sheet = null;
      let used = false;
      for (const [label, run] of [['Duplicar', () => actions.duplicateDiagram(diagram)], ['Convertir en plantilla', () => actions.convertToTemplate(diagram)]]) {
        box.append(button('more__item', label, () => {
          if (used) return;
          used = true;
          for (const b of box.querySelectorAll('button')) b.disabled = true;
          sheet?.close();
          run();
        }));
      }
      sheet = openSheet({ title: ['Opciones de ', { name: diagram.title }], content: box, win });
      return sheet;
    },
    fullDiagram: async (id) => {
      const res = await apiFn(`/api/diagrams/${id}`);
      if (res.status === 401) {
        expire();
        return null;
      }
      if (res.status !== 200 || !res.data?.data) {
        toast(RECOVERABLE.includes(res.status) ? DIAGRAM_OFFLINE : 'No se pudo leer el diagrama.', { win });
        return null;
      }
      return res.data;
    },
    duplicateDiagram: async (diagram) => {
      const source = await actions.fullDiagram(diagram.id);
      if (!source) return null;
      const res = await apiFn('/api/diagrams', { method: 'POST', body: { title: copyTitle(source.title), space: source.space, frontId: source.frontId ?? null, data: source.data } });
      if (res.status === 401) return expire();
      if (res.status !== 201 || !res.data) {
        toast(RECOVERABLE.includes(res.status) ? DIAGRAM_OFFLINE : 'No se pudo duplicar el diagrama.', { win });
        return null;
      }
      const key = diagramKey(res.data.space, res.data.frontId ?? 'none');
      actions.setDiagramList(key, [res.data, ...(store.get().diagramLists[key] ?? []).filter((d) => d.id !== res.data.id)]);
      toast('Diagrama duplicado', { win });
      return res.data;
    },
    convertToTemplate: async (diagram) => {
      const name = await actions.askName({ title: 'Convertir en plantilla', label: 'Nombre de la plantilla', value: diagram.title, confirm: 'Crear plantilla' });
      if (!name) return null;
      const source = await actions.fullDiagram(diagram.id);
      if (!source) return null;
      const res = await apiFn('/api/diagrams', { method: 'POST', body: { title: name, space: source.space, frontId: null, template: true, data: stripTexts(source.data) } });
      if (res.status === 401) return expire();
      if (res.status !== 201 || !res.data) {
        toast(RECOVERABLE.includes(res.status) ? DIAGRAM_OFFLINE : 'No se pudo crear la plantilla.', { win });
        return null;
      }
      store.set({ diagramTemplates: [...(store.get().diagramTemplates ?? []).filter((t) => t.id !== res.data.id), res.data] });
      toast('Plantilla creada en Plantillas', { win });
      return res.data;
    },
    deleteDiagram: async (diagram) => {
      const yes = await confirmDialog({ title: ['¿Eliminar ', { name: diagram.title }, '?'], body: 'No se puede deshacer.', confirmLabel: 'Eliminar' });
      if (!yes) return false;
      const row = [...shell.body.querySelectorAll('[data-diagram-id]')].find((n) => n.dataset.diagramId === diagram.id);
      row?.classList.add('is-leaving');
      await new Promise((r) => win.setTimeout(r, LEAVE_MS));
      const ok = await actions.destroyDiagram(diagram);
      if (!ok) store.set({ diagramLists: { ...store.get().diagramLists } });
      return ok;
    },
    destroyDiagram: async (diagram) => {
      const key = diagramKey(diagram.space, diagram.frontId ?? 'none');
      const res = await apiFn(`/api/diagrams/${diagram.id}`, { method: 'DELETE' });
      if (res.status === 204 || res.status === 404) {
        forgetDiagram(storage, diagram.id);
        if (diagram.template) store.set({ diagramTemplates: (store.get().diagramTemplates ?? []).filter((d) => d.id !== diagram.id) });
        else actions.setDiagramList(key, (store.get().diagramLists[key] ?? []).filter((d) => d.id !== diagram.id));
        return true;
      }
      if (res.status === 401) expire();
      else toast(RECOVERABLE.includes(res.status) ? 'Sin conexión. Eliminar un diagrama necesita el servidor.' : 'No se pudo eliminar el diagrama.', { win });
      return false;
    },
    openDiagram: async (id, initial = null) => {
      if (diagramEditor || openingDiagram) return null;
      let diagram = initial?.data ? initial : null;
      if (!diagram) {
        openingDiagram = true;
        let res;
        try {
          res = await apiFn(`/api/diagrams/${id}`);
        } finally {
          openingDiagram = false;
        }
        if (res.status === 401) return expire();
        if (res.status === 404) return actions.rescueDiagram(id);
        diagram = res.status === 200 && res.data ? res.data : cachedDiagram(storage, id);
      }
      if (!diagram) {
        toast('Sin conexión. Este diagrama no está guardado en el iPad.', { win });
        return null;
      }
      cacheDiagram(storage, diagram);
      if (diagramEditor) return null;
      const archived = Boolean(diagram.frontId) && !store.get().fronts.some((f) => f.id === diagram.frontId);
      diagramEditor = openDiagramEditor(diagram, {
        getSteps: () => store.get().steps.filter((s) => s.frontId === diagram.frontId),
        actions: {
          renameStep: actions.renameStep,
          createStep: (frontId, text) => actions.createStep(frontId, text, { mustSend: true }),
          sessionExpired: () => actions.sessionExpired(),
          destroyDiagram: async (d) => {
            const ok = await actions.destroyDiagram(d);
            if (ok) diagramEditor = null;
            return ok;
          },
          diagramClosed: () => {
            diagramEditor = null;
            if (store.get().view === 'plantillas') actions.loadDiagramTemplates();
            if (store.get().view === 'diagramas') actions.loadDiagrams();
          },
          diagramCopied: (copy) => {
            const key = diagramKey(copy.space, copy.frontId ?? 'none');
            actions.setDiagramList(key, [copy, ...(store.get().diagramLists[key] ?? []).filter((d) => d.id !== copy.id)]);
          }
        },
        apiFn,
        storage,
        win,
        readOnly: archived
      });
      return diagramEditor;
    },
    rescueOrphans: async () => {
      const known = new Set(Object.values(store.get().diagramLists).flat().map((d) => d.id));
      for (const id of draftIds(storage)) {
        if (known.has(id) || orphansChecked.has(id)) continue;
        orphansChecked.add(id);
        const res = await apiFn(`/api/diagrams/${encodeURIComponent(id)}`);
        if (stopped) return;
        if (res.status === 404) await actions.rescueDiagram(id, { open: false });
      }
    },
    rescueDiagram: async (id, { open = true } = {}) => {
      const draft = readDraft(storage, id);
      const state = store.get();
      const known = Object.values(state.diagramLists).flat().find((d) => d.id === id) ?? cachedDiagram(storage, id);
      if (!draft) {
        forgetDiagram(storage, id);
        toast('Ese diagrama ya no existe.', { win });
        actions.loadDiagrams();
        return null;
      }
      const space = known?.space ?? state.space;
      const frontId = known ? known.frontId ?? null : state.diagramFrontId && state.diagramFrontId !== 'none' ? state.diagramFrontId : null;
      const body = { title: copyTitle(draft.title ?? known?.title ?? 'Diagrama'), space, frontId, data: draft.data, clientUuid: `rescue-${id}-${draft.savedAt ?? draft.baseUpdatedAt ?? 'x'}` };
      let res = await apiFn('/api/diagrams', { method: 'POST', body });
      if (res.status === 400 && frontId) {
        const data = { ...draft.data, nodes: (draft.data.nodes ?? []).map((n) => (n.stepId ? { ...n, stepId: null } : n)) };
        res = await apiFn('/api/diagrams', { method: 'POST', body: { ...body, frontId: null, data } });
      }
      if (res.status === 401) return expire();
      if ((res.status !== 201 && res.status !== 200) || !res.data) {
        toast(RECOVERABLE.includes(res.status) ? 'Sin conexión. Tus cambios siguen guardados en el iPad.' : 'No se pudo recuperar el diagrama.', { win });
        return null;
      }
      forgetDiagram(storage, id);
      const key = diagramKey(res.data.space, res.data.frontId ?? 'none');
      actions.setDiagramList(key, [res.data, ...(store.get().diagramLists[key] ?? []).filter((d) => d.id !== id && d.id !== res.data.id)]);
      if (!open) {
        toast(`Un diagrama eliminado en otro dispositivo tenía cambios sin enviar; quedaron en ${res.data.title}`, { win, ms: 6000 });
        return res.data;
      }
      toast('Ese diagrama ya no existe; tus cambios quedaron en una copia', { win, ms: 5000 });
      return actions.openDiagram(res.data.id, res.data);
    },
    sessionExpired: () => {
      diagramEditor?.close();
      diagramEditor = null;
      expire();
    },
    createStep: async (frontId, text, { mustSend = false } = {}) => {
      const at = now().toISOString();
      const own = store.get().steps.filter((x) => x.frontId === frontId);
      const step = { id: newUuid(), frontId, text, done: false, sort: own.length ? Math.max(...own.map((x) => x.sort)) + 1 : 0, updatedAt: at, doneAt: null };
      const ok = await frontWriteRaw(frontId, {
        path: `/api/fronts/${frontId}/steps`,
        method: 'POST',
        body: { text, id: step.id, at },
        effect: { type: 'step-add', step },
        error: 'No se pudo crear el paso.',
        wait: mustSend,
        onOk: (saved) => {
          if (saved) setSteps(store.get().steps.map((x) => (x.id === saved.id ? saved : x)));
          scheduleReload(frontId);
        }
      });
      if (ok === 'queued' && mustSend) {
        toast('Sin conexión: el paso quedó creado y se envía solo; vincúlalo cuando haya conexión.', { win, ms: 5000 });
        return null;
      }
      return ok ? step : null;
    },
    loadReport: () => {
      const state = store.get();
      const period = reportPeriod(state.reportMode, state.today, state.reportOffset);
      const key = `${state.space}|${period.from}|${period.to}`;
      if (reportLoads.has(key)) return reportLoads.get(key);
      const setStatus = (value) => store.set({ reportStatus: { ...store.get().reportStatus, [key]: value } });
      const run = (async () => {
        setStatus('loading');
        const res = await apiFn(`/api/report?from=${period.from}&to=${period.to}&space=${state.space}`);
        if (res.status === 401) return expire();
        if (res.status === 200 && res.data) {
          writeReport(storage, state.space, key, res.data);
          store.set({ reports: { ...store.get().reports, [key]: res.data }, reportStatus: { ...store.get().reportStatus, [key]: 'ok' } });
        }
        else setStatus('offline');
      })().finally(() => reportLoads.delete(key));
      reportLoads.set(key, run);
      return run;
    },
    setReportMode: (reportMode) => {
      store.set({ reportMode, reportOffset: 0 });
      actions.loadReport();
    },
    shiftReport: (n) => {
      store.set({ reportOffset: n === 0 ? 0 : store.get().reportOffset + n });
      actions.loadReport();
    },
    copyReport: async () => {
      const state = store.get();
      const period = reportPeriod(state.reportMode, state.today, state.reportOffset);
      const key = `${state.space}|${period.from}|${period.to}`;
      if (state.reportStatus[key] === 'loading') {
        toast('El reporte se está actualizando.', { win });
        return false;
      }
      const report = state.reports[key];
      if (!report) {
        toast('No hay reporte para copiar.', { win });
        return false;
      }
      const text = reportText(report, period, state.space === 'personal' ? 'Personal' : 'Trabajo');
      if (!(await copyText(text, { win, doc }))) {
        toast('No se pudo copiar el reporte.', { win });
        return false;
      }
      toast('Reporte copiado', { win });
      return true;
    },
    openReportTask: (id) => {
      const task = store.get().tasks.find((t) => t.id === id);
      if (task) actions.openTaskSheet(task);
    },
    setGanttZoom: (ganttZoom) => {
      store.set({ ganttZoom, ganttOffset: 0 });
      writeGantt(storage, { zoom: ganttZoom, folded: store.get().ganttFolded });
    },
    shiftGantt: (n) => store.set({ ganttOffset: n === 0 ? 0 : store.get().ganttOffset + n }),
    toggleGanttFold: (frontId) => {
      const folded = { ...store.get().ganttFolded };
      if (folded[frontId]) delete folded[frontId];
      else folded[frontId] = true;
      store.set({ ganttFolded: folded });
      writeGantt(storage, { zoom: store.get().ganttZoom, folded });
    },
    setPlanView: (view) => {
      if (!PLAN_VIEWS.includes(view)) return;
      writePlanView(storage, view);
      actions.navigate(view);
    },
    openGanttAt: (weekOffset = 0) => {
      writePlanView(storage, 'gantt');
      const narrow = (win.innerWidth ?? 1024) <= 900;
      store.set(narrow ? { ganttZoom: 'dias', ganttOffset: weekOffset } : { ganttZoom: 'semanas', ganttOffset: Math.floor(weekOffset / 4) });
      actions.navigate('gantt');
    },
    shiftCalendar: (n) => store.set({ calendarOffset: n === 0 ? 0 : store.get().calendarOffset + n }),
    openDayList: (day) => {
      const state = store.get();
      openDayList(day, tasksOfDay(state.tasks, state.space, day), { actions });
    },
    openFrontList: (week) => {
      const state = store.get();
      const fronts = state.fronts.filter((f) => f.space === state.space && isLive(f) && f.startDate && f.startDate <= week[6] && (f.endDate ?? f.startDate) >= week[0]);
      openFrontList(fronts);
    },
    openFrontFromGantt: (frontId) => {
      actions.navigate('frentes');
      actions.selectFront(frontId);
    },
    planFront: (front, { startDate = null, endDate = null }) => {
      const previous = { startDate: front.startDate ?? null, endDate: front.endDate ?? null };
      if (previous.startDate === startDate && previous.endDate === endDate) return Promise.resolve(true);
      const setDates = (dates) => store.set({ fronts: store.get().fronts.map((f) => (f.id === front.id ? { ...f, ...dates } : f)) });
      if (!frontInflight.get(front.id)) frontConfirmed.set(front.id, previous);
      frontInflight.set(front.id, (frontInflight.get(front.id) ?? 0) + 1);
      setDates({ startDate, endDate });
      const seq = (frontSeq.get(front.id) ?? 0) + 1;
      frontSeq.set(front.id, seq);
      const isLatest = () => frontSeq.get(front.id) === seq;
      const run = (frontLanes.get(front.id) ?? Promise.resolve()).then(async () => {
        const res = await apiFn(`/api/fronts/${front.id}`, { method: 'PATCH', body: { startDate, endDate, planning: true } });
        frontInflight.set(front.id, frontInflight.get(front.id) - 1);
        if (res.status === 200 && res.data) {
          frontConfirmed.set(front.id, { startDate: res.data.startDate ?? null, endDate: res.data.endDate ?? null });
          if (isLatest()) {
            store.set({ fronts: store.get().fronts.map((f) => (f.id === front.id ? res.data : f)) });
            toast('Fechas cambiadas', { win, ms: 5000, action: { label: 'Deshacer', onClick: () => actions.planFront({ ...front, startDate, endDate }, previous) } });
          }
          return true;
        }
        if (isLatest()) setDates(frontConfirmed.get(front.id) ?? previous);
        return failed(res, 'No se pudieron cambiar las fechas del frente.');
      });
      frontLanes.set(front.id, run.catch(() => false));
      return run;
    },
    setContextTab: (contextTab) => store.set({ contextTab }),
    openClosingNow,
    toggleFronts: () => store.set({ frontsOpen: !store.get().frontsOpen }),
    openMoveTo: (task) => openMoveSheet(task, store.get().fronts, { onPick: (frontId) => actions.assignTask(task.id, frontId) }),
    closeDay: () => {
      const state = store.get();
      openCloseDay(state.fronts, { activity: state.activity ?? {}, resumes: state.resumes ?? {}, today: state.today, onWrite: (front) => openClosingFor(front.id, { afterClose: () => actions.closeDay() }) });
    },
    togglePause: async (front) => {
      const status = front.status === 'pausa' ? 'activo' : 'pausa';
      const res = await apiFn(`/api/fronts/${front.id}`, { method: 'PATCH', body: { status } });
      if (res.status !== 200) return failed(res, 'No se pudo cambiar el estado.');
      store.set({ fronts: store.get().fronts.map((f) => (f.id === front.id ? res.data : f)) });
      return true;
    },
    addStep: async (frontId, text) => Boolean(await actions.createStep(frontId, text)),
    toggleStep: (step) => {
      const done = !step.done;
      const at = now().toISOString();
      return frontWrite(step.frontId, {
        path: `/api/steps/${step.id}`,
        method: 'PATCH',
        body: { done, at },
        effect: { type: 'step-patch', id: step.id, patch: { done, doneAt: done ? at : null }, undo: { done: step.done, doneAt: step.doneAt ?? null } },
        ok: [200],
        error: 'No se pudo marcar el paso.',
        onOk: () => scheduleReload(step.frontId)
      });
    },
    renameStep: (step, text) =>
      frontWrite(step.frontId, {
        path: `/api/steps/${step.id}`,
        method: 'PATCH',
        body: { text },
        effect: { type: 'step-patch', id: step.id, patch: { text } },
        ok: [200],
        error: 'No se pudo renombrar el paso.',
        onOk: () => scheduleReload(step.frontId)
      }),
    deleteStep: (step) =>
      frontWrite(step.frontId, {
        path: `/api/steps/${step.id}`,
        method: 'DELETE',
        effect: { type: 'step-delete', id: step.id },
        ok: [204, 404],
        error: 'No se pudo borrar el paso.',
        onOk: () => scheduleReload(step.frontId)
      }),
    reorderSteps: (frontId, ids) =>
      frontWrite(frontId, {
        path: `/api/fronts/${frontId}/steps/order`,
        method: 'PUT',
        body: { ids },
        effect: { type: 'step-order', frontId, ids },
        ok: [204],
        error: 'No se pudo ordenar.',
        onOk: () => scheduleReload(frontId)
      }),
    addLog: (frontId, text) => {
      const at = now().toISOString();
      const entry = { id: newUuid(), frontId, kind: 'manual', text, createdAt: at };
      return frontWrite(frontId, {
        path: `/api/fronts/${frontId}/log`,
        method: 'POST',
        body: { text, id: entry.id, at },
        effect: { type: 'log-add', entry },
        error: 'No se pudo anotar.',
        onOk: () => scheduleReload(frontId)
      });
    },
    addFocusLog: (frontId, minutes) => {
      const at = now().toISOString();
      const entry = { id: newUuid(), frontId, kind: 'foco', text: durationText(minutes), createdAt: at, ref: null };
      return frontWrite(frontId, {
        path: `/api/fronts/${frontId}/log`,
        method: 'POST',
        body: { kind: 'foco', minutes, id: entry.id, at },
        effect: { type: 'log-add', entry },
        error: 'No se pudo anotar el foco.',
        onOk: () => scheduleReload(frontId)
      });
    },
    openFocusSheet: (front) =>
      openFocusSheet({
        front,
        goal: readGoal(storage),
        onStart: (goal) => {
          tone.unlock();
          writeGoal(storage, goal);
          focusRun.start(front.id, goal);
        }
      }),
    endFocus: () => focusRun.end(),
    loadVersion: async () => {
      const res = await apiFn('/api/health');
      if (res.data?.version) store.set({ appVersion: res.data.version });
    },
    setFullMotion: (on) => {
      motion?.setFull(on);
      store.set({ fullMotion: on });
    },
    loadOlderLog: async (frontId) => {
      const state = store.get();
      const current = state.logOlder?.[frontId] ?? { entries: [], more: true, loading: false };
      if (current.loading) return;
      const setOlder = (value) => store.set({ logOlder: { ...store.get().logOlder, [frontId]: value } });
      const pending = new Set(frontEntries().flatMap((e) => [].concat(e.effect)).filter((f) => f?.type === 'log-add').map((f) => f.entry.id));
      const offset = mergeLog(state.detail?.[frontId]?.log ?? [], current.entries).filter((e) => !pending.has(e.id)).length;
      setOlder({ ...current, loading: true });
      const res = await apiFn(`/api/fronts/${frontId}/log?offset=${offset}`);
      if (res.status === 401) return expire();
      if (res.status !== 200 || !Array.isArray(res.data?.log)) {
        setOlder({ ...current, loading: false });
        toast(res.status === 0 ? 'Sin conexión. Las entradas anteriores necesitan el servidor.' : 'No se pudieron traer las entradas anteriores.', { win });
        return;
      }
      setOlder({ entries: [...current.entries, ...res.data.log], more: Boolean(res.data.more), loading: false });
    },
    saveNote: (frontId, note, input, id = newUuid(), createdAt = null) => {
      const at = createdAt ?? now().toISOString();
      if (note) {
        return frontWrite(frontId, {
          path: `/api/notes/${note.id}`,
          method: 'PATCH',
          body: input,
          effect: { type: 'note-save', note: { ...note, ...input, updatedAt: at } },
          ok: [200],
          error: 'No se pudo guardar la nota.',
          onOk: () => scheduleReload(frontId)
        });
      }
      const fresh = { id, frontId, title: input.title, body: input.body ?? '', createdAt: at, updatedAt: at };
      return frontWrite(frontId, {
        path: `/api/fronts/${frontId}/notes`,
        method: 'POST',
        body: { ...input, id: fresh.id, at },
        effect: { type: 'note-save', note: fresh },
        error: 'No se pudo guardar la nota.',
        onOk: () => scheduleReload(frontId)
      });
    },
    deleteNote: (frontId, note) =>
      frontWrite(frontId, {
        path: `/api/notes/${note.id}`,
        method: 'DELETE',
        effect: { type: 'note-delete', id: note.id },
        ok: [204, 404],
        error: 'No se pudo borrar la nota.',
        onOk: () => {
          scheduleReload(frontId);
          loadDetail(frontId);
        }
      }),
    saveResume: (frontId, input) => {
      const at = now().toISOString();
      const state = store.get();
      const id = newUuid();
      const newStepId = input.newStepText ? newUuid() : null;
      const pending = state.steps.filter((x) => x.frontId === frontId && !x.done).sort((a, b) => a.sort - b.sort);
      const effects = [];
      let next = null;
      if (newStepId) {
        const sort = pending.length ? pending[0].sort - 1 : 0;
        effects.push({ type: 'step-add', step: { id: newStepId, frontId, text: input.newStepText, done: false, sort, updatedAt: at, doneAt: null } });
        next = { kind: 'step', id: newStepId, label: input.newStepText };
      } else if (input.nextStepId) {
        const chosen = state.steps.find((x) => x.id === input.nextStepId);
        next = chosen ? { kind: 'step', id: chosen.id, label: chosen.text } : null;
      } else if (input.nextTaskId) {
        const task = state.tasks.find((t) => t.id === input.nextTaskId);
        next = task ? { kind: 'task', id: task.id, label: task.content } : null;
      }
      if (!next && pending[0]) next = { kind: 'step', id: pending[0].id, label: pending[0].text };
      effects.push({ type: 'resume-add', resume: { id, frontId, text: input.text, createdAt: at, next } });
      return frontWrite(frontId, {
        path: `/api/fronts/${frontId}/resume`,
        method: 'POST',
        body: { ...input, id, at, ...(newStepId ? { newStepId } : {}) },
        effect: effects,
        error: 'No se pudo guardar la nota de Retomar.',
        onOk: (saved) => {
          if (saved) store.set({ resumes: { ...store.get().resumes, [frontId]: saved } });
          scheduleReload(frontId);
        }
      });
    },
    openNote: (front, note, draft = null) => {
      const id = note?.id ?? newUuid();
      let current = note;
      return openNoteEditor(note, {
        draft,
        onSave: async (input) => {
          const ok = await actions.saveNote(front.id, current, input, id);
          if (ok && !current) current = { id, frontId: front.id, ...input };
          return ok;
        },
        onDelete: (n) => actions.removeNoteSoon(front.id, n),
        onFailed: (kept) => actions.openNote(front, current, kept)
      });
    },
    removeNoteSoon: (frontId, note) => {
      const row = [...shell.body.querySelectorAll('.note-row')].find((n) => n.dataset.noteId === note.id);
      row?.classList.add('is-leaving');
      win.setTimeout(() => {
        let undone = false;
        const latest = store.get().detail?.[frontId]?.notes?.find((n) => n.id === note.id) ?? note;
        actions.deleteNote(frontId, latest);
        toast('Nota borrada', {
          win,
          ms: undoMs,
          action: {
            label: 'Deshacer',
            onClick: () => {
              if (undone) return;
              undone = true;
              actions.saveNote(frontId, null, { title: latest.title, body: latest.body ?? '' }, latest.id, latest.createdAt ?? null);
            }
          }
        });
      }, LEAVE_MS);
    },
    completeAllSteps: (frontId) => {
      const pending = store.get().steps.filter((x) => x.frontId === frontId && !x.done);
      if (!pending.length) return;
      for (const item of pending) actions.toggleStep(item);
      const ids = pending.map((x) => x.id);
      toast(pending.length === 1 ? '1 paso completado' : `${pending.length} pasos completados`, {
        win,
        ms: undoMs,
        action: {
          label: 'Deshacer',
          onClick: () => {
            for (const id of ids) {
              const current = store.get().steps.find((x) => x.id === id);
              if (current?.done) actions.toggleStep(current);
            }
          }
        }
      });
    },
    setFrontStatus: async (id, status) => actions.patchFront(id, { status }),
    patchFront: async (id, body) => {
      const res = await apiFn(`/api/fronts/${id}`, { method: 'PATCH', body });
      if (res.status === 401) {
        expire();
        return null;
      }
      if (res.status !== 200 || !res.data) {
        toast(RECOVERABLE.includes(res.status) ? 'Sin conexión. Intenta de nuevo con red.' : 'No se pudo cambiar el frente.', { win });
        return null;
      }
      const saved = res.data;
      const state = store.get();
      const fronts = [...state.fronts.filter((f) => f.id !== id), saved].sort((a, b) => (a.sort ?? 0) - (b.sort ?? 0));
      const archivedFronts = (state.archivedFronts ?? []).filter((f) => f.id !== id);
      const next = { ...state, fronts };
      store.set({ fronts, archivedFronts, selectedFrontId: pickSelected(next, state.selectedFrontId === id && !isLive(saved) ? null : state.selectedFrontId) });
      return saved;
    },
    hideFront: async (id) => {
      const saved = await actions.setFrontStatus(id, 'oculto');
      if (saved) toast('Frente oculto', { win });
      return Boolean(saved);
    },
    showFront: async (id) => {
      const archived = (store.get().archivedFronts ?? []).some((f) => f.id === id);
      return Boolean(await actions.patchFront(id, archived ? { status: 'activo' } : { hidden: false }));
    },
    openSearch: () => {
      if (focusRun.active()) return null;
      const state = store.get();
      return openSearch({
        win,
        fronts: state.fronts.filter((f) => f.space === state.space),
        fetchResults: async (q) => {
          const space = store.get().space;
          const res = await apiFn(`/api/search?q=${encodeURIComponent(q)}&space=${space}`);
          if (res.status === 401) {
            expire();
            return { groups: {} };
          }
          if (res.status === 200 && res.data?.groups) return { groups: res.data.groups };
          if (RECOVERABLE.includes(res.status)) return { groups: searchLocal(store.get(), q), offline: true };
          return { groups: {}, failed: true };
        },
        onPick: (item) => actions.goToResult(item)
      });
    },
    goToResult: async (item) => {
      const openFront = (frontId) => {
        if (!frontId) return null;
        if (store.get().view !== 'frentes') actions.navigate('frentes');
        if (store.get().selectedFrontId !== frontId) actions.selectFront(frontId);
        return store.get().fronts.find((f) => f.id === frontId) ?? null;
      };
      if (item.type === 'diagram') return actions.openDiagram(item.id);
      if (item.type === 'task') {
        const task = store.get().tasks.find((t) => t.id === item.id);
        if (task) return actions.openTaskSheet(task);
        toast('Esa tarea ya no está en la app.', { win });
        return null;
      }
      const front = openFront(item.frontId);
      if (!front) return null;
      if (item.type === 'step') {
        store.set({ foundStepId: item.id });
        win.setTimeout(() => {
          if (store.get().foundStepId === item.id) store.set({ foundStepId: null });
        }, 2500);
        win.setTimeout(() => doc.querySelector('.step-row.is-found')?.scrollIntoView?.({ block: 'center' }), 0);
        return null;
      }
      if (item.type === 'note') {
        actions.setContextTab('notas');
        await loadDetail(front.id);
        const note = store.get().detail?.[front.id]?.notes?.find((n) => n.id === item.id);
        if (note) actions.openNote(front, note);
        return null;
      }
      if (item.type === 'log') {
        actions.setContextTab('bitacora');
        store.set({ foundLogId: item.id });
        await loadDetail(front.id);
        win.setTimeout(() => {
          if (store.get().foundLogId === item.id) store.set({ foundLogId: null });
        }, 2500);
        win.setTimeout(() => doc.querySelector('.log-row.is-found')?.scrollIntoView?.({ block: 'center' }), 0);
        return null;
      }
      if (item.type === 'resume' && !item.latest) {
        await loadDetail(front.id);
        actions.openHistory(front);
      }
      return null;
    },
    loadChecklists: async () => {
      const res = await apiFn('/api/checklists');
      if (res.status === 401) return expire();
      if (res.status === 200 && res.data) {
        store.set({ checklists: res.data.checklists, templatesOffline: false });
        saveTemplates(storage, { checklists: res.data.checklists });
      } else if (!store.get().checklists) store.set({ checklists: readTemplates(storage).checklists ?? [], templatesOffline: true });
      return store.get().checklists ?? [];
    },
    loadTemplates: () => {
      actions.loadChecklists();
      actions.loadDiagramTemplates?.();
    },
    editChecklist: (checklist) =>
      openChecklistEditor(checklist, {
        onSave: async (input) => {
          const res = checklist
            ? await apiFn(`/api/checklists/${checklist.id}`, { method: 'PUT', body: input })
            : await apiFn('/api/checklists', { method: 'POST', body: input });
          if (res.status === 401) {
            expire();
            return false;
          }
          if (res.status !== 200 && res.status !== 201) return false;
          const rest = (store.get().checklists ?? []).filter((c) => c.id !== res.data.id);
          store.set({ checklists: [...rest, res.data].sort((a, b) => a.name.localeCompare(b.name, 'es')) });
          return true;
        },
        onDelete: async (c) => {
          const res = await apiFn(`/api/checklists/${c.id}`, { method: 'DELETE' });
          if (res.status === 204 || res.status === 404) store.set({ checklists: (store.get().checklists ?? []).filter((x) => x.id !== c.id) });
          else toast('No se pudo borrar la checklist.', { win });
        }
      }),
    chooseChecklist: async (frontId) => {
      const list = store.get().checklists ?? (await actions.loadChecklists());
      return openChecklistPicker(list ?? [], {
        onPick: (c) => actions.applyChecklist(frontId, c.id),
        onGoToTemplates: () => actions.navigate('plantillas')
      });
    },
    applyChecklist: async (frontId, checklistId) => {
      const res = await apiFn(`/api/fronts/${frontId}/steps/from-checklist`, { method: 'POST', body: { checklistId } });
      if (res.status === 401) return expire();
      if (res.status === 201 && res.data?.steps) {
        const ids = new Set(res.data.steps.map((x) => x.id));
        setSteps([...store.get().steps.filter((x) => !ids.has(x.id)), ...res.data.steps]);
        scheduleReload(frontId);
        return true;
      }
      if (res.status === 409) toast('Ese frente ya tiene pasos; la plantilla solo se usa en frentes sin pasos.', { win });
      else toast(RECOVERABLE.includes(res.status) ? 'Sin conexión. Usar una plantilla necesita el servidor.' : 'No se pudo usar la plantilla.', { win });
      return false;
    },
    openMore: () => {
      const phone = Boolean(win.matchMedia?.('(max-width: 700px)').matches);
      const box = el('div', 'more');
      const items = [['reportes', 'Reportes', 'chart-line'], ...(phone ? [['plantillas', 'Plantillas', 'layout-template']] : []), ['ocultos', 'Frentes ocultos y archivados', 'archive'], ['ajustes', 'Ajustes', 'history']];
      let sheet = null;
      for (const [place, label, glyph] of items) {
        const item = button('more__item', null, () => {
          sheet?.close();
          actions.navigate(place);
        });
        item.append(icon(glyph, 18), el('span', null, label));
        box.append(item);
      }
      sheet = openSheet({ title: 'Más', content: box, win });
    },
    openHistory: (front) => openHistorySheet(front, store.get().detail?.[front.id]?.history ?? [], store.get().today),
    createTask: async (frontId, { content, due = null, priority = null }) => {
      const key = `${frontId}|${content}|${due}|${priority}`;
      const uuid = pendingUuids.get(key) ?? newUuid();
      pendingUuids.set(key, uuid);
      const res = await apiFn(`/api/fronts/${frontId}/tasks`, { method: 'POST', body: { uuid, content, due, priority } });
      if (res.status === 202) {
        pendingUuids.delete(key);
        toast('La tarea ya está en Todoist; aparecerá al sincronizar.', { win });
        scheduleReload(frontId);
        return true;
      }
      if (res.status !== 201) return failed(res, TASK_ERRORS[res.data?.error] ?? 'No se pudo crear la tarea en Todoist.');
      pendingUuids.delete(key);
      store.set({ tasks: [...store.get().tasks.filter((t) => t.id !== res.data.id), res.data] });
      scheduleReload(frontId);
      return true;
    },
    openTaskSheet: (task, { due = null } = {}) => {
      const state = store.get();
      openTaskSheet(task, {
        due,
        fronts: state.fronts,
        space: task?.space ?? state.space,
        today: state.today,
        onSave: (payload) => (task ? actions.updateTask(task, payload) : actions.createTaskFull({ ...payload, space: state.space })),
        onComplete: () => actions.completeTask(task),
        onReopen: () => actions.reopenTask(task)
      });
    },
    createTaskFull: async ({ content, space, frontId = null, due = null, dueTime = null, priority = null }) => {
      const key = `${space}|${frontId}|${content}|${due}|${dueTime}|${priority}`;
      const uuid = pendingUuids.get(key) ?? newUuid();
      pendingUuids.set(key, uuid);
      const res = await apiFn('/api/tasks', { method: 'POST', body: { uuid, content, space, frontId, due, dueTime, priority } });
      if (res.status === 401) {
        expire();
        return { error: 'La sesión caducó.' };
      }
      if (res.status === 202) {
        pendingUuids.delete(key);
        toast('La tarea ya está en Todoist; aparecerá al sincronizar.', { win });
        scheduleReload(frontId);
        return true;
      }
      if (RECOVERABLE.includes(res.status)) {
        pendingUuids.delete(key);
        const today = store.get().today;
        const dueDate = due === 'hoy' ? today : due === 'manana' ? addDaysIso(today, 1) : due;
        const tempId = `tmp-${uuid}`;
        const temp = { id: tempId, content, priority: priority ?? 4, dueDate, dueTime: dueDate ? dueTime : null, startDate: null, space, frontId, assignedAt: null, completedAt: null };
        store.set({ tasks: [...store.get().tasks, temp] });
        enqueue({ uuid, path: '/api/tasks', method: 'POST', body: { uuid, content, space, frontId, due, dueTime, priority }, taskId: tempId, tempId, create: temp });
        return true;
      }
      if (res.status !== 201) return { error: TASK_ERRORS[res.data?.error] ?? 'No se pudo crear la tarea en Todoist.' };
      pendingUuids.delete(key);
      store.set({ tasks: [...store.get().tasks.filter((t) => t.id !== res.data.id), res.data] });
      scheduleReload(frontId);
      return true;
    },
    updateTask: async (given, payload) => {
      const task = latestTask(given);
      const changes = {};
      const before = {};
      const map = { content: 'content', due: 'dueDate', dueTime: 'dueTime', priority: 'priority', startDate: 'startDate' };
      for (const [key, field] of Object.entries(map)) {
        if (!(key in payload)) continue;
        changes[field] = key === 'priority' ? payload.priority ?? 4 : payload[key];
        before[field] = task[field] ?? null;
      }
      if ('dueDate' in changes && !changes.dueDate) changes.dueTime = null;
      const moves = 'frontId' in payload;
      let ok = true;
      if (Object.keys(changes).length) {
        const previous = Object.fromEntries(Object.keys(changes).map((k) => [k, task[k] ?? null]));
        ok = await taskWrite(task, {
          path: `/api/tasks/${task.id}`,
          body: { method: 'PATCH', data: { uuid: newUuid(), changes, before } },
          patch: changes,
          apply: () => replaceTask(task.id, changes),
          revert: () => replaceTask(task.id, previous),
          error: 'No se pudo guardar la tarea.'
        });
      }
      if (moves) await actions.assignTask(task.id, payload.frontId);
      return ok === false ? { error: 'No se pudo guardar la tarea.' } : true;
    },
    completeTask: (given) => {
      const task = latestTask(given);
      const at = now().toISOString();
      const result = taskWrite(task, {
        path: `/api/tasks/${task.id}/complete`,
        body: { data: { uuid: newUuid() } },
        patch: { completedAt: at },
        apply: () => replaceTask(task.id, { completedAt: at }),
        revert: () => replaceTask(task.id, { completedAt: null }),
        error: 'No se pudo completar la tarea.'
      });
      toast('Tarea completada', { win, ms: 5000, action: { label: 'Deshacer', onClick: () => actions.reopenTask({ ...task, completedAt: at }) } });
      return result;
    },
    reopenTask: (given) => {
      const task = latestTask(given);
      const was = task.completedAt;
      return taskWrite(task, {
        path: `/api/tasks/${task.id}/reopen`,
        body: { data: { uuid: newUuid() } },
        patch: { completedAt: null },
        apply: () => replaceTask(task.id, { completedAt: null }),
        revert: () => replaceTask(task.id, { completedAt: was }),
        error: 'No se pudo reabrir la tarea.'
      });
    },
    openFrontEditor: async (front) => {
      if (!front && !store.get().checklists) {
        try {
          await actions.loadChecklists();
        } catch {}
      }
      return openFrontEditor(front, {
        space: store.get().space,
        checklists: store.get().checklists ?? [],
        onSave: async (input) => {
          const { checklistId = null, ...body } = input;
          const res = front
            ? await apiFn(`/api/fronts/${front.id}`, { method: 'PATCH', body })
            : await apiFn('/api/fronts', { method: 'POST', body });
          if (res.status === 200 || res.status === 201) {
            const saved = res.data;
            const fronts = front ? store.get().fronts.map((f) => (f.id === saved.id ? saved : f)) : [...store.get().fronts, saved];
            store.set({ fronts, selectedFrontId: saved.id });
            if (!front) actions.selectFront(saved.id);
            if (!front && checklistId) await actions.applyChecklist(saved.id, checklistId);
            return { ok: true };
          }
          if (res.status === 400) return { ok: false, field: res.data?.field ?? null };
          return { ok: false, field: null };
        },
        onHide: (id) => actions.hideFront(id),
        onArchive: async (id) => {
          const res = await apiFn(`/api/fronts/${id}`, { method: 'PATCH', body: { status: 'archivado' } });
          if (res.status !== 200) {
            toast('No se pudo archivar el frente.', { win });
            return;
          }
          const fronts = store.get().fronts.filter((f) => f.id !== id);
          const tasks = store.get().tasks.map((t) => (t.frontId === id ? { ...t, frontId: null } : t));
          const next = { ...store.get(), fronts, tasks };
          store.set({ fronts, tasks, selectedFrontId: pickSelected(next, null) });
        }
      });
    },
    assignTask: async (givenId, frontId) => {
      const taskId = currentId(givenId);
      const current = store.get().tasks.find((t) => t.id === taskId);
      if (!current || current.frontId === frontId) return;
      const previous = { frontId: current.frontId, assignedAt: current.assignedAt };
      replaceTask(taskId, { frontId, assignedAt: now().toISOString() });
      const entry = { uuid: newUuid(), path: `/api/tasks/${taskId}/front`, method: 'PUT', body: { frontId }, taskId, patch: { frontId } };
      if (queuedFor(taskId)) {
        enqueue(entry);
        return;
      }
      const res = await apiFn(entry.path, { method: 'PUT', body: { frontId } });
      if (RECOVERABLE.includes(res.status)) {
        enqueue(entry);
        return;
      }
      if (res.status === 200 && res.data) {
        replaceTask(taskId, res.data);
        if (outbox.size()) win.setTimeout(() => flushOutbox(), 0);
        return;
      }
      if (res.status === 401) return expire();
      replaceTask(taskId, previous);
      toast(res.status === 400 ? 'Esa tarea es de otro espacio.' : 'No se pudo mover la tarea.', { win });
    },
    ...extraActions({ store, apiFn, storage, shell, refresh: () => refresh() })
  };

  let deferred = false;
  let penAt = 0;
  let enterKey = null;
  let enteredAt = 0;
  let lastFront = null;
  const ENTER_MS = 1200;
  let lastPage = null;
  const placeMarks = () => {
    slideMark(shell.shell.querySelector('.hd__space'), shell.shell.querySelector('.hd__space-btn.is-active'), 'space');
    slideMark(shell.body.querySelector('.front-list'), shell.body.querySelector('.front-row.is-selected'), 'fronts');
    for (const seg of shell.body.querySelectorAll('.segmented')) slideMark(seg, seg.querySelector("[aria-selected='true'], [aria-checked='true'], [aria-pressed='true']"), seg.className);
  };
  const busyField = () => {
    const active = doc.activeElement;
    if (!active || !shell.body.contains(active)) return false;
    if (active.type === 'date') return true;
    if (!active.matches?.(TEXT_FIELD)) return false;
    if (active.dataset?.qaKey) return !isSubmitting();
    return Boolean(active.value) || Date.now() - penAt < PEN_MS;
  };
  const draw = (state) => {
    if (!state.loaded || stopped) return;
    if (doc.querySelector('.is-lifted')) return;
    if (held || busyField()) {
      deferred = true;
      return;
    }
    deferred = false;
    const typed = [...shell.body.querySelectorAll('[data-qa-key]')].filter((i) => i.value && i !== doc.activeElement).map((i) => [i.dataset.qaKey, i.value]);
    const moving = Boolean(motion?.on());
    const key = `${state.view}|${state.space}`;
    const entering = key !== enterKey;
    const switched = !entering && (state.view === 'hoy' || state.view === 'frentes') && state.selectedFrontId !== lastFront;
    const settled = moving && !entering && !switched && Date.now() - enteredAt >= ENTER_MS;
    const before = settled ? rowsNow(shell.body) : null;
    const ghost = moving && entering && enterKey !== null;
    const frontsTop = ghost ? shell.body.querySelector('.col--fronts')?.scrollTop ?? 0 : 0;
    if (ghost) leaveGhost(shell.body, { win });
    shell.setSummary(daySummary(state.tasks, state.fronts, state.space, state.today), { animate: moving && !entering, enter: moving && entering });
    if (state.view === 'frentes') renderFrontView(shell.body, { ...state }, actions);
    else if (state.view === 'gantt') renderGantt(shell.body, { ...state }, actions);
    else if (state.view === 'reportes') {
      const period = reportPeriod(state.reportMode, state.today, state.reportOffset);
      const key = `${state.space}|${period.from}|${period.to}`;
      const status = state.reportStatus[key] ?? 'loading';
      const saved = !state.reports[key] && status === 'offline' ? readReports(storage)[state.space] : null;
      const fallback = saved?.report && saved.key ? { report: saved.report, from: saved.key.split('|')[1], to: saved.key.split('|')[2] } : null;
      renderReport(shell.body, { ...state, report: state.reports[key] ?? fallback?.report ?? null, reportStatus: status, reportFrom: fallback ? { from: fallback.from, to: fallback.to } : null }, actions);
    } else if (state.view === 'diagramas') renderDiagrams(shell.body, { ...state, compact: (win.innerWidth ?? 1024) <= 700 }, actions);
    else if (state.view === 'ajustes') renderSettings(shell.body, { ...state }, actions);
    else if (state.view === 'ocultos') renderParked(shell.body, { ...state }, actions);
    else if (state.view === 'plantillas') renderTemplates(shell.body, { ...state, compact: (win.innerWidth ?? 1024) <= 700 }, actions);
    else if (state.view === 'calendario') renderCalendar(shell.body, { ...state, compact: (win.innerWidth ?? 1024) <= 700 }, actions);
    else renderHoy(shell.body, { ...state }, actions);
    for (const [key, value] of typed) {
      const field = [...shell.body.querySelectorAll('[data-qa-key]')].find((i) => i.dataset.qaKey === key);
      if (field && !field.value) field.value = value;
    }
    state.weekDir = 0;
    enterKey = key;
    lastFront = state.selectedFrontId;
    const page = state.view === 'gantt' ? state.ganttOffset ?? 0 : state.view === 'calendario' ? state.calendarOffset ?? 0 : null;
    const turned = !entering && page !== null && lastPage !== null ? Math.sign(page - lastPage) : 0;
    lastPage = page;
    if (!moving) {
      slideMark(shell.shell.querySelector('.hd__space'), null, 'space');
      return;
    }
    const frontsCol = frontsTop ? shell.body.querySelector('.col--fronts') : null;
    if (frontsCol) frontsCol.scrollTop = frontsTop;
    placeMarks();
    if (turned) {
      const grid = shell.body.querySelector('.gantt__body, .cal__body');
      if (grid) flash(grid, turned > 0 ? 'page-next' : 'page-prev', 320, win);
      growBars(shell.body, { win });
    }
    if (entering) {
      enteredAt = Date.now();
      flash(shell.body, 'is-arriving', 420, win);
      cascade(shell.body, { win });
      growBars(shell.body, { win });
    } else if (Date.now() - enteredAt < ENTER_MS) {
      cascade(shell.body, { win, elapsed: Date.now() - enteredAt });
      growBars(shell.body, { win, elapsed: Date.now() - enteredAt });
    } else if (switched) {
      for (const col of shell.body.querySelectorAll('.col--center, .col--side.context')) cascade(col, { win, groups: null });
    } else if (before) {
      playDiff(shell.body, before, { win });
    }
  };
  let focusFronts = null;
  store.subscribe((state) => {
    if (!focusRun.active() || state.fronts === focusFronts) return;
    focusFronts = state.fronts;
    focusRun.check();
  });
  store.subscribe(draw);
  const flush = () => {
    if (deferred && !stopped && !busyField()) draw(store.get());
  };
  doc.addEventListener('focusout', () => win.setTimeout(flush, 0));
  let held = false;
  let heldTimer = null;
  const release = () => {
    if (!held) return;
    held = false;
    win.clearTimeout(heldTimer);
    win.setTimeout(flush, 0);
  };
  doc.addEventListener(
    'pointerdown',
    (event) => {
      const active = doc.activeElement;
      if (!active?.dataset?.qaKey || !shell.body.contains(active)) return;
      if (event.pointerType === 'pen' || active.closest('.quick-add')?.contains(event.target) || event.target?.matches?.(TEXT_FIELD)) return;
      held = true;
      win.clearTimeout(heldTimer);
      heldTimer = win.setTimeout(release, HOLD_MS);
      active.blur();
    },
    { capture: true, passive: true }
  );
  for (const type of ['pointerup', 'pointercancel', 'dragend']) doc.addEventListener(type, release, true);
  doc.addEventListener('input', flush);
  doc.addEventListener(
    'pointerdown',
    (event) => {
      if (event.pointerType !== 'pen' || !event.target?.matches?.(TEXT_FIELD)) return;
      penAt = Date.now();
      win.setTimeout(flush, PEN_MS + 50);
    },
    { passive: true }
  );
  doc.addEventListener('dragend', () => draw(store.get()));

  const showNotices = (data) => {
    for (const notice of data?.notices ?? []) toast(notice.text, { win, ms: 5000 });
  };
  const apply = (incoming) => {
    const data = { ...incoming, notices: [], tasks: overlay(incoming.tasks ?? []) };
    saveSnapshot(storage, data);
    const fx = withFrontEffects({ steps: data.steps ?? [], resumes: data.resumes ?? {}, detail: store.get().detail ?? {} });
    const base = { ...store.get(), ...data, today: todayIso(now()), loaded: true };
    store.set({ ...data, steps: fx.steps, resumes: fx.resumes, detail: fx.detail, today: base.today, loaded: true, selectedFrontId: pickSelected(base, store.get().selectedFrontId ?? data.lastFrontId) });
    shell.setStatus(data.sync?.error ?? null);
    shell.setOffline(false);
    showPending();
    win.setTimeout(() => flushOutbox(), 0);
    if (store.get().view === 'reportes') actions.loadReport();
    syncFocus();
  };
  win.addEventListener?.('online', () => flushOutbox());
  doc.addEventListener('keydown', (e) => {
    if (stopped || e.key !== '/' || e.metaKey || e.ctrlKey || e.altKey) return;
    if (doc.activeElement?.matches?.('input, textarea, select, [contenteditable="true"]')) return;
    if (doc.querySelector('.sheet, .dg-editor')) return;
    e.preventDefault();
    actions.openSearch();
  });
  win.addEventListener?.('resize', () => {
    if (motion?.on() && store.get().loaded) {
      forgetMarks();
      placeMarks();
    }
    const state = store.get();
    if (state.view !== 'gantt') return;
    const length = ganttLength(state.ganttZoom ?? 'semanas', win.innerWidth ?? 1024);
    if (doc.querySelectorAll('.gantt__header .gantt__col').length && Number(doc.querySelector('.gantt')?.dataset.length) === length) return;
    draw(state);
  });

  let lastRefresh = 0;
  const refresh = async () => {
    lastRefresh = Date.now();
    const firstSeq = writeSeq;
    const first = await apiFn('/api/today');
    if (first.status === 401) {
      expire();
      return 401;
    }
    if (first.status === 200) showNotices(first.data);
    if (first.status === 200 && (fresh(firstSeq) || !store.get().loaded)) apply(first.data);
    const synced = await apiFn('/api/sync', { method: 'POST', timeoutMs: 45000 });
    if (synced.status === 401) {
      expire();
      return 401;
    }
    if (synced.status === 200 && !stopped) {
      const secondSeq = writeSeq;
      const second = await apiFn('/api/today');
      if (second.status === 200) showNotices(second.data);
      if (second.status === 200 && fresh(secondSeq)) apply(second.data);
      else if (second.status === 200) scheduleReload(store.get().selectedFrontId);
    }
    return first.status;
  };

  const snapshot = loadSnapshot(storage);
  if (snapshot) {
    const base = { ...store.get(), ...snapshot, loaded: true };
    const fx = withFrontEffects({ steps: snapshot.steps ?? [], resumes: snapshot.resumes ?? {}, detail: readDetails(storage) });
    store.set({ ...snapshot, tasks: overlay(snapshot.tasks ?? []), steps: fx.steps, resumes: fx.resumes, detail: fx.detail, today: todayIso(now()), loaded: true, selectedFrontId: pickSelected(base, snapshot.lastFrontId) });
    shell.setStatus(snapshot.sync?.error ?? null);
    showPending();
    syncFocus();
    if (splash) await splash.hide();
    if (!offline) refresh();
    else lastRefresh = Date.now();
  } else {
    const loading = offline ? Promise.resolve() : refresh();
    if (splash) {
      const timer = new Promise((resolve) => win.setTimeout(resolve, SPLASH_MAX_MS));
      await Promise.race([loading, timer]);
      if (!store.get().loaded && !stopped) renderHoySkeleton(shell.body);
      await splash.hide();
    } else if (!stopped) {
      renderHoySkeleton(shell.body);
    }
    await loading;
  }

  timers.push(
    win.setInterval(() => {
      const day = todayIso(now());
      if (day !== store.get().today) {
        store.set({ today: day });
        if (store.get().view === 'reportes') actions.loadReport();
      }
    }, clockMs)
  );

  let checking = false;
  const checkStamp = async () => {
    if (stopped || checking || doc.visibilityState === 'hidden' || !store.get().loaded) return;
    checking = true;
    try {
      const res = await apiFn('/api/stamp');
      if (stopped) return;
      if (res.status === 401) return expire();
      const stamp = res.status === 200 ? res.data?.stamp : null;
      if (!stamp || stamp === store.get().stamp) return;
      const seq = writeSeq;
      const today = await apiFn('/api/today');
      if (stopped || today.status !== 200) return;
      showNotices(today.data);
      if (fresh(seq)) apply(today.data);
      if (store.get().view === 'frentes') loadDetail(store.get().selectedFrontId);
    } finally {
      checking = false;
    }
  };
  timers.push(win.setInterval(checkStamp, stampMs));

  doc.addEventListener('visibilitychange', () => {
    if (stopped || doc.visibilityState !== 'visible') return;
    store.set({ today: todayIso(now()) });
    if (Date.now() - lastRefresh > REFRESH_GAP_MS) refresh();
  });

  return { store, shell, refresh, actions, stop };
}
