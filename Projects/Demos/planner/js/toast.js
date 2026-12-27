export function toast(text, { win = document.defaultView, ms = 3000, action = null, actions = null } = {}) {
  const node = document.createElement('div');
  node.className = 'toast';
  node.setAttribute('role', 'status');
  const message = document.createElement('span');
  message.className = 'toast__text';
  for (const part of Array.isArray(text) ? text : [text]) {
    if (typeof part === 'string') message.append(document.createTextNode(part));
    else {
      const name = document.createElement('span');
      name.className = 'toast__name';
      name.textContent = part.name;
      message.append(name);
    }
  }
  node.append(message);
  for (const item of actions ?? (action ? [action] : [])) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'toast__action';
    b.textContent = item.label;
    b.addEventListener('click', () => {
      node.remove();
      item.onClick();
    });
    node.append(b);
  }
  document.body.append(node);
  if (ms) {
    win.setTimeout(() => node.classList.add('is-leaving'), ms);
    win.setTimeout(() => node.remove(), ms + 250);
  }
  return node;
}
