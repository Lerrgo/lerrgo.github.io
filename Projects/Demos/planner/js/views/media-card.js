import { el } from '../dom.js';

let cachedImg = null;

function photoElement(media) {
  if (cachedImg?.dataset.src === media.imageUrl) return cachedImg;
  const img = el('img', 'media-photo__img');
  img.dataset.src = media.imageUrl;
  img.src = media.imageUrl;
  img.alt = media.title ?? '';
  img.decoding = 'async';
  img.addEventListener('error', () => {
    img.closest('.media-photo')?.remove();
    if (cachedImg === img) cachedImg = null;
  });
  cachedImg = img;
  return img;
}

export function renderMedia(media) {
  const box = el('section', 'media');
  if (!media) return box;
  if (media.imageUrl) {
    const figure = el('figure', 'media-photo');
    const frame = el('div', 'media-photo__frame');
    frame.append(photoElement(media));
    figure.append(frame);
    if (media.credit) figure.append(el('figcaption', 'media-photo__credit', media.credit));
    box.append(figure);
  }
  if (media.quote) {
    const quote = el('blockquote', 'media-quote');
    if (media.lang) quote.lang = media.lang;
    quote.append(el('p', 'media-quote__text', media.quote));
    if (media.author) quote.append(el('footer', 'media-quote__author', media.author));
    box.append(quote);
  }
  return box;
}
