const H2 = /^##\s+(.*)$/;
const H1 = /^#\s+(.*)$/;
const CHECK = /^\s*[-*]\s+\[( |x|X)\](?:\s+(.*))?$/;
const BULLET = /^\s*[-*]\s+(.*)$/;
const NUMBER = /^\s*(\d+)[.)]\s+(.*)$/;
const LINK = /\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/(?:[^\s<>()]|\([^\s<>()]*\))+)/g;
const TRAIL = /[.,;:!?]+$/;

function inline(text) {
  const frag = document.createDocumentFragment();
  let last = 0;
  for (const m of String(text).matchAll(LINK)) {
    let url = m[2] ?? m[3];
    let label = m[1] ?? m[3];
    let end = m.index + m[0].length;
    if (m[3]) {
      const trail = url.match(TRAIL)?.[0] ?? '';
      if (trail) {
        url = url.slice(0, -trail.length);
        label = url;
        end -= trail.length;
      }
    }
    if (m.index > last) frag.append(document.createTextNode(text.slice(last, m.index)));
    const a = document.createElement('a');
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    a.textContent = label;
    frag.append(a);
    last = end;
  }
  if (last < text.length) frag.append(document.createTextNode(text.slice(last)));
  return frag;
}

const node = (tag, className) => {
  const n = document.createElement(tag);
  n.className = className;
  return n;
};

export function renderNote(text, { onToggle = null } = {}) {
  const frag = document.createDocumentFragment();
  const lines = String(text ?? '').split(/\r?\n/);
  let para = null;
  let list = null;
  const closeAll = () => {
    para = null;
    list = null;
  };
  const listOf = (tag, className) => {
    if (!list || list.tagName !== tag.toUpperCase() || list.className !== className) {
      para = null;
      list = node(tag, className);
      frag.append(list);
    }
    return list;
  };
  lines.forEach((line, index) => {
    let m;
    if (!line.trim()) {
      closeAll();
      return;
    }
    if ((m = line.match(H2)) || (m = line.match(H1))) {
      closeAll();
      const h = node(line.startsWith('##') ? 'h4' : 'h3', line.startsWith('##') ? 'note-h2' : 'note-h1');
      h.append(inline(m[1]));
      frag.append(h);
      return;
    }
    if ((m = line.match(CHECK))) {
      const box = listOf('ul', 'note-checks');
      const item = node('li', 'note-check');
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = m[1].toLowerCase() === 'x';
      input.dataset.line = String(index);
      if (onToggle) input.addEventListener('click', () => onToggle(index));
      else input.disabled = true;
      if (input.checked) item.classList.add('is-done');
      const span = document.createElement('span');
      span.append(inline(m[2] ?? ''));
      label.append(input, span);
      item.append(label);
      box.append(item);
      return;
    }
    if ((m = line.match(BULLET))) {
      const li = document.createElement('li');
      li.append(inline(m[1]));
      listOf('ul', 'note-ul').append(li);
      return;
    }
    if ((m = line.match(NUMBER))) {
      const li = document.createElement('li');
      li.value = Number(m[1]);
      li.append(inline(m[2]));
      listOf('ol', 'note-ol').append(li);
      return;
    }
    list = null;
    if (!para) {
      para = node('p', 'note-p');
      frag.append(para);
    } else {
      para.append(document.createElement('br'));
    }
    para.append(inline(line));
  });
  return frag;
}

export function toggleCheck(text, line) {
  const parts = String(text ?? '').split(/(\r?\n)/);
  const at = line * 2;
  if (at >= parts.length) return text;
  const current = parts[at];
  const m = current.match(/^(\s*[-*]\s+\[)( |x|X)(\].*)$/);
  if (!m) return text;
  parts[at] = `${m[1]}${m[2] === ' ' ? 'x' : ' '}${m[3]}`;
  return parts.join('');
}

export function plainText(text) {
  return String(text ?? '')
    .split(/\r?\n/)
    .map((line) => line
      .replace(/^##?\s+/, '')
      .replace(/^\s*[-*]\s+\[( |x|X)\]\s+/, '')
      .replace(/^\s*[-*]\s+/, '')
      .replace(/^\s*\d+[.)]\s+/, '')
      .replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)/g, '$1')
      .trim())
    .filter(Boolean)
    .join(' ');
}
