export const NODE_KINDS = ['accion', 'estado', 'decision', 'actor', 'inicio', 'fin'];
export const CIRCLE_KINDS = ['inicio', 'fin'];
export const ARROWS = ['end', 'start', 'both', 'none'];
const CIRCLE = 32;
export const MAX_NODES = 200;
export const MAX_EDGES = 400;
export const MAX_TEXT = 200;

const CHAR = 7.2;
const LINE = 18;

export const emptyDiagram = () => ({ nodes: [], edges: [] });

const clip = (text) => String(text ?? '').slice(0, MAX_TEXT);
const mapNode = (data, id, fn) => ({ ...data, nodes: data.nodes.map((n) => (n.id === id ? fn(n) : n)) });
const mapEdge = (data, id, fn) => ({ ...data, edges: data.edges.map((e) => (e.id === id ? fn(e) : e)) });
const lookup = (steps, id) => (steps instanceof Map ? steps.get(id) : steps?.[id]);

export function addNode(data, kind, x, y, newId) {
  const node = { id: newId, kind, x, y, text: '', stepId: null };
  return { data: { ...data, nodes: [...data.nodes, node] }, node };
}

export const moveNode = (data, id, x, y) => mapNode(data, id, (n) => ({ ...n, x, y }));

export const setText = (data, id, text) => mapNode(data, id, (n) => ({ ...n, text: clip(text) }));

export const removeNode = (data, id) => ({
  nodes: data.nodes.filter((n) => n.id !== id),
  edges: data.edges.filter((e) => e.from !== id && e.to !== id)
});

export function connect(data, from, to, newId, arrow = 'end') {
  if (from === to) return null;
  const ids = new Set(data.nodes.map((n) => n.id));
  if (!ids.has(from) || !ids.has(to)) return null;
  if (data.edges.some((e) => e.from === from && e.to === to)) return null;
  const edge = { id: newId, from, to, text: '', arrow: ARROWS.includes(arrow) ? arrow : 'end' };
  return { data: { ...data, edges: [...data.edges, edge] }, edge };
}

export const setEdgeText = (data, id, text) => mapEdge(data, id, (e) => ({ ...e, text: clip(text) }));

export const setEdgeArrow = (data, id, arrow) => (ARROWS.includes(arrow) ? mapEdge(data, id, (e) => ({ ...e, arrow })) : data);

export const edgeArrow = (edge) => (ARROWS.includes(edge?.arrow) ? edge.arrow : 'end');

const HEAD_LENGTH = 10;
const HEAD_HALF = 5;

function headAt(tip, from) {
  const len = Math.hypot(tip.x - from.x, tip.y - from.y);
  const dx = (tip.x - from.x) / len;
  const dy = (tip.y - from.y) / len;
  const bx = tip.x - dx * HEAD_LENGTH;
  const by = tip.y - dy * HEAD_LENGTH;
  const f = (v) => String(Math.round(v * 10) / 10);
  return `M${f(tip.x)} ${f(tip.y)} L${f(bx + dy * HEAD_HALF)} ${f(by - dx * HEAD_HALF)} L${f(bx - dy * HEAD_HALF)} ${f(by + dx * HEAD_HALF)} Z`;
}

function headFor(points) {
  const tip = points[points.length - 1];
  for (let i = points.length - 2; i >= 0; i--) {
    if (points[i].x !== tip.x || points[i].y !== tip.y) return headAt(tip, points[i]);
  }
  return null;
}

export function arrowHeads(points, arrow) {
  if (!Array.isArray(points) || points.length < 2) return [];
  const heads = [];
  if (arrow === 'end' || arrow === 'both') heads.push(headFor(points));
  if (arrow === 'start' || arrow === 'both') heads.push(headFor([...points].reverse()));
  return heads.filter(Boolean);
}

export const removeEdge = (data, id) => ({ ...data, edges: data.edges.filter((e) => e.id !== id) });

export const linkStep = (data, id, stepId, text) =>
  mapNode(data, id, (n) => ({ ...n, stepId, text: text === undefined ? n.text : clip(text) }));

export const unlinkStep = (data, id) => mapNode(data, id, (n) => ({ ...n, stepId: null }));

