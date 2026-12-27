function hrefPortafolio(search) {
  const pagina = new URLSearchParams(search).get('lang') === 'en' ? 'projects-en.html' : 'proyectos-es.html';
  return `../../../${pagina}#apps-ipad`;
}

export function ponerCinta(doc) {
  const cinta = doc.createElement('aside');
  cinta.className = 'demo-cinta';
  cinta.setAttribute('aria-label', 'Aviso del demo');
  const texto = doc.createElement('span');
  texto.textContent = 'Demo con datos ficticios';
  const enlace = doc.createElement('a');
  enlace.href = hrefPortafolio(doc.defaultView.location.search);
  enlace.textContent = 'Volver al portafolio';
  cinta.append(texto, enlace);
  doc.body.prepend(cinta);
  return cinta;
}
