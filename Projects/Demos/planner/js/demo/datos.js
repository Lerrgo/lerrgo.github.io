const pad = (n) => String(n).padStart(2, '0');
const isoDia = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export function calendario(ahora) {
  const base = (n) => new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate() + n);
  const corrido = (n) => n;
  const habil = (n) => {
    let dias = 0;
    const paso = Math.sign(n);
    for (let faltan = Math.abs(n); faltan > 0; ) {
      dias += paso;
      if (![0, 6].includes(base(dias).getDay())) faltan--;
    }
    return dias;
  };
  const hora = (dias, texto) => {
    const [h, m] = texto.split(':').map(Number);
    const d = base(dias);
    d.setHours(h, m, 0, 0);
    const tope = Math.max(base(0).getTime(), ahora.getTime() - 60000);
    return new Date(Math.min(d.getTime(), tope)).toISOString();
  };
  return { dia: (n) => isoDia(base(n)), hora, habil, corrido };
}

// tareas: [nombre, prioridad, inicio, fin, { hora, hecha }]; pasos: [texto, día en que se hizo o null]
// Los días son relativos a hoy: hábiles en Trabajo, corridos en Personal.
const FRENTES = [
  {
    id: 'sitio',
    nombre: 'Lanzamiento del sitio web',
    espacio: 'trabajo',
    color: 'celeste',
    inicio: -17,
    fin: 14,
    tareas: [
      ['Definir el mapa del sitio', 2, -17, -14, { hecha: -14 }],
      ['Elegir tipografía y paleta', 3, -13, -11, { hecha: -11 }],
      ['Maquetar la página de inicio', 1, -10, -6, { hecha: -6 }],
      ['Escribir los textos de Nosotros', 3, -7, -4, { hecha: -3 }],
      ['Preparar las fotos de producto', 2, -5, -1, { hecha: 0 }],
      ['Corregir el menú en pantallas pequeñas', 1, -2, -1],
      ['Revisar la página de inicio en el móvil', 1, null, 0, { hora: '10:30' }],
      ['Conectar el formulario de contacto', 2, 0, 2],
      ['Maquetar la página de servicios', 2, 1, 5],
      ['Optimizar las imágenes', 3, 3, 4],
      ['Revisar contraste y uso con teclado', 2, 6, 8],
      ['Redirigir las direcciones antiguas', 3, 8, 9],
      ['Prueba con cinco usuarios', 1, 9, 11],
      ['Ajustes finales después de la prueba', 2, 11, 13],
      ['Publicar el sitio', 1, null, 14, { hora: '09:00' }],
      ['Pensar ideas para la sección de novedades', 4, null, null]
    ],
    pasos: [['Estructura aprobada', -14], ['Diseño visual aprobado', -11], ['Página de inicio lista', -6], ['Textos completos', -3], ['Formulario funcionando', null], ['Páginas interiores listas', null], ['Prueba con usuarios', null], ['Sitio publicado', null]],
    retomar: [
      [-1, '17:35', 'La portada ya se ve bien en escritorio. En el móvil el menú tapa el título; probé con menos margen y casi queda. Falta conectar el formulario y confirmar a qué correo llega.', 'Formulario funcionando'],
      [-4, '17:10', 'Textos de Nosotros a medio camino. Falta el párrafo del equipo y elegir dos fotos.'],
      [-7, '16:50', 'Portada armada con textos de relleno. Lo siguiente es cambiar los titulares por los definitivos.']
    ],
    notas: [
      [-2, '11:20', 'Lista antes de publicar', '## Contenido\n- [x] Textos de la portada\n- [x] Fotos de producto\n- [ ] Aviso de privacidad\n\n## Técnica\n- [x] Título y descripción de cada página\n- [ ] Formulario probado con un envío real\n- [ ] Imágenes con peso menor a 200 KB\n- [ ] Página de error propia'],
      [-9, '15:05', 'Decisiones de diseño', '# Lo acordado\n1. Una sola acción por pantalla: pedir cotización.\n2. Titulares cortos, de una línea en escritorio.\n3. Sin carrusel en la portada.\n\nSi algo no cabe en el móvil, se quita también en escritorio.']
    ],
    bitacora: [[-1, '09:20', 'manual', 'El menú se rompe por debajo de 400 px. Ya encontré la regla que lo causa.'], [-1, '11:40', 'foco', '50 min'], [-3, '15:30', 'manual', 'Reunión corta: se queda la portada con una sola foto grande.'], [-6, '10:15', 'foco', '1 h 20 min'], [-10, '16:00', 'manual', 'Descartada la versión con menú lateral.']]
  },
  {
    id: 'informe',
    nombre: 'Informe trimestral de ventas',
    espacio: 'trabajo',
    color: 'naranja',
    inicio: -8,
    fin: 6,
    tareas: [
      ['Reunir los datos de los tres meses', 1, -8, -6, { hecha: -6 }],
      ['Quitar pedidos duplicados', 2, -5, -3, { hecha: -3 }],
      ['Comparar con el trimestre anterior', 2, -3, 0, { hecha: 0 }],
      ['Completar la tabla de devoluciones', 2, -3, -2],
      ['Calcular la variación por categoría', 1, -1, 0],
      ['Dibujar el gráfico de ventas por mes', 2, 0, 1],
      ['Redactar el resumen ejecutivo', 1, 1, 3],
      ['Revisar las cifras con contabilidad', 2, null, 3, { hora: '15:00' }],
      ['Armar la presentación', 2, 3, 5],
      ['Ensayar la presentación', 3, null, 5, { hora: '16:00' }],
      ['Entregar el informe', 1, null, 6, { hora: '11:00' }],
      ['Guardar los archivos de trabajo', 4, 7, 8]
    ],
    pasos: [['Datos reunidos', -6], ['Datos sin duplicados', -3], ['Comparación con el trimestre anterior', 0], ['Gráficos listos', null], ['Resumen redactado', null], ['Cifras revisadas por contabilidad', null], ['Informe entregado', null]],
    retomar: [
      [-1, '18:05', 'La base ya está limpia y los totales cuadran. La categoría Hogar baja más de lo esperado: antes de escribirlo hay que revisar si faltan devoluciones.', 'Gráficos listos'],
      [-4, '17:45', 'Quedan pedidos repetidos en el segundo mes. Se reconocen porque tienen la misma hora exacta.']
    ],
    notas: [[-1, '16:30', 'Preguntas que debe responder', '- ¿Qué categoría creció más y por qué?\n- ¿Las devoluciones subieron o solo se registran mejor?\n- ¿Qué se recomienda para el próximo trimestre?\n\nMáximo ocho láminas. La primera lleva la conclusión, no el índice.']],
    bitacora: [[-1, '10:10', 'manual', 'Los totales cuadran con el cierre de caja de los tres meses.'], [-2, '14:20', 'foco', '45 min'], [-3, '09:30', 'manual', 'Encontré 38 pedidos repetidos; quedaron fuera del cálculo.'], [-6, '17:00', 'manual', 'Recibidos los tres archivos con el mismo formato.']]
  },
  {
    id: 'mudanza',
    nombre: 'Mudanza de oficina',
    espacio: 'trabajo',
    color: 'verde',
    inicio: -12,
    fin: 18,
    tareas: [
      ['Medir la oficina nueva', 2, null, -12, { hecha: -12 }],
      ['Pedir tres cotizaciones de transporte', 2, -10, -7, { hecha: -6 }],
      ['Confirmar la fecha con el transporte', 1, null, -3],
      ['Llamar a la administración del edificio', 2, null, 0, { hora: '16:00' }],
      ['Hacer el inventario de equipos', 2, 2, 6],
      ['Dibujar el plano de puestos', 3, 4, 7],
      ['Contratar el servicio de internet', 1, 5, 9],
      ['Revisar la instalación eléctrica', 2, 7, 8],
      ['Comprar cajas y etiquetas', 4, null, 8],
      ['Avisar el cambio de dirección', 3, 10, 12],
      ['Embalar archivo y documentos', 2, 13, 17],
      ['Día de la mudanza', 1, null, 18, { hora: '08:00' }]
    ],
    pasos: [['Medidas tomadas', -12], ['Cotizaciones comparadas', -6], ['Transporte confirmado', null], ['Inventario hecho', null], ['Internet contratado', null], ['Todo embalado', null], ['Oficina nueva funcionando', null]],
    retomar: [
      [-5, '12:30', 'Elegida la segunda cotización: incluye embalaje y es la única con horario de sábado. Falta que confirmen la fecha y pedir permiso para usar el ascensor de carga.', 'Transporte confirmado'],
      [-8, '17:20', 'Llegaron dos de las tres cotizaciones. La tercera la prometen para mañana.']
    ],
    notas: [[-6, '10:00', 'Comparación de transporte', '# Tres opciones\n- Opción A: más barata, sin embalaje.\n- Opción B: incluye embalaje y trabaja sábados.\n- Opción C: la más rápida, pero cobra por piso.\n\nQueda la B.']],
    bitacora: [[-5, '10:40', 'manual', 'El ascensor de carga se reserva con una semana de anticipación.'], [-9, '15:15', 'manual', 'La sala grande tiene cuatro tomas; hacen falta seis.']]
  },
  {
    id: 'curso',
    nombre: 'Curso de estadística',
    espacio: 'personal',
    color: 'indigo',
    inicio: -21,
    fin: 22,
    tareas: [
      ['Unidad 1: medidas de resumen', 2, -21, -15, { hecha: -15 }],
      ['Unidad 2: probabilidad', 2, -14, -8, { hecha: -7 }],
      ['Unidad 3: distribuciones', 2, -5, 2],
      ['Repasar las fórmulas de la semana', 3, null, 0, { hora: '19:00' }],
      ['Entregar los ejercicios de la unidad 3', 1, null, 3],
      ['Unidad 4: intervalos de confianza', 2, 4, 10],
      ['Unidad 5: pruebas de hipótesis', 2, 11, 18],
      ['Examen final', 1, null, 22, { hora: '10:00' }]
    ],
    pasos: [['Unidad 1', -15], ['Unidad 2', -7], ['Unidad 3', null], ['Unidad 4', null], ['Unidad 5', null], ['Examen final', null]],
    retomar: [
      [-1, '20:40', 'Terminé la distribución normal. Me confundo al estandarizar cuando piden la cola derecha: repetir los ejercicios 7 y 9 antes de seguir.', 'Unidad 3'],
      [-7, '21:05', 'Unidad 2 cerrada. El árbol de probabilidades ayuda más que la fórmula.']
    ],
    notas: [[-1, '20:30', 'Cómo elegir la distribución', '- Éxitos en un número fijo de intentos: binomial\n- Conteo en un intervalo de tiempo: Poisson\n- Medidas que se agrupan alrededor del promedio: normal\n\n- [x] Hacer la tabla resumen\n- [ ] Resolver un ejemplo de cada una']],
    bitacora: [[-1, '19:50', 'foco', '50 min'], [-3, '20:10', 'manual', 'El video de la clase 3 explica mejor la tabla que el libro.'], [-5, '19:30', 'foco', '40 min']]
  },
  {
    id: 'carrera',
    nombre: 'Carrera de 10 km',
    espacio: 'personal',
    color: 'purpura',
    inicio: -14,
    fin: 20,
    tareas: [
      ['Comprar zapatillas de correr', 2, null, -6, { hecha: -6 }],
      ['Rutina de estiramientos', 4, null, -1],
      ['Trote suave de 5 km', 3, null, 0, { hora: '18:00' }],
      ['Trote largo de 8 km', 2, null, 4, { hora: '07:00' }],
      ['Semana de más distancia', 3, 7, 13],
      ['Carrera de 10 km', 1, null, 20, { hora: '07:00' }]
    ],
    pasos: [['Zapatillas listas', -6], ['5 km sin parar', -2], ['8 km sin parar', null], ['Semana de descanso antes de la carrera', null], ['Carrera terminada', null]],
    retomar: [
      [-2, '19:15', '5 km sin parar por primera vez, a ritmo cómodo. La próxima salida es larga: salir temprano y llevar agua.', '8 km sin parar'],
      [-6, '18:40', 'Zapatillas nuevas. Usarlas primero en salidas cortas.']
    ],
    notas: [[-4, '08:10', 'Ruta de los 8 km', 'Dos vueltas al parque y regreso por la avenida.\n\n- Agua en el kilómetro 4\n- Evitar la subida del final']],
    bitacora: [[-2, '18:50', 'manual', '5 km en 33 minutos.'], [-4, '18:30', 'manual', '4 km con dos pausas cortas.']]
  }
];