export function nodeLabel(node, stepsById) {
  const step = node.stepId ? lookup(stepsById, node.stepId) : null;
  if (step) return { text: step.text, done: Boolean(step.done), linked: true };
  return { text: node.text ?? '', done: false, linked: false };
}

export function pruneMissingSteps(data, stepsById) {
  if (!data.nodes.some((n) => n.stepId && !lookup(stepsById, n.stepId))) return data;
  return { ...data, nodes: data.nodes.map((n) => (n.stepId && !lookup(stepsById, n.stepId) ? { ...n, stepId: null } : n)) };
}

export function refreshStepTexts(data, stepsById) {
  const stale = (n) => {
    const step = n.stepId ? lookup(stepsById, n.stepId) : null;
    return step && clip(step.text) !== n.text;
  };
  if (!data.nodes.some(stale)) return data;
  return { ...data, nodes: data.nodes.map((n) => (stale(n) ? { ...n, text: clip(lookup(stepsById, n.stepId).text) } : n)) };
}

export function wrapText(text, maxChars) {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  const limit = Math.max(1, maxChars);
  const lines = [];
  let line = '';
  for (const word of clean.split(' ')) {
    let rest = word;
    while (rest.length > limit) {
      if (line) {
        lines.push(line);
        line = '';
      }
      lines.push(rest.slice(0, limit));
      rest = rest.slice(limit);
    }
    if (!rest) continue;
    if (!line) line = rest;
    else if (line.length + 1 + rest.length <= limit) line = `${line} ${rest}`;
    else {
      lines.push(line);
      line = rest;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const SHAPES = {
  accion: { min: 120, max: 240, pad: 24, area: (w) => w - 24, height: (n) => Math.max(48, n * LINE + 20) },
  estado: { min: 140, max: 260, pad: 44, area: (w) => w - 44, height: (n) => Math.max(48, n * LINE + 20) },
  decision: { min: 160, max: 320, pad: 24, scale: 2, area: (w) => (w - 24) / 2, height: (n) => Math.max(72, 2 * n * LINE + 20) },
  actor: { min: 60, max: 160, pad: 8, area: (w) => w - 8, height: (n) => 90 + (n ? n * LINE + 4 : 0) }
};

export function nodeSize(kind, text) {
  if (CIRCLE_KINDS.includes(kind)) return { w: CIRCLE, h: CIRCLE, lines: [] };
  const shape = SHAPES[kind] ?? SHAPES.accion;
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim();
  const w = Math.round(clamp(clean.length * CHAR * (shape.scale ?? 1) + shape.pad, shape.min, shape.max));
  const lines = wrapText(clean, Math.floor(shape.area(w) / CHAR));
  return { w, h: shape.height(lines.length), lines };
}

export function anchors(node, size) {
  const hw = size.w / 2;
  const hh = size.h / 2;
  return {
    top: { x: node.x, y: node.y - hh, side: 'top' },
    right: { x: node.x + hw, y: node.y, side: 'right' },
    bottom: { x: node.x, y: node.y + hh, side: 'bottom' },
    left: { x: node.x - hw, y: node.y, side: 'left' }
  };
}

const r = (v) => Math.round(v);
const vertical = (side) => side === 'top' || side === 'bottom';

export function edgePath(a, b) {
  if (vertical(a.side)) {
    if (r(a.x) === r(b.x)) return `M${r(a.x)} ${r(a.y)} L${r(b.x)} ${r(b.y)}`;
    const midY = r((a.y + b.y) / 2);
    return `M${r(a.x)} ${r(a.y)} L${r(a.x)} ${midY} L${r(b.x)} ${midY} L${r(b.x)} ${r(b.y)}`;
  }
  if (r(a.y) === r(b.y)) return `M${r(a.x)} ${r(a.y)} L${r(b.x)} ${r(b.y)}`;
  const midX = r((a.x + b.x) / 2);
  return `M${r(a.x)} ${r(a.y)} L${midX} ${r(a.y)} L${midX} ${r(b.y)} L${r(b.x)} ${r(b.y)}`;
}

export const SIDES = ['top', 'right', 'bottom', 'left'];
const DIR = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
const STUB = 20;
const SNAP_BACK = 30;
const MAX_POINTS = 30;
const pt = (x, y) => ({ x: r(x), y: r(y) });
const sameSpot = (a, b) => a.x === b.x && a.y === b.y;
const collinear = (a, b, c) => (a.x === b.x && b.x === c.x) || (a.y === b.y && b.y === c.y);
const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' };

function autoSides(fromNode, fromSize, toNode, toSize) {
  const dx = toNode.x - fromNode.x;
  const dy = toNode.y - fromNode.y;
  const vgap = Math.abs(dy) - (fromSize.h + toSize.h) / 2;
  const hgap = Math.abs(dx) - (fromSize.w + toSize.w) / 2;
  if (vgap >= hgap) return { from: dy >= 0 ? 'bottom' : 'top', to: dy >= 0 ? 'top' : 'bottom' };
  return { from: dx >= 0 ? 'right' : 'left', to: dx >= 0 ? 'left' : 'right' };
}

const customRoute = (edge) => Boolean(edge && (edge.fromSide || edge.toSide || (Array.isArray(edge.points) && edge.points.length)));

function simplify(points, keep = new Set()) {
  const out = [];
  for (const p of points) if (!out.length || !sameSpot(out[out.length - 1], p)) out.push(p);
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 1; i < out.length - 1; i++) {
      if (keep.has(out[i])) continue;
      if (collinear(out[i - 1], out[i], out[i + 1])) {
        out.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return out;
}

function crossesBox(points, box) {
  const left = box.x - box.w / 2 + 1;
  const right = box.x + box.w / 2 - 1;
  const top = box.y - box.h / 2 + 1;
  const bottom = box.y + box.h / 2 - 1;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a.y === b.y && a.y > top && a.y < bottom && Math.max(a.x, b.x) > left && Math.min(a.x, b.x) < right) return true;
    if (a.x === b.x && a.x > left && a.x < right && Math.max(a.y, b.y) > top && Math.min(a.y, b.y) < bottom) return true;
  }
  return false;
}

const routeLength = (points) => points.reduce((sum, p, i) => (i ? sum + Math.abs(p.x - points[i - 1].x) + Math.abs(p.y - points[i - 1].y) : 0), 0);

function elbowRoute(S1, s1, S2, s2, boxA, boxB) {
  const top = Math.min(boxA.y - boxA.h / 2, boxB.y - boxB.h / 2) - STUB;
  const bottom = Math.max(boxA.y + boxA.h / 2, boxB.y + boxB.h / 2) + STUB;
  const left = Math.min(boxA.x - boxA.w / 2, boxB.x - boxB.w / 2) - STUB;
  const right = Math.max(boxA.x + boxA.w / 2, boxB.x + boxB.w / 2) + STUB;
  const ys = [(S1.y + S2.y) / 2, S1.y, S2.y, top, bottom];
  const xs = [(S1.x + S2.x) / 2, S1.x, S2.x, left, right];
  const candidates = [[S1, pt(S2.x, S1.y), S2], [S1, pt(S1.x, S2.y), S2]];
  for (const y of ys) candidates.push([S1, pt(S1.x, y), pt(S2.x, y), S2]);
  for (const x of xs) candidates.push([S1, pt(x, S1.y), pt(x, S2.y), S2]);
  for (const y of [top, bottom]) for (const x of [left, right]) {
    candidates.push([S1, pt(S1.x, y), pt(x, y), pt(x, S2.y), S2]);
    candidates.push([S1, pt(x, S1.y), pt(x, y), pt(S2.x, y), S2]);
  }
  const d1 = DIR[s1];
  const d2 = DIR[s2];
  const leavesRight = (pts) => {
    const next = pts.find((q) => !sameSpot(q, S1));
    if (!next) return true;
    return !((next.x - S1.x) * d1.x < 0 || (next.y - S1.y) * d1.y < 0);
  };
  const arrivesRight = (pts) => {
    const prev = [...pts].reverse().find((q) => !sameSpot(q, S2));
    if (!prev) return true;
    return !((prev.x - S2.x) * d2.x < 0 || (prev.y - S2.y) * d2.y < 0);
  };
  let best = null;
  let bestScore = Infinity;
  for (const raw of candidates) {
    const pts = simplify(raw);
    if (crossesBox(pts, boxA) || crossesBox(pts, boxB)) continue;
    const score = routeLength(pts) + pts.length * 12 + (leavesRight(pts) ? 0 : 400) + (arrivesRight(pts) ? 0 : 400);
    if (score < bestScore) {
      bestScore = score;
      best = raw;
    }
  }
  return best ?? candidates[0];
}

function joinStart(S1, s1, first) {
  if (S1.x === first.x || S1.y === first.y) return [S1];
  return vertical(s1) ? [S1, pt(first.x, S1.y)] : [S1, pt(S1.x, first.y)];
}

function joinEnd(last, S2, s2) {
  if (S2.x === last.x || S2.y === last.y) return [S2];
  return vertical(s2) ? [pt(S2.x, last.y), S2] : [pt(last.x, S2.y), S2];
}

function snapEnd(points, index, neighbor, axis, value) {
  const p = points[index];
  if (!p || Math.abs(p[axis] - value) > SNAP_BACK || p[axis] === value) return;
  const n = points[neighbor];
  if (n && n[axis] === p[axis]) n[axis] = value;
  p[axis] = value;
}

function stubLength(A, s1, B, s2) {
  if (OPPOSITE[s1] !== s2) return STUB;
  const gap = vertical(s1) ? (B.y - A.y) * DIR[s1].y : (B.x - A.x) * DIR[s1].x;
  if (gap <= 0) return STUB;
  return Math.max(4, Math.min(STUB, Math.floor(gap / 2)));
}

function expandedRoute(fromNode, fromSize, toNode, toSize, edge) {
  const auto = autoSides(fromNode, fromSize, toNode, toSize);
  const s1 = SIDES.includes(edge?.fromSide) ? edge.fromSide : auto.from;
  const s2 = SIDES.includes(edge?.toSide) ? edge.toSide : auto.to;
  const a = anchors(fromNode, fromSize)[s1];
  const b = anchors(toNode, toSize)[s2];
  const A = pt(a.x, a.y);
  const B = pt(b.x, b.y);
  const stub = stubLength(A, s1, B, s2);
  const S1 = pt(A.x + DIR[s1].x * stub, A.y + DIR[s1].y * stub);
  const S2 = pt(B.x + DIR[s2].x * stub, B.y + DIR[s2].y * stub);
  const boxA = { x: fromNode.x, y: fromNode.y, w: fromSize.w, h: fromSize.h };
  const boxB = { x: toNode.x, y: toNode.y, w: toSize.w, h: toSize.h };
  const stored = Array.isArray(edge?.points) ? edge.points.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y)).map((p) => pt(p.x, p.y)) : [];
  if (stored.length) {
    snapEnd(stored, 0, 1, vertical(s1) ? 'x' : 'y', vertical(s1) ? S1.x : S1.y);
    snapEnd(stored, stored.length - 1, stored.length - 2, vertical(s2) ? 'x' : 'y', vertical(s2) ? S2.x : S2.y);
    const middle = [...joinStart(S1, s1, stored[0]), ...stored, ...joinEnd(stored[stored.length - 1], S2, s2)];
    const inner = simplify(middle);
    if (!crossesBox(inner, boxA) && !crossesBox(inner, boxB)) return { points: [A, ...middle, B], s1, s2, A, B, S1, S2, stored: true };
  }
  return { points: [A, ...elbowRoute(S1, s1, S2, s2, boxA, boxB), B], s1, s2, A, B, S1, S2, stored: false };
}

