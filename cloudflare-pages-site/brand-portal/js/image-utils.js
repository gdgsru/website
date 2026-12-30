// High-quality image helpers shared by the card editor and organization settings.
// Why this exists: browsers resize with a fast, low-quality filter when a big photo is squeezed into a small
// area in one step (a 4000px photo into a 70px avatar), which looks soft or sparkly. Here every shrink goes
// through repeated 2x halving steps (a proper box filter), and the card avatar is cropped to the exact size
// it is drawn at, so nothing is resized a second time by the preview or the PNG exporter.
(function () {
  'use strict';
  const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
  const dims = (s) => [s.naturalWidth || s.videoWidth || s.width, s.naturalHeight || s.videoHeight || s.height];

  function hqScale(src, w, h) {
    w = Math.max(1, Math.round(w)); h = Math.max(1, Math.round(h));
    let cur = src, [cw, ch] = dims(src);
    while (cw / 2 >= w && ch / 2 >= h) {
      const nw = Math.floor(cw / 2), nh = Math.floor(ch / 2), c = mk(nw, nh), x = c.getContext('2d');
      x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(cur, 0, 0, nw, nh);
      cur = c; cw = nw; ch = nh;
    }
    const out = mk(w, h), g = out.getContext('2d');
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(cur, 0, 0, w, h);
    return out;
  }

  // Light unsharp pass: shrinking a big photo softens fine detail; this restores edge crispness without halos.
  function sharpen(canvas, amount) {
    const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
    if (w < 3 || h < 3) return;
    const src = g.getImageData(0, 0, w, h), s = src.data, out = g.createImageData(w, h), d = out.data, k = 1 + 4 * amount, row = w * 4;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) { d[i] = s[i]; d[i + 1] = s[i + 1]; d[i + 2] = s[i + 2]; d[i + 3] = s[i + 3]; continue; }
        for (let c = 0; c < 3; c++) {
          const v = s[i + c] * k - amount * (s[i + c - 4] + s[i + c + 4] + s[i + c - row] + s[i + c + row]);
          d[i + c] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
        d[i + 3] = s[i + 3];
      }
    }
    g.putImageData(out, 0, 0);
  }

  const imgCache = new Map();
  function loadImage(src) {
    if (!imgCache.has(src)) {
      if (imgCache.size > 4) imgCache.delete(imgCache.keys().next().value);
      imgCache.set(src, new Promise((res, rej) => {
        const i = new Image();
        if (/^https?:\/\//i.test(src)) i.crossOrigin = 'anonymous';
        i.onload = () => res(i);
        i.onerror = () => { imgCache.delete(src); rej(new Error('Image could not be loaded')); };
        i.src = src;
      }));
    }
    return imgCache.get(src);
  }

  // File -> { dataUrl, w, h, origW, origH }. Photos become high-quality JPEG; images that may be transparent stay PNG.
  async function shrinkFile(file, maxSide, opts) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('unreadable')); i.src = url; });
      let [iw, ih] = dims(img);
      if (!iw || !ih) { iw = ih = 1024; }          // SVG without a fixed size
      const k = Math.min(1, maxSide / Math.max(iw, ih));
      const c = hqScale(img, iw * k, ih * k);
      const keepAlpha = (opts && typeof opts.alpha === 'boolean') ? opts.alpha : /png|webp|gif|svg/.test(file.type);
      return { dataUrl: keepAlpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.92), w: c.width, h: c.height, origW: iw, origH: ih };
    } finally { URL.revokeObjectURL(url); }
  }

  // Reproduce exactly what the card's circular avatar box shows for (zoom %, x %, y %), as a size x size image.
  // Matches CSS: background-size: zoom% (of the box width), background-position: x% y%.
  // An SVG that only has a viewBox has no intrinsic size, so canvases draw it at a random default size.
  // Give it an explicit one before rasterising.
  function sizedSvg(src) {
    if (!/^data:image\/svg\+xml/i.test(src)) return src;
    try {
      const raw = decodeURIComponent(src.slice(src.indexOf(',') + 1));
      if (/<svg[^>]*\swidth=/i.test(raw)) return src;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(raw.replace(/<svg\s/i, '<svg width="512" height="512" '));
    } catch (e) { return src; }
  }
  const bakeCache = new Map();
  async function bakeAvatar(src, zoom, px, py, size) {
    src = sizedSvg(src);
    size = Math.max(8, Math.round(size));
    const key = `${src.length}:${src.slice(60, 120)}:${src.slice(-60)}|${zoom}|${px}|${py}|${size}`;
    if (bakeCache.has(key)) return bakeCache.get(key);
    const img = await loadImage(src);
    const [iw, ih] = dims(img);
    const drawW = Math.max(1, Math.round(size * (zoom || 100) / 100)), drawH = Math.max(1, Math.round(drawW * ih / iw));
    const scaled = hqScale(img, drawW, drawH);
    const out = mk(size, size), g = out.getContext('2d');
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, size, size);
    g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
    g.drawImage(scaled, Math.round((size - drawW) * px / 100), Math.round((size - drawH) * py / 100));
    if (drawW < iw * 0.85) sharpen(out, 0.4);   // only when a big photo was shrunk a lot
    const url = out.toDataURL('image/png');
    if (bakeCache.size > 12) bakeCache.delete(bakeCache.keys().next().value);
    bakeCache.set(key, url);
    return url;
  }

  window.ImageUtils = { sharpen, hqScale, loadImage, shrinkFile, bakeAvatar };
})();