const SUELTAS = [
  ['Preparar la agenda de la reunión de equipo', 2, null, 0, { hora: '09:00', espacio: 'trabajo' }],
  ['Reservar sala para la reunión mensual', 3, null, 2, { espacio: 'trabajo' }],
  ['Renovar la licencia del programa de diseño', 3, null, null, { espacio: 'trabajo' }],
  ['Actualizar la firma del correo', 4, null, null, { espacio: 'trabajo' }],
  ['Comprar un regalo de cumpleaños', 3, null, 5, { espacio: 'personal' }],
  ['Ordenar las fotos del año', 4, null, null, { espacio: 'personal' }]
];

const pieza = (id, kind, x, y, text = '', paso = null) => ({ id, kind, x, y, text, stepId: paso });
const flecha = (from, to, text = '', extra = {}) => ({ id: `${from}-${to}`, from, to, text, arrow: 'end', fromSide: null, toSide: null, points: null, ...extra });

const DIAGRAMAS = [
  {
    id: 'diagrama-sitio',
    frente: 'sitio',
    titulo: 'De la maqueta a la publicación',
    editado: [-1, '16:20'],
    data: {
      nodes: [
        pieza('a', 'inicio', 0, 0),
        pieza('b', 'accion', 160, 0, 'Textos completos', 'sitio-paso-4'),
        pieza('c', 'accion', 390, 0, 'Páginas interiores listas', 'sitio-paso-6'),
        pieza('d', 'decision', 710, 0, '¿Se ve bien en el móvil?'),
        pieza('e', 'accion', 710, 190, 'Corregir la maqueta'),
        pieza('f', 'accion', 1020, 0, 'Prueba con usuarios', 'sitio-paso-7'),
        pieza('g', 'actor', 1210, 0, 'Cinco usuarios'),
        pieza('h', 'estado', 1020, 190, 'Sitio publicado', 'sitio-paso-8'),
        pieza('i', 'fin', 1210, 190)
      ],
      edges: [flecha('a', 'b'), flecha('b', 'c'), flecha('c', 'd'), flecha('d', 'f', 'Sí'), flecha('d', 'e', 'No'), flecha('e', 'c', '', { fromSide: 'left', toSide: 'bottom' }), flecha('g', 'f'), flecha('f', 'h'), flecha('h', 'i')]
    }
  },
  {
    id: 'diagrama-informe',
    frente: 'informe',
    titulo: 'Camino del informe trimestral',
    editado: [-2, '10:45'],
    data: {
      nodes: [
        pieza('a', 'inicio', 0, 0),
        pieza('b', 'accion', 160, 0, 'Datos reunidos', 'informe-paso-1'),
        pieza('c', 'accion', 380, 0, 'Datos sin duplicados', 'informe-paso-2'),
        pieza('d', 'decision', 680, 0, '¿Cuadran los totales?'),
        pieza('e', 'actor', 950, 0, 'Equipo contable'),
        pieza('f', 'accion', 680, 200, 'Gráficos listos', 'informe-paso-4'),
        pieza('g', 'accion', 420, 200, 'Resumen redactado', 'informe-paso-5'),
        pieza('h', 'estado', 180, 200, 'Informe entregado', 'informe-paso-7'),
        pieza('i', 'fin', 0, 200)
      ],
      edges: [flecha('a', 'b'), flecha('b', 'c'), flecha('c', 'd'), flecha('d', 'e', 'No', { arrow: 'both' }), flecha('d', 'f', 'Sí'), flecha('f', 'g'), flecha('g', 'h'), flecha('h', 'i')]
    }
  }
];