function pathOf(points) {
  return points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ');
}

function middleOf(points) {
  const i = Math.max(0, Math.floor((points.length - 2) / 2));
  const a = points[i];
  const b = points[i + 1] ?? a;
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

function autoPoints(fromNode, fromSize, toNode, toSize) {
  const sides = autoSides(fromNode, fromSize, toNode, toSize);
  const from = anchors(fromNode, fromSize)[sides.from];
  const to = anchors(toNode, toSize)[sides.to];
  const d = edgePath(from, to);
  const points = d.slice(1).split(' L').map((pair) => {
    const [x, y] = pair.trim().split(' ').map(Number);
    return { x, y };
  });
  return { sides, from, to, d, points };
}

export function edgeRoute(fromNode, fromSize, toNode, toSize, edge = null) {
  if (!customRoute(edge)) {
    const auto = autoPoints(fromNode, fromSize, toNode, toSize);
    return { from: auto.from, to: auto.to, d: auto.d, mid: { x: (auto.from.x + auto.to.x) / 2, y: (auto.from.y + auto.to.y) / 2 }, points: auto.points };
  }
  const route = expandedRoute(fromNode, fromSize, toNode, toSize, edge);
  const points = simplify(route.points);
  return { from: { ...route.A, side: route.s1 }, to: { ...route.B, side: route.s2 }, d: pathOf(points), mid: middleOf(points), points };
}

function segmentsOf(points) {
  const segments = [];
  for (let i = 1; i < points.length - 2; i++) {
    const a = points[i];
    const b = points[i + 1];
    segments.push({ index: i, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, horizontal: a.y === b.y });
  }
  return segments;
}

export function edgeHandles(fromNode, fromSize, toNode, toSize, edge) {
  if (!customRoute(edge)) {
    const auto = autoPoints(fromNode, fromSize, toNode, toSize);
    let points = auto.points.map((p) => pt(p.x, p.y));
    if (points.length === 2) {
      const [A, B] = points;
      const stub = stubLength(A, auto.sides.from, B, auto.sides.to);
      points = [A, pt(A.x + DIR[auto.sides.from].x * stub, A.y + DIR[auto.sides.from].y * stub), pt(B.x + DIR[auto.sides.to].x * stub, B.y + DIR[auto.sides.to].y * stub), B];
    }
    return { points, segments: segmentsOf(points), from: points[0], to: points[points.length - 1], fromSide: auto.sides.from, toSide: auto.sides.to };
  }
  const route = expandedRoute(fromNode, fromSize, toNode, toSize, edge);
  const keep = new Set([route.points[1], route.points[route.points.length - 2]]);
  const points = simplify(route.points, keep);
  return { points, segments: segmentsOf(points), from: route.A, to: route.B, fromSide: route.s1, toSide: route.s2 };
}

export function dragSegment(handles, index, dx, dy) {
  const points = handles.points.map((p) => ({ ...p }));
  const a = points[index];
  const b = points[index + 1];
  if (a && b && index >= 1 && index < points.length - 2) {
    if (a.y === b.y) {
      a.y = r(a.y + dy);
      b.y = a.y;
    } else {
      a.x = r(a.x + dx);
      b.x = a.x;
    }
  }
  return { fromSide: handles.fromSide, toSide: handles.toSide, points: points.slice(1, -1).slice(0, MAX_POINTS) };
}

export function sideNear(node, size, point) {
  const a = anchors(node, size);
  let best = 'top';
  let bestDist = Infinity;
  for (const side of SIDES) {
    const dist = Math.hypot(a[side].x - point.x, a[side].y - point.y);
    if (dist < bestDist) {
      bestDist = dist;
      best = side;
    }
  }
  return best;
}

export const setEdgeRoute = (data, id, { fromSide = null, toSide = null, points = null } = {}) =>
  mapEdge(data, id, (e) => ({
    ...e,
    fromSide: SIDES.includes(fromSide) ? fromSide : null,
    toSide: SIDES.includes(toSide) ? toSide : null,
    points: Array.isArray(points) && points.length ? points.slice(0, MAX_POINTS).map((p) => pt(p.x, p.y)) : null
  }));

export const resetEdgeRoute = (data, id) => setEdgeRoute(data, id, {});

const escapeLabel = (text) => {
  const clean = String(text ?? '').replace(/\s+/g, ' ').trim().replace(/#/g, '#35;').replace(/"/g, '#quot;');
  return clean || ' ';
};

const SHAPE_MERMAID = {
  accion: (t) => `["${t}"]`,
  estado: (t) => `(["${t}"])`,
  inicio: () => '(("Inicio"))',
  fin: () => '((("Fin")))',
  decision: (t) => `{"${t}"}`,
  actor: (t) => `(("${t}"))`
};

export function toMermaid(data, stepsById) {
  const ids = new Map(data.nodes.map((n, i) => [n.id, `n${i + 1}`]));
  const lines = ['flowchart TD'];
  for (const node of data.nodes) {
    const shape = SHAPE_MERMAID[node.kind] ?? SHAPE_MERMAID.accion;
    lines.push(`  ${ids.get(node.id)}${shape(escapeLabel(nodeLabel(node, stepsById).text))}`);
  }
  for (const edge of data.edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) continue;
    const label = String(edge.text ?? '').trim();
    const kind = edgeArrow(edge);
    const link = kind === 'both' ? '<-->' : kind === 'none' ? '---' : '-->';
    const arrow = label ? `${link}|"${escapeLabel(label).replace(/\|/g, '#124;')}"|` : link;
    const [a, b] = kind === 'start' ? [edge.to, edge.from] : [edge.from, edge.to];
    lines.push(`  ${ids.get(a)} ${arrow} ${ids.get(b)}`);
  }
  return `${lines.join('\n')}\n`;
}

export function createHistory(limit = 50) {
  let stack = [];
  let index = -1;
  return {
    push(data) {
      stack = stack.slice(0, index + 1);
      stack.push(data);
      if (stack.length > limit) stack = stack.slice(stack.length - limit);
      index = stack.length - 1;
    },
    amend(data) {
      if (index < 0) {
        this.push(data);
        return;
      }
      stack = stack.slice(0, index + 1);
      stack[index] = data;
    },
    undo() {
      if (index <= 0) return null;
      index -= 1;
      return stack[index];
    },
    redo() {
      if (index >= stack.length - 1) return null;
      index += 1;
      return stack[index];
    },
    get canUndo() {
      return index > 0;
    },
    get canRedo() {
      return index < stack.length - 1;
    }
  };
}

export function stripTexts(data) {
  return {
    nodes: (data?.nodes ?? []).map((n) => ({ ...n, text: '', stepId: null })),
    edges: (data?.edges ?? []).map((e) => ({ ...e, text: '' }))
  };
}

export function moveNodes(data, ids, dx, dy) {
  const set = new Set(ids);
  return {
    ...data,
    nodes: data.nodes.map((n) => (set.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n)),
    edges: data.edges.map((e) => (set.has(e.from) && set.has(e.to) && Array.isArray(e.points) ? { ...e, points: e.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) } : e))
  };
}

