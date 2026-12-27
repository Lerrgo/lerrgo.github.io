export function createOutbox(storage, key = 'ldp_outbox_v1') {
  let memory = null;

  const read = () => {
    if (memory) return memory;
    try {
      const raw = storage?.getItem(key);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch {
      memory = [];
      return memory;
    }
  };

  const write = (list) => {
    if (memory) {
      memory = list;
      return;
    }
    try {
      if (list.length) storage.setItem(key, JSON.stringify(list));
      else storage.removeItem?.(key);
    } catch {
      memory = list;
    }
  };

  return {
    list: () => [...read()],
    size: () => read().length,
    push: (entry) => write([...read(), entry]),
    remove: (uuid) => write(read().filter((e) => e.uuid !== uuid)),
    update: (uuid, patch) => write(read().map((e) => (e.uuid === uuid ? { ...e, ...patch } : e))),
    rewrite: (fromId, toId) =>
      write(read().map((e) => (e.taskId === fromId ? { ...e, taskId: toId, path: e.path.split(fromId).join(toId) } : e)))
  };
}
