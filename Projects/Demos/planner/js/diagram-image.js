import { nodeLabel, nodeSize, edgeRoute, edgeArrow, arrowHeads } from './diagram-model.js';

const PAD = 40;
const LINE = 18;
const MAX_PIXELS = 16000000;
const MAX_SIDE = 8192;
export const PALETTES = {
  oscuro: { bg: '#0d1014', fill: '#18202a', line: '#5d6977', start: '#6cc3f0', text: '#e3e8ef', muted: '#9aa5b3', edge: '#8792a1', labelBg: '#0d1014' },
  blanco: { bg: '#ffffff', fill: '#f3f5f8', line: '#5b6573', start: '#1d7fb8', text: '#1a2029', muted: '#55606e', edge: '#4b5563', labelBg: '#ffffff' }
};
export const BACKGROUNDS = Object.keys(PALETTES);
const FONT = "Geist, -apple-system, 'Helvetica Neue', Arial, sans-serif";

const esc = (value) => String(value).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const n2 = (v) => Math.round(v * 10) / 10;

export function imageFileName(title) {
  const clean = String(title ?? '').replace(/[\\/:*?"<>|#%]+/g, ' ').replace(/\s+/g, ' ').trim();
  return `${clean || 'Diagrama'}.png`;
}

function nodeShape(node, size, COLORS) {
  const { x, y } = node;
  const { w, h } = size;
  if (node.kind === 'inicio') return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${w / 2}" fill="${COLORS.text}"/>`;
  if (node.kind === 'fin') {
    return `<circle cx="${n2(x)}" cy="${n2(y)}" r="${w / 2}" fill="${COLORS.bg}" stroke="${COLORS.text}" stroke-width="2"/><circle cx="${n2(x)}" cy="${n2(y)}" r="${w / 2 - 7}" fill="${COLORS.text}"/>`;
  }
  if (node.kind === 'decision') {
    return `<polygon points="${n2(x)},${n2(y - h / 2)} ${n2(x + w / 2)},${n2(y)} ${n2(x)},${n2(y + h / 2)} ${n2(x - w / 2)},${n2(y)}" fill="${COLORS.fill}" stroke="${COLORS.line}" stroke-width="1.5"/>`;
  }
  if (node.kind === 'actor') {
    const top = y - h / 2;
    return `<g fill="none" stroke="${COLORS.text}" stroke-width="1.75" stroke-linecap="round"><circle cx="${n2(x)}" cy="${n2(top + 16)}" r="11"/><path d="M${n2(x)} ${n2(top + 27)} V${n2(top + 60)} M${n2(x - 18)} ${n2(top + 40)} H${n2(x + 18)} M${n2(x)} ${n2(top + 60)} L${n2(x - 15)} ${n2(top + 86)} M${n2(x)} ${n2(top + 60)} L${n2(x + 15)} ${n2(top + 86)}"/></g>`;
  }
  const stroke = node.kind === 'estado' ? COLORS.start : COLORS.line;
  const rx = node.kind === 'estado' ? h / 2 : 8;
  return `<rect x="${n2(x - w / 2)}" y="${n2(y - h / 2)}" width="${w}" height="${h}" rx="${rx}" fill="${COLORS.fill}" stroke="${stroke}" stroke-width="1.5"/>`;
}

function nodeText(node, size, COLORS) {
  if (!size.lines.length) return '';
  const firstY = node.kind === 'actor' ? node.y - size.h / 2 + 90 + 14 : node.y - ((size.lines.length - 1) * LINE) / 2 + 5;
  const spans = size.lines.map((line, i) => `<tspan x="${n2(node.x)}" y="${n2(firstY + i * LINE)}">${esc(line)}</tspan>`).join('');
  return `<text text-anchor="middle" font-family="${esc(FONT)}" font-size="13" fill="${COLORS.text}">${spans}</text>`;
}

function checkMark(node, size, COLORS) {
  const cx = node.x + size.w / 2 - 2;
  const cy = node.y - size.h / 2 + 2;
  return `<g><circle cx="${n2(cx)}" cy="${n2(cy)}" r="9" fill="${COLORS.fill}" stroke="${COLORS.text}" stroke-width="1.25"/><path d="M${n2(cx - 4)} ${n2(cy)} L${n2(cx - 1)} ${n2(cy + 3)} L${n2(cx + 4)} ${n2(cy - 3)}" fill="none" stroke="${COLORS.text}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"/></g>`;
}

export function diagramSvg(data, stepsById, { background = 'oscuro' } = {}) {
  const COLORS = PALETTES[background] ?? PALETTES.oscuro;
  const nodes = data?.nodes ?? [];
  const sizes = new Map(nodes.map((n) => [n.id, nodeSize(n.kind, nodeLabel(n, stepsById).text)]));
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const n of nodes) {
    const s = sizes.get(n.id);
    minX = Math.min(minX, n.x - s.w / 2);
    maxX = Math.max(maxX, n.x + s.w / 2);
    minY = Math.min(minY, n.y - s.h / 2);
    maxY = Math.max(maxY, n.y + s.h / 2);
  }
  const byIdEarly = new Map(nodes.map((n) => [n.id, n]));
  const routes = new Map();
  for (const e of data?.edges ?? []) {
    const from = byIdEarly.get(e.from);
    const to = byIdEarly.get(e.to);
    if (!from || !to) continue;
    const route = edgeRoute(from, sizes.get(from.id), to, sizes.get(to.id), e);
    routes.set(e.id, route);
    for (const p of route.points) {
      minX = Math.min(minX, p.x);
      maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y);
      maxY = Math.max(maxY, p.y);
    }
    const text = String(e.text ?? '').trim();
    if (text) {
      const w = Math.max(28, text.length * 7 + 14);
      minX = Math.min(minX, route.mid.x - w / 2);
      maxX = Math.max(maxX, route.mid.x + w / 2);
      minY = Math.min(minY, route.mid.y - 11);
      maxY = Math.max(maxY, route.mid.y + 11);
    }
  }
  if (!nodes.length) {
    minX = 0;
    minY = 0;
    maxX = 120;
    maxY = 40;
  }
  const width = Math.max(200, Math.ceil(maxX - minX + PAD * 2));
  const height = Math.max(120, Math.ceil(maxY - minY + PAD * 2));
  const ox = (minX + maxX) / 2 - width / 2;
  const oy = (minY + maxY) / 2 - height / 2;
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = (data?.edges ?? []).map((e) => {
    const from = byId.get(e.from);
    const to = byId.get(e.to);
    if (!from || !to) return '';
    const route = routes.get(e.id) ?? edgeRoute(from, sizes.get(from.id), to, sizes.get(to.id), e);
    const arrow = edgeArrow(e);
    let out = `<path class="edge" d="${route.d}" fill="none" stroke="${COLORS.edge}" stroke-width="1.5"/>`;
    out += arrowHeads(route.points, arrow).map((d) => `<path class="h" d="${d}" fill="${COLORS.edge}"/>`).join('');
    const text = String(e.text ?? '').trim();
    if (text) {
      const w = Math.max(28, text.length * 7 + 14);
      out += `<rect x="${n2(route.mid.x - w / 2)}" y="${n2(route.mid.y - 11)}" width="${w}" height="22" rx="6" fill="${COLORS.labelBg}" stroke="${COLORS.line}"/>`;
      out += `<text x="${n2(route.mid.x)}" y="${n2(route.mid.y + 4)}" text-anchor="middle" font-family="${esc(FONT)}" font-size="11.5" fill="${COLORS.muted}">${esc(text)}</text>`;
    }
    return out;
  }).join('');
  const pieces = nodes.map((n) => {
    const size = sizes.get(n.id);
    const label = nodeLabel(n, stepsById);
    const body = nodeShape(n, size, COLORS) + nodeText(n, size, COLORS) + (label.done ? checkMark(n, size, COLORS) : '');
    return label.done ? `<g opacity="0.5">${body}</g>` : body;
  }).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${n2(ox)} ${n2(oy)} ${width} ${height}"><rect x="${n2(ox)}" y="${n2(oy)}" width="${width}" height="${height}" fill="${COLORS.bg}"/>${edges}${pieces}</svg>`;
  return { svg, width, height };
}

export const pngScale = (width, height, scale = 2) =>
  Math.min(scale, Math.sqrt(MAX_PIXELS / Math.max(1, width * height)), MAX_SIDE / Math.max(1, width), MAX_SIDE / Math.max(1, height));

export function svgToPng(svg, width, height, { win = document.defaultView, doc = document, scale = 2 } = {}) {
  const fit = pngScale(width, height, scale);
  return new Promise((resolve, reject) => {
    const img = new win.Image();
    img.onload = () => {
      const canvas = doc.createElement('canvas');
      canvas.width = Math.max(1, Math.floor(width * fit));
      canvas.height = Math.max(1, Math.floor(height * fit));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('png'))), 'image/png');
    };
    img.onerror = () => reject(new Error('svg'));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}

export async function diagramPng(data, stepsById, options = {}) {
  const { svg, width, height } = diagramSvg(data, stepsById, options);
  return svgToPng(svg, width, height, options);
}
