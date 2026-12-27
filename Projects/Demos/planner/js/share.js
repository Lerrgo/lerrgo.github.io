export function shareFile(file, { win = document.defaultView, doc = document, title = '' } = {}) {
  const nav = win.navigator;
  if (typeof nav.share === 'function' && typeof nav.canShare === 'function' && nav.canShare({ files: [file] })) {
    return nav.share({ files: [file], title }).then(() => 'shared', (err) => (err?.name === 'AbortError' ? 'shared' : 'failed'));
  }
  const url = win.URL.createObjectURL(file);
  const a = doc.createElement('a');
  a.href = url;
  a.setAttribute('download', file.name);
  doc.body.append(a);
  a.click();
  a.remove();
  win.setTimeout(() => win.URL.revokeObjectURL(url), 1000);
  return Promise.resolve('downloaded');
}
