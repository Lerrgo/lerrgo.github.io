export async function copyText(text, { win = document.defaultView, doc = document } = {}) {
  try {
    await win.navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = doc.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.readOnly = true;
    area.style.fontSize = '16px';
    area.style.position = 'fixed';
    area.style.opacity = '0';
    doc.body.append(area);
    area.select();
    try {
      area.setSelectionRange(0, text.length);
    } catch {
      area.select();
    }
    const ok = doc.execCommand?.('copy');
    area.remove();
    return Boolean(ok);
  }
}
