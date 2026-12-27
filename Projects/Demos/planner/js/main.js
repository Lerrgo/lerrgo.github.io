import { api } from './api.js';
import { startApp } from './app.js';
import { pinViewport } from './viewport.js';
import { createMotion } from './motion.js';
import { crearMemoria } from './demo/memoria.js';
import { ponerCinta } from './demo/cinta.js';

document.body.addEventListener('touchstart', () => {}, { passive: true });
pinViewport(document, window);
ponerCinta(document);

const storage = crearMemoria();
startApp(document.getElementById('app'), { apiFn: api, storage, win: window, motion: createMotion({ storage, win: window }) });
