const SNAPSHOT_KEY = 'ldp_today_v1';

export function createStore(initial) {
  let state = { ...initial };
  const listeners = new Set();
  return {
    get: () => state,
    set(patch) {
      state = { ...state, ...patch };
      for (const fn of listeners) fn(state);
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    }
  };
}

export function saveSnapshot(storage, data) {
  try {
    storage.setItem(SNAPSHOT_KEY, JSON.stringify(data));
  } catch {
    return;
  }
}

export function loadSnapshot(storage) {
  try {
    const raw = storage.getItem(SNAPSHOT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