const PLANTILLAS = [
  { id: 'plantilla-revision', titulo: 'Proceso con revisión', data: {
    nodes: [pieza('a', 'inicio', 0, 0), pieza('b', 'accion', 160, 0), pieza('c', 'decision', 370, 0), pieza('d', 'accion', 370, 170), pieza('e', 'estado', 580, 0), pieza('f', 'fin', 740, 0)],
    edges: [flecha('a', 'b'), flecha('b', 'c'), flecha('c', 'e'), flecha('c', 'd'), flecha('d', 'b', '', { fromSide: 'left', toSide: 'bottom' }), flecha('e', 'f')]
  } }
];

const CHECKLISTS = [
  ['Preparar una reunión', ['Escribir el objetivo', 'Enviar la agenda', 'Reservar la sala', 'Reunir los documentos', 'Repartir los acuerdos']],
  ['Preparar un viaje', ['Reservar transporte', 'Reservar alojamiento', 'Revisar documentos', 'Hacer la maleta', 'Avisar las fechas']],
  ['Publicar un informe', ['Revisar las cifras', 'Leer en voz alta', 'Comprobar los gráficos', 'Pedir una segunda lectura', 'Enviar', 'Guardar los archivos']]
];

const FRASES = [
  'Lo que se deja anotado hoy es tiempo que se gana mañana.',
  'Un proyecto en pausa solo necesita saber cuál era el siguiente paso.',
  'Primero lo que vence, después lo que grita.'
];