export function removeNodes(data, ids) {
  const set = new Set(ids);
  return { ...data, nodes: data.nodes.filter((n) => !set.has(n.id)), edges: data.edges.filter((e) => !set.has(e.from) && !set.has(e.to)) };
}

export function canDuplicate(data, ids) {
  const set = new Set(ids);
  const edges = data.edges.filter((e) => set.has(e.from) && set.has(e.to)).length;
  return data.nodes.length + set.size <= MAX_NODES && data.edges.length + edges <= MAX_EDGES;
}

export function duplicateNodes(data, ids, offset, rawId) {
  const used = new Set([...data.nodes.map((n) => n.id), ...data.edges.map((e) => e.id)]);
  const makeId = (prefix) => {
    let id = rawId(prefix);
    while (used.has(id)) id = rawId(prefix);
    used.add(id);
    return id;
  };
  const set = new Set(ids);
  const map = new Map();
  const nodes = [];
  for (const n of data.nodes) {
    if (!set.has(n.id)) continue;
    const id = makeId('n');
    map.set(n.id, id);
    nodes.push({ ...n, id, x: n.x + offset, y: n.y + offset, stepId: null });
  }
  const edges = [];
  for (const e of data.edges) {
    if (!map.has(e.from) || !map.has(e.to)) continue;
    const copy = { ...e, id: makeId('e'), from: map.get(e.from), to: map.get(e.to) };
    if (Array.isArray(e.points)) copy.points = e.points.map((p) => ({ x: p.x + offset, y: p.y + offset }));
    edges.push(copy);
  }
  return { data: { ...data, nodes: [...data.nodes, ...nodes], edges: [...data.edges, ...edges] }, ids: nodes.map((n) => n.id) };
}
