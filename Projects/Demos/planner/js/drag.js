const SCROLL_SLOP = 8;
const RETURN_MS = 200;

export function makeDraggable(el, { payload, onDrop, longPressMs = 250, threshold = 4, win = el.ownerDocument.defaultView, hitTest, ghostFrom = el, dropAttr = 'data-drop-front' } = {}) {
  const doc = el.ownerDocument;
  const findAt = hitTest ?? ((x, y) => doc.elementFromPoint(x, y));
  let active = false;
  el.addEventListener('touchmove', (e) => {
    if (active && e.cancelable) e.preventDefault();
  }, { passive: false });

  el.addEventListener('pointerdown', (down) => {
    if (down.pointerType === 'mouse' && down.button !== 0) return;
    const touchLike = down.pointerType === 'touch' || down.pointerType === 'pen';
    const x0 = down.clientX;
    const y0 = down.clientY;
    let lifted = false;
    let ghost = null;
    let target = null;
    let timer = null;

    const setTarget = (next) => {
      if (next === target) return;
      target?.classList.remove('is-drop-target');
      target = next;
      target?.classList.add('is-drop-target');
    };

    const blockScroll = (e) => {
      if (lifted && e.cancelable) e.preventDefault();
    };

    const lift = () => {
      lifted = true;
      active = true;
      ghostFrom.classList.add('is-lifted');
      const rect = ghostFrom.getBoundingClientRect();
      ghost = ghostFrom.cloneNode(true);
      ghost.classList.remove('is-lifted');
      ghost.classList.add('drag-ghost');
      ghost.style.width = `${rect.width}px`;
      ghost.style.left = `${rect.left}px`;
      ghost.style.top = `${rect.top}px`;
      doc.body.append(ghost);
      try {
        el.setPointerCapture?.(down.pointerId);
      } catch {
        return;
      }
    };

    const cleanup = () => {
      win.clearTimeout(timer);
      doc.removeEventListener('pointermove', move, true);
      doc.removeEventListener('pointerup', up, true);
      doc.removeEventListener('pointercancel', cancel, true);
      doc.removeEventListener('keydown', key, true);
      doc.removeEventListener('touchmove', blockScroll, { capture: true });
      setTarget(null);
      const wasActive = active;
      active = false;
      ghostFrom.classList.remove('is-lifted');
      if (wasActive) doc.dispatchEvent(new win.Event('dragend'));
    };

    const dropGhost = (returning) => {
      if (!ghost) return;
      const g = ghost;
      ghost = null;
      if (returning) {
        g.classList.add('is-returning');
        g.style.transform = 'translate(0, 0)';
        win.setTimeout(() => g.remove(), RETURN_MS);
      } else {
        g.remove();
      }
    };

    function move(e) {
      const dx = e.clientX - x0;
      const dy = e.clientY - y0;
      if (!lifted) {
        if (touchLike) {
          if (Math.hypot(dx, dy) > SCROLL_SLOP) cleanup();
          return;
        }
        if (Math.hypot(dx, dy) < threshold) return;
        lift();
      }
      if (ghost) ghost.style.transform = `translate(${dx}px, ${dy}px) scale(1.03)`;
      setTarget(findAt(e.clientX, e.clientY)?.closest?.(`[${dropAttr}]`) ?? null);
    }

    function up() {
      const wasLifted = lifted;
      const dest = target;
      cleanup();
      if (!wasLifted) return;
      if (dest) {
        dropGhost(false);
        onDrop(payload, dest.getAttribute(dropAttr) || null);
      } else {
        dropGhost(true);
      }
    }

    function cancel() {
      const wasLifted = lifted;
      cleanup();
      if (wasLifted) dropGhost(true);
    }

    function key(e) {
      if (e.key === 'Escape') cancel();
    }

    doc.addEventListener('pointermove', move, true);
    doc.addEventListener('pointerup', up, true);
    doc.addEventListener('pointercancel', cancel, true);
    doc.addEventListener('keydown', key, true);
    doc.addEventListener('touchmove', blockScroll, { capture: true, passive: false });
    if (touchLike) timer = win.setTimeout(lift, longPressMs);
  }, { passive: true });
}
