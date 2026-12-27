import { crearApi } from './demo/simulador.js';

const responder = crearApi();

export async function api(path, options = {}) {
  return responder(path, options);
}
