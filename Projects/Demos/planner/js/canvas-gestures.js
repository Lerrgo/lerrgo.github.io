const noop = () => {};

export function attachCanvasGestures(svg, options) {
  const {
    hitNode = () => null,
    hitAnchor = () => null,
    hitEdge = () => null,
    hitHandle = () => null,
    onHandleDrag = noop,
    getView,
    onTap = noop,
    onNodeDrag = noop,
    onConnect = noop,
    onView = noop,
    isMarquee = () => false,
    onMarquee = noop,
    minScale = 0.4,
    maxScale = 2.5,
    threshold = 4
  } = options;
  const doc = svg.ownerDocument;
  const passive = { passive: true };
  const pointers = new Map();
  let gesture = null;

  svg.style.touchAction = 'none';

  const local = (ev) => {
    const rect = svg.getBoundingClientRect();
    return { x: ev.clientX - rect.left, y: ev.clientY - rect.top };
  };
  const clampScale = (s) => Math.min(maxScale, Math.max(minScale, s));
  const toWorld = (p, view) => ({ x: (p.x - view.x) / view.scale, y: (p.y - view.y) / view.scale });
  const moved = (g, p) => Math.hypot(p.x - g.start.x, p.y - g.start.y) >= threshold;
  const nodeDelta = (g, p) => ({ dx: (p.x - g.start.x) / g.view.scale, dy: (p.y - g.start.y) / g.view.scale });

  const endSingle = (cancelled) => {
    const g = gesture;
    if (!g) return;
    if (g.mode === 'node') {
      if (cancelled) onNodeDrag(g.nodeId, 0, 0, true);
      else onNodeDrag(g.nodeId, g.dx, g.dy, true);
    } else if (g.mode === 'handle') {
      if (cancelled) onHandleDrag(g.handle, 0, 0, true);
      else onHandleDrag(g.handle, g.dx, g.dy, true);
    } else if (g.mode === 'connect') {
      onConnect(g.fromId, null, g.last, true);
    } else if (g.mode === 'marquee') {
      const w = toWorld(g.start, g.view);
      onMarquee(w, w, true);
    }
  };

  const startPinch = () => {
    const [a, b] = [...pointers.values()];
    const view = getView();
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    gesture = { mode: 'pinch', view, dist: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)), world: toWorld(mid, view) };
  };

  const down = (ev) => {
    if (ev.button > 0) return;
    if (ev.isPrimary && pointers.size) {
      pointers.clear();
      gesture = null;
    }
    try {
      svg.setPointerCapture?.(ev.pointerId);
    } catch {
      pointers.delete(ev.pointerId);
    }
    const p = local(ev);
    pointers.set(ev.pointerId, p);
    if (pointers.size === 2) {
      if (gesture?.mode === 'marquee' || gesture?.mode === 'pending-marquee') {
        const w = toWorld(gesture.start, gesture.view);
        if (gesture.mode === 'marquee') onMarquee(w, w, true, true);
        gesture = null;
      } else endSingle(false);
      startPinch();
      return;
    }
    if (pointers.size > 2) return;
    const view = getView();
    const handle = hitHandle(ev.target);
    if (handle) {
      gesture = { mode: 'pending-handle', id: ev.pointerId, handle, start: p, view, dx: 0, dy: 0 };
      return;
    }
    const anchor = hitAnchor(ev.target);
    if (anchor) {
      gesture = { mode: 'connect', id: ev.pointerId, fromId: anchor.nodeId, start: p, last: p, view };
      return;
    }
    const nodeId = hitNode(ev.target);
    if (nodeId) {
      gesture = { mode: 'pending-node', id: ev.pointerId, nodeId, start: p, view, dx: 0, dy: 0 };
      return;
    }
    gesture = { mode: isMarquee() ? 'pending-marquee' : 'pending-bg', id: ev.pointerId, edgeId: hitEdge(ev.target), start: p, view };
  };

  const move = (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    const p = local(ev);
    pointers.set(ev.pointerId, p);
    const g = gesture;
    if (!g) return;
    if (g.mode === 'pinch') {
      if (pointers.size < 2) return;
      const [a, b] = [...pointers.values()];
      const scale = clampScale(g.view.scale * (Math.hypot(b.x - a.x, b.y - a.y) / g.dist));
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      onView({ x: mid.x - g.world.x * scale, y: mid.y - g.world.y * scale, scale });
      return;
    }
    if (g.id !== ev.pointerId) return;
    if (g.mode === 'connect') {
      g.last = p;
      onConnect(g.fromId, null, p, false);
      return;
    }
    if (g.mode === 'pending-handle' && moved(g, p)) g.mode = 'handle';
    if (g.mode === 'handle') {
      const { dx, dy } = nodeDelta(g, p);
      g.dx = dx;
      g.dy = dy;
      onHandleDrag(g.handle, dx, dy, false);
      return;
    }
    if (g.mode === 'pending-node' && moved(g, p)) g.mode = 'node';
    if (g.mode === 'pending-bg' && moved(g, p)) g.mode = 'pan';
    if (g.mode === 'pending-marquee' && moved(g, p)) g.mode = 'marquee';
    if (g.mode === 'marquee') {
      onMarquee(toWorld(g.start, g.view), toWorld(p, g.view), false);
      return;
    }
    if (g.mode === 'node') {
      const { dx, dy } = nodeDelta(g, p);
      g.dx = dx;
      g.dy = dy;
      onNodeDrag(g.nodeId, dx, dy, false);
    } else if (g.mode === 'pan') {
      onView({ x: g.view.x + p.x - g.start.x, y: g.view.y + p.y - g.start.y, scale: g.view.scale });
    }
  };

  const up = (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    const p = local(ev);
    pointers.delete(ev.pointerId);
    const g = gesture;
    if (!g) return;
    if (g.mode === 'pinch' || g.mode === 'rest') {
      gesture = pointers.size ? { mode: 'rest' } : null;
      return;
    }
    if (g.id !== ev.pointerId) return;
    gesture = null;
    if (g.mode === 'connect') {
      const el = doc.elementFromPoint ? doc.elementFromPoint(ev.clientX, ev.clientY) : null;
      const target = el ? hitNode(el) : null;
      onConnect(g.fromId, target && target !== g.fromId ? target : null, p, true);
      return;
    }
    if (g.mode === 'node') {
      const { dx, dy } = nodeDelta(g, p);
      onNodeDrag(g.nodeId, dx, dy, true);
      return;
    }
    if (g.mode === 'handle') {
      const { dx, dy } = nodeDelta(g, p);
      onHandleDrag(g.handle, dx, dy, true);
      return;
    }
    if (g.mode === 'pending-handle') return;
    if (g.mode === 'marquee') {
      onMarquee(toWorld(g.start, g.view), toWorld(p, g.view), true);
      return;
    }
    if (g.mode === 'pending-node' || g.mode === 'pending-bg' || g.mode === 'pending-marquee') {
      const w = toWorld(g.start, g.view);
      onTap({ nodeId: g.nodeId ?? null, edgeId: g.edgeId ?? null, x: w.x, y: w.y });
    }
  };

  const cancel = (ev) => {
    if (!pointers.has(ev.pointerId)) return;
    pointers.delete(ev.pointerId);
    if (gesture && gesture.id === ev.pointerId) endSingle(true);
    gesture = pointers.size ? { mode: 'rest' } : null;
  };

  const wheel = (ev) => {
    ev.preventDefault();
    const view = getView();
    if (ev.ctrlKey) {
      const p = local(ev);
      const scale = clampScale(view.scale * Math.exp(-ev.deltaY * 0.01));
      const world = toWorld(p, view);
      onView({ x: p.x - world.x * scale, y: p.y - world.y * scale, scale });
      return;
    }
    onView({ x: view.x - ev.deltaX, y: view.y - ev.deltaY, scale: view.scale });
  };
  const active = { passive: false };

  svg.addEventListener('wheel', wheel, active);
  svg.addEventListener('pointerdown', down, passive);
  doc.addEventListener('pointermove', move, passive);
  doc.addEventListener('pointerup', up, passive);
  doc.addEventListener('pointercancel', cancel, passive);

  return () => {
    svg.removeEventListener('wheel', wheel, active);
    svg.removeEventListener('pointerdown', down, passive);
    doc.removeEventListener('pointermove', move, passive);
    doc.removeEventListener('pointerup', up, passive);
    doc.removeEventListener('pointercancel', cancel, passive);
    pointers.clear();
    gesture = null;
  };
}