export function crearDatos(ahora) {
  const cal = calendario(ahora);
  const antiguo = cal.hora(-26, '09:00');
  const datos = { fronts: [], tasks: [], steps: [], resumes: [], log: [], notes: [], diagrams: [], checklists: [], lastFrontId: 'sitio', media: null };

  const tarea = ([content, priority, inicio, fin, extra = {}], id, space, frontId, correr) => ({
    id,
    content,
    priority,
    dueDate: fin === null ? null : cal.dia(correr(fin)),
    dueTime: extra.hora ?? null,
    startDate: inicio === null ? null : cal.dia(correr(inicio)),
    space,
    frontId,
    assignedAt: frontId ? antiguo : null,
    completedAt: extra.hecha === undefined ? null : cal.hora(correr(extra.hecha), '09:40')
  });

  FRENTES.forEach((f, sort) => {
    const correr = f.espacio === 'trabajo' ? cal.habil : cal.corrido;
    const cuando = (n, hora) => cal.hora(correr(n), hora);
    const log = [];
    f.tareas.forEach((t, i) => {
      const fila = tarea(t, `${f.id}-tarea-${i + 1}`, f.espacio, f.id, correr);
      datos.tasks.push(fila);
      if (fila.completedAt) log.push({ id: `${fila.id}-hecha`, kind: 'tarea_completada', text: fila.content, createdAt: fila.completedAt, ref: fila.id });
    });
    f.pasos.forEach(([text, hecho], i) => {
      const id = `${f.id}-paso-${i + 1}`;
      const doneAt = hecho === null ? null : cuando(hecho, '09:55');
      datos.steps.push({ id, frontId: f.id, text, done: doneAt !== null, sort: i, updatedAt: doneAt ?? antiguo, doneAt });
      if (doneAt) log.push({ id: `${id}-hecho`, kind: 'paso_hecho', text, createdAt: doneAt, ref: id });
    });
    f.retomar.forEach(([n, hora, text, siguiente], i) => {
      const createdAt = cuando(n, hora);
      const paso = siguiente ? datos.steps.find((s) => s.frontId === f.id && s.text === siguiente) : null;
      datos.resumes.push({ id: `${f.id}-retomar-${i + 1}`, frontId: f.id, text, nextStepId: paso?.id ?? null, nextTaskId: null, createdAt });
      log.push({ id: `${f.id}-retomar-${i + 1}-log`, kind: 'retomar', text, createdAt, ref: null });
    });
    f.bitacora.forEach(([n, hora, kind, text], i) => log.push({ id: `${f.id}-log-${i + 1}`, kind, text, createdAt: cuando(n, hora), ref: null }));
    f.notas.forEach(([n, hora, title, body], i) => {
      const at = cuando(n, hora);
      datos.notes.push({ id: `${f.id}-nota-${i + 1}`, frontId: f.id, title, body, createdAt: at, updatedAt: at });
    });
    log.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    datos.log.push(...log.map((l) => ({ ...l, frontId: f.id })));
    datos.fronts.push({
      id: f.id,
      name: f.nombre,
      space: f.espacio,
      color: f.color,
      status: 'activo',
      startDate: cal.dia(correr(f.inicio)),
      endDate: cal.dia(correr(f.fin)),
      sort,
      createdAt: antiguo,
      updatedAt: log.at(-1).createdAt,
      archivedAt: null
    });
  });

  SUELTAS.forEach((t, i) => datos.tasks.push(tarea(t, `suelta-${i + 1}`, t[4].espacio, null, t[4].espacio === 'trabajo' ? cal.habil : cal.corrido)));

  const diagrama = (d, extra) => ({ id: d.id, title: d.titulo, data: structuredClone(d.data), createdAt: antiguo, updatedAt: antiguo, clientUuid: null, frontId: null, space: 'trabajo', template: false, ...extra });
  for (const d of DIAGRAMAS) datos.diagrams.push(diagrama(d, { frontId: d.frente, space: 'trabajo', updatedAt: cal.hora(cal.habil(d.editado[0]), d.editado[1]) }));
  for (const d of PLANTILLAS) datos.diagrams.push(diagrama(d, { template: true }));

  CHECKLISTS.forEach(([name, steps], i) => datos.checklists.push({ id: `checklist-${i + 1}`, name, steps: [...steps], createdAt: antiguo, updatedAt: antiguo }));

  datos.media = {
    date: cal.dia(0),
    imageUrl: './img/paisaje.svg',
    title: 'Ilustración de montañas al amanecer',
    credit: 'Ilustración hecha para este demo',
    sourceUrl: null,
    quote: FRASES[ahora.getDate() % FRASES.length],
    author: null,
    context: null,
    lang: 'es'
  };
  return datos;
}
