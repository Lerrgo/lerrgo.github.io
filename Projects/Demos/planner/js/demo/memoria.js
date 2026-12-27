// Sustituye al almacenamiento del navegador: el demo no guarda nada en el aparato de quien lo visita.
export function crearMemoria() {
  const datos = new Map();
  return {
    get length() {
      return datos.size;
    },
    key: (i) => [...datos.keys()][i] ?? null,
    getItem: (k) => datos.get(k) ?? null,
    setItem: (k, v) => void datos.set(k, String(v)),
    removeItem: (k) => void datos.delete(k)
  };
}
