// Hace de servidor dentro de la página: mismas rutas y mismas formas de respuesta, con el estado en memoria.
// Al recargar se vuelve a empezar desde los datos ficticios.
import { crearDatos } from './datos.js';
import { MONTHS_ES, addDaysIso, diffDaysIso, formatShortDay, parseIso, todayIso } from '../dates.js';
import { PALETTE } from '../palette.js';
import { foldWithIndex, normalize, wordsOf } from '../search-local.js';
import { stripTexts } from '../diagram-model.js';

const VERSION = '0.13.2 - demo';
const ESPACIOS = ['trabajo', 'personal'];
const ESTADOS = ['activo', 'pausa', 'archivado', 'oculto'];
const LOG_PAGINA = 100;
const PIEZAS = ['accion', 'estado', 'decision', 'actor', 'inicio', 'fin'];
const PARECIDOS = [['naranja', 'bermellon'], ['celeste', 'azul'], ['azul', 'indigo'], ['purpura', 'vino'], ['amarillo', 'oliva'], ['verde', 'celeste']];
const ETIQUETAS = { content: 'nombre', dueDate: 'fecha', dueTime: 'hora', priority: 'prioridad', startDate: 'inicio' };
const DE_TRABAJO = ['tarea_completada', 'paso_hecho', 'retomar', 'manual'];

const res = (status, data = null) => ({ status, data });
const mal = (field) => res(400, { error: 'datos_invalidos', field });
const falta = () => res(404, { error: 'no_existe' });
const limpio = (v, max) => {
  const t = typeof v === 'string' ? v.trim() : '';
  return t.length >= 1 && t.length <= max ? t : null;
};
const esFecha = (v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && todayIso(parseIso(v)) === v;
const esHora = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const diaDe = (iso) => todayIso(new Date(iso));
const diaCorto = (iso) => `${formatShortDay(iso)} ${MONTHS_ES[parseIso(iso).getMonth()].slice(0, 3)}`;
const porOrden = (a, b) => a.sort - b.sort;
const recientes = (lista, campo) => [...lista].reverse().sort((a, b) => b[campo].localeCompare(a[campo]));
const duracion = (min) => [Math.floor(min / 60) ? `${Math.floor(min / 60)} h` : '', min % 60 ? `${min % 60} min` : ''].filter(Boolean).join(' ');

export function crearApi({ ahora = () => new Date() } = {}) {
  const db = crearDatos(ahora());
  let sello = 1;
  let serie = 0;

  const nuevoId = (pedido) => (typeof pedido === 'string' && pedido ? pedido : `demo-${Date.now().toString(36)}-${++serie}`);
  const momento = (body) => {
    const d = new Date(body?.at ?? NaN);
    return (Number.isNaN(d.getTime()) || d > ahora() ? ahora() : d).toISOString();
  };
  const por = (lista, id) => lista.find((x) => x.id === id) ?? null;
  const frente = (id) => por(db.fronts, id);
  const pasosDe = (id) => db.steps.filter((s) => s.frontId === id).sort(porOrden);
  const quitar = (lista, id) => {
    const i = lista.findIndex((x) => x.id === id);
    if (i >= 0) lista.splice(i, 1);
    return i >= 0;
  };
  const tocar = (frontId, at) => {
    const f = frente(frontId);
    if (f && f.updatedAt < at) f.updatedAt = at;
  };
  const anotar = (frontId, kind, text, at, ref = null, id = null) => {
    const fila = { id: nuevoId(id), frontId, kind, text, createdAt: at, ref };
    db.log.push(fila);
    if (kind !== 'planificacion') tocar(frontId, at);
    return fila;
  };
  const siguiente = (nota) => {
    const pendientes = pasosDe(nota.frontId).filter((s) => !s.done);
    const paso = pendientes.find((s) => s.id === nota.nextStepId);
    if (paso) return { kind: 'step', id: paso.id, label: paso.text };
    const t = db.tasks.find((x) => x.id === nota.nextTaskId && x.frontId === nota.frontId && !x.completedAt);
    if (t) return { kind: 'task', id: t.id, label: t.content };
    return pendientes[0] ? { kind: 'step', id: pendientes[0].id, label: pendientes[0].text } : null;
  };
  const retomarJson = (n) => ({ id: n.id, frontId: n.frontId, text: n.text, createdAt: n.createdAt, next: siguiente(n) });
  const retomarDe = (id) => recientes(db.resumes.filter((r) => r.frontId === id), 'createdAt');

  // --- Hoy ---
  const hoy = () => {
    const h = todayIso(ahora());
    const resumes = {};
    const activity = {};
    for (const f of db.fronts) {
      const ultimo = retomarDe(f.id)[0];
      if (ultimo) resumes[f.id] = retomarJson(ultimo);
      const log = db.log.filter((l) => l.frontId === f.id && l.kind !== 'planificacion');
      if (log.length) activity[f.id] = { today: log.filter((l) => diaDe(l.createdAt) === h).length, sinceResume: log.filter((l) => l.kind !== 'retomar' && (!ultimo || l.createdAt > ultimo.createdAt)).length };
    }
    const fronts = [...db.fronts].sort(porOrden).map(frenteJson);
    return {
      fronts: fronts.filter((f) => f.status !== 'archivado'),
      archivedFronts: fronts.filter((f) => f.status === 'archivado'),
      tasks: [...db.tasks].sort((a, b) => a.priority - b.priority || (a.dueDate ?? '').localeCompare(b.dueDate ?? '')).map(tareaJson),
      lastFrontId: db.lastFrontId,
      media: db.media,
      sync: { lastSyncAt: ahora().toISOString(), error: null },
      serverTime: ahora().toISOString(),
      notices: [],
      stamp: String(sello),
      steps: db.fronts.flatMap((f) => pasosDe(f.id)),
      resumes,
      activity
    };
  };

  // --- Frentes ---
  const colorLibre = (space) => {
    const claves = PALETTE.map((p) => p.key);
    const cuenta = (k) => db.fronts.filter((f) => f.space === space && f.status !== 'archivado' && f.color === k).length;
    const usados = claves.filter(cuenta);
    const parecido = (k) => PARECIDOS.some(([a, b]) => (a === k && usados.includes(b)) || (b === k && usados.includes(a)));
    const libres = claves.filter((k) => !usados.includes(k));
    return libres.find((k) => !parecido(k)) ?? libres[0] ?? [...claves].sort((a, b) => cuenta(a) - cuenta(b))[0];
  };
  const revisarFrente = (body, actual) => {
    const v = {};
    if (!actual || 'name' in body) {
      v.name = limpio(body.name, 120);
      if (!v.name) return { field: 'name' };
    }
    if (!actual || 'space' in body) {
      if (!ESPACIOS.includes(body.space)) return { field: 'space' };
      v.space = body.space;
    }
    if ('color' in body) {
      if (!PALETTE.some((p) => p.key === body.color)) return { field: 'color' };
      v.color = body.color;
    }
    if ('status' in body) {
      if (!ESTADOS.includes(body.status)) return { field: 'status' };
      v.status = body.status;
    }
    if (body.hidden === false && !v.status && actual?.status === 'oculto') v.status = actual.previo ?? 'activo';
    for (const k of ['startDate', 'endDate']) {
      if (!(k in body)) continue;
      if (body[k] !== null && !esFecha(body[k])) return { field: k };
      v[k] = body[k];
    }
    const a = 'startDate' in v ? v.startDate : actual?.startDate;
    const b = 'endDate' in v ? v.endDate : actual?.endDate;
    return a && b && a > b ? { field: 'endDate' } : { v };
  };
  const frenteJson = ({ previo, ...f }) => f;
  const crearFrente = (body) => {
    const { v, field } = revisarFrente(body, null);
    if (field) return mal(field);
    const at = ahora().toISOString();
    const f = { id: nuevoId(), name: v.name, space: v.space, color: v.color ?? colorLibre(v.space), status: 'activo', startDate: v.startDate ?? null, endDate: v.endDate ?? null, sort: Math.max(-1, ...db.fronts.map((x) => x.sort)) + 1, createdAt: at, updatedAt: at, archivedAt: null };
    db.fronts.push(f);
    return res(201, f);
  };
  const editarFrente = (f, { planning, ...body }) => {
    const { v, field } = revisarFrente(body, f);
    if (field) return mal(field);
    const at = ahora().toISOString();
    if (v.status === 'oculto' && f.status !== 'oculto') f.previo = f.status;
    if (v.status) f.archivedAt = v.status === 'archivado' ? at : null;
    if (v.space && v.space !== f.space) for (const d of db.diagrams) if (d.frontId === f.id) d.space = v.space;
    Object.assign(f, v);
    if (planning === true) anotar(f.id, 'planificacion', `${f.name} - ${f.startDate ? `${diaCorto(f.startDate)} a ${diaCorto(f.endDate ?? f.startDate)}` : 'sin fechas'}`, at);
    else f.updatedAt = at;
    return res(200, frenteJson(f));
  };

  // --- Tareas ---
  const crearTarea = (body) => {
    let { space } = body;
    const frontId = body.frontId ?? null;
    if (frontId !== null) {
      const f = frente(frontId);
      if (!f || f.status === 'archivado') return falta();
      if (space && space !== f.space) return res(400, { error: 'otro_espacio' });
      space = f.space;
    }
    if (!ESPACIOS.includes(space)) return mal('space');
    const content = limpio(body.content, 500);
    if (!content) return mal('content');
    const repetida = body.uuid && db.tasks.find((t) => t.uuid === body.uuid);
    if (repetida) return res(201, tareaJson(repetida));
    const h = todayIso(ahora());
    const due = body.due === 'hoy' ? h : body.due === 'manana' ? addDaysIso(h, 1) : body.due ?? null;
    if (due !== null && !esFecha(due)) return mal('due');
    const dueTime = body.dueTime ?? null;
    if (dueTime !== null && !esHora(dueTime)) return mal('dueTime');
    const priority = Number(body.priority ?? 4);
    if (![1, 2, 3, 4].includes(priority)) return mal('priority');
    const at = ahora().toISOString();
    const t = { id: nuevoId(), content, priority, dueDate: due, dueTime: due ? dueTime : null, startDate: null, space, frontId, assignedAt: frontId ? at : null, completedAt: null, uuid: body.uuid ?? null };
    db.tasks.push(t);
    if (frontId) anotar(frontId, 'tarea_creada', content, at);
    return res(201, tareaJson(t));
  };
  const tareaJson = ({ uuid, ...t }) => t;
  const editarTarea = (t, body) => {
    const cambios = body.changes ?? {};
    const reglas = {
      content: (v) => limpio(v, 500) !== null,
      dueDate: (v) => v === null || esFecha(v),
      dueTime: (v) => v === null || esHora(v),
      startDate: (v) => v === null || esFecha(v),
      priority: (v) => [1, 2, 3, 4].includes(v)
    };
    const claves = Object.keys(cambios);
    if (!claves.length) return mal('changes');
    for (const k of claves) if (!reglas[k]?.(cambios[k])) return mal(k);
    const v = { ...t, ...cambios, content: (cambios.content ?? t.content).trim() };
    if (cambios.startDate && (!v.dueDate || v.startDate > v.dueDate)) return mal('startDate');
    if (!v.dueDate) v.dueTime = v.startDate = null;
    else if (v.startDate > v.dueDate) v.startDate = v.dueDate;
    const tocados = Object.keys(reglas).filter((k) => v[k] !== t[k]);
    Object.assign(t, v);
    if (tocados.length && t.frontId) anotar(t.frontId, 'tarea_editada', `${t.content} - ${tocados.map((k) => ETIQUETAS[k]).join(', ')}`, ahora().toISOString());
    return res(200, tareaJson(t));
  };
  const marcarTarea = (t, hecha) => {
    const at = ahora().toISOString();
    t.completedAt = hecha ? at : null;
    if (t.frontId) anotar(t.frontId, hecha ? 'tarea_completada' : 'tarea_reabierta', t.content, at, t.id);
    return res(200, tareaJson(t));
  };
  const moverTarea = (t, frontId = null) => {
    if (frontId !== null) {
      const f = frente(frontId);
      if (!f || f.status === 'archivado') return falta();
      if (f.space !== t.space) return res(400, { error: 'otro_espacio' });
    }
    t.frontId = frontId;
    t.assignedAt = ahora().toISOString();
    if (frontId) anotar(frontId, 'tarea_asignada', t.content, t.assignedAt);
    return res(200, tareaJson(t));
  };

  // --- Pasos, Retomar, bitácora y notas ---
  const agregarPaso = (frontId, text, at, id = null, sort = null) => {
    const propios = pasosDe(frontId);
    const paso = { id: nuevoId(id), frontId, text, done: false, sort: sort ?? (propios.at(-1)?.sort ?? -1) + 1, updatedAt: at, doneAt: null };
    db.steps.push(paso);
    return paso;
  };
  const crearPaso = (f, body) => {
    if (body.id && por(db.steps, body.id)) return res(200, por(db.steps, body.id));
    const text = limpio(body.text, 300);
    if (!text) return mal('text');
    const at = momento(body);
    const paso = agregarPaso(f.id, text, at, body.id);
    anotar(f.id, 'paso_nuevo', text, at);
    return res(201, paso);
  };
  const editarPaso = (s, body) => {
    const at = momento(body);
    if (body.text !== undefined) {
      const text = limpio(body.text, 300);
      if (!text) return mal('text');
      s.text = text;
      for (const d of db.diagrams) for (const n of d.data.nodes) if (n.stepId === s.id) n.text = text.slice(0, 200);
    }
    if (body.done !== undefined && Boolean(body.done) !== s.done) {
      s.done = Boolean(body.done);
      s.doneAt = s.done ? at : null;
      if (s.done) anotar(s.frontId, 'paso_hecho', s.text, at, s.id);
    }
    s.updatedAt = at;
    tocar(s.frontId, at);
    return res(200, s);
  };
  const ordenarPasos = (f, ids) => {
    const propios = pasosDe(f.id);
    if (!Array.isArray(ids) || !ids.every((id) => propios.some((s) => s.id === id))) return mal('ids');
    [...ids.map((id) => por(propios, id)), ...propios.filter((s) => !ids.includes(s.id))].forEach((s, i) => { s.sort = i; });
    return res(204);
  };
  const guardarRetomar = (f, body) => {
    if (body.id && por(db.resumes, body.id)) return res(200, retomarJson(por(db.resumes, body.id)));
    const text = limpio(body.text, 2000);
    if (!text) return mal('text');
    const at = momento(body);
    let nextStepId = body.nextStepId ?? null;
    if (body.newStepText) {
      const nuevo = limpio(body.newStepText, 300);
      if (!nuevo) return mal('newStepText');
      const propios = pasosDe(f.id);
      const lugar = propios.find((s) => !s.done)?.sort ?? (propios.at(-1)?.sort ?? -1) + 1;
      for (const s of propios) if (s.sort >= lugar) s.sort++;
      nextStepId = agregarPaso(f.id, nuevo, at, body.newStepId, lugar).id;
    }
    const nota = { id: nuevoId(body.id), frontId: f.id, text, nextStepId, nextTaskId: nextStepId ? null : body.nextTaskId ?? null, createdAt: at };
    db.resumes.push(nota);
    anotar(f.id, 'retomar', text, at);
    return res(201, retomarJson(nota));
  };
  const crearLog = (f, body) => {
    if (body.id && por(db.log, body.id)) return res(200, por(db.log, body.id));
    const kind = body.kind === 'foco' ? 'foco' : 'manual';
    if (kind === 'foco' && !(Number.isInteger(body.minutes) && body.minutes >= 1 && body.minutes <= 720)) return mal('minutes');
    const text = kind === 'foco' ? duracion(body.minutes) : limpio(body.text, 2000);
    return text ? res(201, anotar(f.id, kind, text, momento(body), null, body.id)) : mal('text');
  };
  const crearNota = (f, body) => {
    if (body.id && por(db.notes, body.id)) return res(200, por(db.notes, body.id));
    const title = limpio(body.title, 120);
    if (!title) return mal('title');
    const at = momento(body);
    const nota = { id: nuevoId(body.id), frontId: f.id, title, body: String(body.body ?? '').slice(0, 20000), createdAt: at, updatedAt: at };
    db.notes.push(nota);
    tocar(f.id, at);
    return res(201, nota);
  };
  const editarNota = (n, body) => {
    if (body.title !== undefined && !limpio(body.title, 120)) return mal('title');
    if (body.title !== undefined) n.title = limpio(body.title, 120);
    if (typeof body.body === 'string') n.body = body.body.slice(0, 20000);
    n.updatedAt = ahora().toISOString();
    tocar(n.frontId, n.updatedAt);
    return res(200, n);
  };
  const paginaLog = (id, desde) => {
    const filas = recientes(db.log.filter((l) => l.frontId === id), 'createdAt');
    return { log: filas.slice(desde, desde + LOG_PAGINA), more: filas.length > desde + LOG_PAGINA };
  };
  const detalle = (f) => {
    const { log, more } = paginaLog(f.id, 0);
    return { notes: recientes(db.notes.filter((n) => n.frontId === f.id), 'updatedAt'), log, logMore: more, history: retomarDe(f.id).slice(1).map(({ id, text, createdAt }) => ({ id, text, createdAt })) };
  };

  // --- Diagramas ---
  const diagramaJson = ({ clientUuid, data, ...d }, completo = true) => {
    const json = { ...d, nodeCount: data.nodes.length };
    if (completo) return { ...json, data: { ...data, nodes: data.nodes.map((n) => (n.stepId && por(db.steps, n.stepId)?.frontId !== d.frontId ? { ...n, stepId: null } : n)) } };
    const lugar = new Map(data.nodes.map((n, i) => [n.id, i]));
    return { ...json, preview: { nodes: data.nodes.map(({ kind, x, y }) => ({ kind, x, y })), edges: data.edges.filter((e) => lugar.has(e.from) && lugar.has(e.to)).map((e) => [lugar.get(e.from), lugar.get(e.to)]) } };
  };
  const datosValidos = (data) => {
    if (!Array.isArray(data?.nodes) || !Array.isArray(data.edges) || data.nodes.length > 200 || data.edges.length > 400) return false;
    const ids = new Set(data.nodes.map((n) => n.id));
    return ids.size === data.nodes.length && data.nodes.every((n) => PIEZAS.includes(n.kind) && Number.isFinite(n.x) && Number.isFinite(n.y)) && data.edges.every((e) => ids.has(e.from) && ids.has(e.to) && e.from !== e.to);
  };
  const crearDiagrama = (body) => {
    const repetido = body.clientUuid && db.diagrams.find((d) => d.clientUuid === body.clientUuid);
    if (repetido) return res(200, diagramaJson(repetido));
    const title = limpio(body.title, 120);
    if (!title) return mal('title');
    if (!ESPACIOS.includes(body.space)) return mal('space');
    const template = body.template === true;
    const frontId = template ? null : body.frontId ?? null;
    const f = frontId === null ? null : frente(frontId);
    if (frontId !== null && (!f || f.space !== body.space || f.status === 'archivado')) return mal('frontId');
    const data = structuredClone(body.data ?? { nodes: [], edges: [] });
    if (!datosValidos(data)) return mal('data');
    const at = ahora().toISOString();
    const d = { id: nuevoId(), title, data: template ? stripTexts(data) : data, createdAt: at, updatedAt: at, clientUuid: body.clientUuid ?? null, frontId, space: body.space, template };
    db.diagrams.push(d);
    return res(201, diagramaJson(d));
  };
  const guardarDiagrama = (d, body) => {
    if (body.updatedAt !== d.updatedAt) return res(409, { error: 'version_vieja' });
    if (body.title !== undefined && !limpio(body.title, 120)) return mal('title');
    if (body.data !== undefined && !datosValidos(body.data)) return mal('data');
    if (body.title !== undefined) d.title = limpio(body.title, 120);
    if (body.data !== undefined) d.data = structuredClone(d.template ? stripTexts(body.data) : body.data);
    d.updatedAt = new Date(Math.max(ahora().getTime(), Date.parse(d.updatedAt) + 1)).toISOString();
    return res(200, diagramaJson(d));
  };
  const listarDiagramas = (q) => {
    if (q.get('templates') === '1') return db.diagrams.filter((d) => d.template).sort((a, b) => a.title.localeCompare(b.title, 'es'));
    const frontId = q.get('frontId') === 'none' ? null : q.get('frontId');
    return recientes(db.diagrams.filter((d) => !d.template && d.space === q.get('space') && d.frontId === frontId), 'updatedAt');
  };

  // --- Checklists ---
  const revisarLista = (body) => {
    const name = limpio(body.name, 80);
    const steps = Array.isArray(body.steps) ? body.steps.map((s) => String(s).trim()).filter(Boolean) : [];
    if (!name) return { field: 'name' };
    if (!steps.length || steps.length > 50 || steps.some((s) => s.length > 300)) return { field: 'steps' };
    return { v: { name, steps } };
  };
  const guardarLista = (actual, body) => {
    const { v, field } = revisarLista(body);
    if (field) return mal(field);
    const at = ahora().toISOString();
    if (actual) return res(200, Object.assign(actual, v, { updatedAt: at }));
    const lista = { id: nuevoId(), ...v, createdAt: at, updatedAt: at };
    db.checklists.push(lista);
    return res(201, lista);
  };
  const usarLista = (f, body) => {
    const lista = por(db.checklists, body.checklistId);
    if (!lista) return falta();
    if (pasosDe(f.id).length) return res(409, { error: 'ya_tiene_pasos' });
    return res(201, { steps: lista.steps.map((text) => crearPaso(f, { text }).data) });
  };

  // --- Reporte ---
  const reporte = (q) => {
    const [from, to, space] = ['from', 'to', 'space'].map((k) => q.get(k));
    if (!esFecha(from)) return mal('from');
    if (!esFecha(to) || to < from || diffDaysIso(from, to) >= 92) return mal('to');
    if (!ESPACIOS.includes(space)) return mal('space');
    const hoyIso = todayIso(ahora());
    const dentro = (iso) => iso && diaDe(iso) >= from && diaDe(iso) <= to;
    const fronts = db.fronts.filter((f) => f.space === space).sort(porOrden);
    const base = ({ id, name, color, status }) => ({ id, name, color, status });
    const propias = db.tasks.filter((t) => t.space === space);
    const suelta = (t) => !fronts.some((f) => f.id === t.frontId);
    const hechas = propias.filter((t) => dentro(t.completedAt)).sort((a, b) => a.completedAt.localeCompare(b.completedAt));
    const hechaJson = (t) => ({ id: t.id, content: t.content, completedAt: t.completedAt });
    const rango = (t) => (t.dueDate ? (t.dueDate < hoyIso ? 0 : 1) : 2);
    const abiertas = propias.filter((t) => !t.completedAt).sort((a, b) => rango(a) - rango(b) || (a.dueDate ?? '').localeCompare(b.dueDate ?? '') || (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') || a.priority - b.priority);
    const abiertaJson = (t) => ({ id: t.id, content: t.content, dueDate: t.dueDate, dueTime: t.dueTime, priority: t.priority, overdue: Boolean(t.dueDate && t.dueDate < hoyIso) });
    const done = fronts.map((f) => {
      const log = db.log.filter((l) => l.frontId === f.id && DE_TRABAJO.includes(l.kind) && dentro(l.createdAt));
      const nota = retomarDe(f.id).find((r) => dentro(r.createdAt));
      return {
        ...base(f),
        moves: log.filter((l) => l.kind !== 'paso_hecho' || !l.ref || por(db.steps, l.ref)?.done).length,
        tasks: hechas.filter((t) => t.frontId === f.id).map(hechaJson),
        steps: pasosDe(f.id).filter((s) => s.done && dentro(s.doneAt)).sort((a, b) => a.doneAt.localeCompare(b.doneAt)).map(({ id, text, doneAt }) => ({ id, text, doneAt })),
        resume: nota ? { text: nota.text, createdAt: nota.createdAt } : null
      };
    }).filter((f) => f.moves || f.tasks.length || f.steps.length || f.resume).sort((a, b) => b.moves - a.moves || b.tasks.length - a.tasks.length);
    const pending = fronts.map((f) => {
      const next = siguiente(retomarDe(f.id)[0] ?? { frontId: f.id });
      return { ...base(f), endDate: f.endDate, next: next ? { kind: next.kind, label: next.label } : null, tasks: abiertas.filter((t) => t.frontId === f.id).map(abiertaJson) };
    }).filter((f) => f.tasks.length || (f.next && f.status !== 'archivado'));
    return res(200, { from, to, space, today: hoyIso, done: { fronts: done, loose: hechas.filter(suelta).map(hechaJson) }, pending: { fronts: pending, loose: abiertas.filter(suelta).map(abiertaJson) } });
  };

  // --- Búsqueda ---
  const buscar = (q) => {
    const texto = (q.get('q') ?? '').slice(0, 200);
    const space = q.get('space');
    const groups = { front: [], step: [], note: [], log: [], resume: [], diagram: [], task: [] };
    const palabras = wordsOf(texto);
    if (!ESPACIOS.includes(space)) return mal('space');
    if (palabras.join('').length < 2) return res(200, { q: texto, groups });
    const coincide = (t) => palabras.every((p) => normalize(t).includes(p));
    const recorte = (t) => {
      const plano = String(t ?? '').replace(/\s+/g, ' ').trim();
      if (plano.length <= 120) return plano;
      const { out, index } = foldWithIndex(plano);
      const donde = Math.min(...palabras.map((p) => out.indexOf(p)).filter((i) => i >= 0), out.length - 1);
      const a = Math.max(0, Math.min((index[donde] ?? 0) - 40, plano.length - 120));
      return `${a ? '...' : ''}${plano.slice(a, a + 120).trim()}${a + 120 < plano.length ? '...' : ''}`;
    };
    const poner = (type, item) => {
      if (groups[type].length < 8) groups[type].push({ type, snippet: '', ...item });
    };
    const vivos = recientes(db.fronts.filter((f) => f.space === space && !['archivado', 'oculto'].includes(f.status)), 'updatedAt');
    const vivo = (id) => vivos.some((f) => f.id === id);
    for (const f of vivos) if (coincide(f.name)) poner('front', { id: f.id, frontId: f.id, title: f.name, at: f.updatedAt });
    for (const s of recientes(db.steps, 'updatedAt')) if (vivo(s.frontId) && coincide(s.text)) poner('step', { id: s.id, frontId: s.frontId, title: s.text, at: s.updatedAt, done: s.done });
    for (const n of recientes(db.notes, 'updatedAt')) if (vivo(n.frontId) && coincide(`${n.title} ${n.body}`)) poner('note', { id: n.id, frontId: n.frontId, title: n.title, snippet: recorte(n.body), at: n.updatedAt });
    for (const l of recientes(db.log, 'createdAt')) if (l.kind === 'manual' && vivo(l.frontId) && coincide(l.text)) poner('log', { id: l.id, frontId: l.frontId, title: recorte(l.text), at: l.createdAt });
    for (const r of recientes(db.resumes, 'createdAt')) if (vivo(r.frontId) && coincide(r.text)) poner('resume', { id: r.id, frontId: r.frontId, title: recorte(r.text), at: r.createdAt, latest: retomarDe(r.frontId)[0].id === r.id });
    for (const d of recientes(db.diagrams, 'updatedAt')) {
      const piezas = d.data.nodes.map((n) => n.text ?? '').filter(Boolean);
      if (d.template || d.space !== space || !coincide(`${d.title} ${piezas.join(' ')}`)) continue;
      const pieza = coincide(d.title) ? '' : piezas.find((t) => palabras.some((p) => normalize(t).includes(p))) ?? '';
      poner('diagram', { id: d.id, frontId: vivo(d.frontId) ? d.frontId : null, title: d.title, snippet: recorte(pieza), at: d.updatedAt });
    }
    const tareas = db.tasks.filter((t) => t.space === space).sort((a, b) => Boolean(a.completedAt) - Boolean(b.completedAt));
    for (const t of tareas) if (coincide(t.content)) poner('task', { id: t.id, frontId: vivo(t.frontId) ? t.frontId : null, title: t.content, at: t.completedAt, done: Boolean(t.completedAt) });
    return res(200, { q: texto, groups });
  };

  const con = (lista, id, fn) => {
    const fila = por(lista, id);
    return fila ? fn(fila) : falta();
  };
  const borrar = (lista) => ({ id }) => (quitar(lista, id) ? res(204) : falta());

  const RUTAS = [
    ['GET', '/api/me', () => res(200, { ok: true })],
    ['GET', '/api/health', () => res(200, { ok: true, version: VERSION })],
    ['GET', '/api/today', () => res(200, hoy())],
    ['GET', '/api/stamp', () => res(200, { stamp: String(sello) })],
    ['POST', '/api/sync', () => res(200, { lastSyncAt: ahora().toISOString(), error: null })],
    ['PUT', '/api/settings/last-front', ({ body }) => con(db.fronts, body.frontId, (f) => { db.lastFrontId = f.id; return res(204); })],
    ['GET', '/api/fronts', () => res(200, { fronts: [...db.fronts].sort(porOrden).map(frenteJson) })],
    ['POST', '/api/fronts', ({ body }) => crearFrente(body)],
    ['PATCH', '/api/fronts/:id', ({ id, body }) => con(db.fronts, id, (f) => editarFrente(f, body))],
    ['GET', '/api/fronts/:id/detail', ({ id }) => con(db.fronts, id, (f) => res(200, detalle(f)))],
    ['GET', '/api/fronts/:id/log', ({ id, q }) => con(db.fronts, id, () => res(200, paginaLog(id, Math.max(0, Number(q.get('offset')) || 0))))],
    ['POST', '/api/fronts/:id/log', ({ id, body }) => con(db.fronts, id, (f) => crearLog(f, body))],
    ['POST', '/api/fronts/:id/steps', ({ id, body }) => con(db.fronts, id, (f) => crearPaso(f, body))],
    ['PUT', '/api/fronts/:id/steps/order', ({ id, body }) => con(db.fronts, id, (f) => ordenarPasos(f, body.ids))],
    ['POST', '/api/fronts/:id/steps/from-checklist', ({ id, body }) => con(db.fronts, id, (f) => usarLista(f, body))],
    ['POST', '/api/fronts/:id/resume', ({ id, body }) => con(db.fronts, id, (f) => guardarRetomar(f, body))],
    ['POST', '/api/fronts/:id/notes', ({ id, body }) => con(db.fronts, id, (f) => crearNota(f, body))],
    ['POST', '/api/fronts/:id/tasks', ({ id, body }) => crearTarea({ ...body, frontId: id, space: undefined })],
    ['PATCH', '/api/steps/:id', ({ id, body }) => con(db.steps, id, (s) => editarPaso(s, body))],
    ['DELETE', '/api/steps/:id', borrar(db.steps)],
    ['PATCH', '/api/notes/:id', ({ id, body }) => con(db.notes, id, (n) => editarNota(n, body))],
    ['DELETE', '/api/notes/:id', borrar(db.notes)],
    ['POST', '/api/tasks', ({ body }) => crearTarea(body)],
    ['PATCH', '/api/tasks/:id', ({ id, body }) => con(db.tasks, id, (t) => editarTarea(t, body))],
    ['POST', '/api/tasks/:id/complete', ({ id }) => con(db.tasks, id, (t) => marcarTarea(t, true))],
    ['POST', '/api/tasks/:id/reopen', ({ id }) => con(db.tasks, id, (t) => marcarTarea(t, false))],
    ['PUT', '/api/tasks/:id/front', ({ id, body }) => con(db.tasks, id, (t) => moverTarea(t, body.frontId))],
    ['GET', '/api/diagrams', ({ q }) => res(200, { diagrams: listarDiagramas(q).map((d) => diagramaJson(d, false)) })],
    ['GET', '/api/diagrams/:id', ({ id }) => con(db.diagrams, id, (d) => res(200, diagramaJson(d)))],
    ['POST', '/api/diagrams', ({ body }) => crearDiagrama(body)],
    ['PUT', '/api/diagrams/:id', ({ id, body }) => con(db.diagrams, id, (d) => guardarDiagrama(d, body))],
    ['DELETE', '/api/diagrams/:id', borrar(db.diagrams)],
    ['GET', '/api/checklists', () => res(200, { checklists: [...db.checklists].sort((a, b) => a.name.localeCompare(b.name, 'es')) })],
    ['POST', '/api/checklists', ({ body }) => guardarLista(null, body)],
    ['PUT', '/api/checklists/:id', ({ id, body }) => con(db.checklists, id, (c) => guardarLista(c, body))],
    ['DELETE', '/api/checklists/:id', borrar(db.checklists)],
    ['GET', '/api/report', ({ q }) => reporte(q)],
    ['GET', '/api/search', ({ q }) => buscar(q)]
  ].map(([metodo, ruta, fn]) => ({ metodo, patron: new RegExp(`^${ruta.replace(':id', '([^/]+)')}$`), fn }));

  return async function api(path, { method = 'GET', body } = {}) {
    const [ruta, consulta = ''] = String(path).split('?');
    for (const { metodo, patron, fn } of RUTAS) {
      const m = metodo === method ? ruta.match(patron) : null;
      if (!m) continue;
      const r = fn({ id: m[1] === undefined ? undefined : decodeURIComponent(m[1]), body: structuredClone(body ?? {}), q: new URLSearchParams(consulta) });
      if (method !== 'GET' && r.status < 300 && !['/api/sync', '/api/settings/last-front'].includes(ruta)) sello++;
      return structuredClone(r);
    }
    return method === 'GET' ? res(200, {}) : res(204);
  };
}
