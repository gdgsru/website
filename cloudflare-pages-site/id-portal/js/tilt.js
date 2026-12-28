// Pointer-tracked "holo card" tilt — applied to .card-tilt wrapper only, never to .id-card
// itself, so exported PNG/PDF captures are always flat.
(function () {
  const MAX_TILT = 10;

  function bind(wrap) {
    if (wrap.dataset.tiltBound) return;
    wrap.dataset.tiltBound = '1';
    function onMove(e) {
      if (document.body.classList.contains('layout-mode')) return;
      const rect = wrap.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const px = (e.clientX - rect.left) / rect.width;
      const py = (e.clientY - rect.top) / rect.height;
      const rotY = (px - 0.5) * MAX_TILT * 2;
      const rotX = (0.5 - py) * MAX_TILT * 2;
      wrap.style.transform = `perspective(900px) rotateX(${rotX}deg) rotateY(${rotY}deg) scale(1.03)`;
      wrap.style.setProperty('--mx', `${px * 100}%`);
      wrap.style.setProperty('--my', `${py * 100}%`);
    }
    function onLeave() {
      wrap.style.transform = 'perspective(900px) rotateX(0deg) rotateY(0deg) scale(1)';
    }
    wrap.addEventListener('mousemove', onMove);
    wrap.addEventListener('mouseleave', onLeave);
  }

  window.bindCardTilts = function bindCardTilts(root) {
    (root || document).querySelectorAll('.card-tilt').forEach(bind);
  };

  window.withFlatTilt = function withFlatTilt(fn) {
    const wraps = Array.from(document.querySelectorAll('.card-tilt'));
    const prev = wraps.map((w) => w.style.transform);
    wraps.forEach((w) => { w.style.transition = 'none'; w.style.transform = 'none'; });
    const restore = () => wraps.forEach((w, i) => { w.style.transform = prev[i]; w.style.transition = ''; });
    return Promise.resolve(fn()).finally(restore);
  };

  document.addEventListener('DOMContentLoaded', () => window.bindCardTilts(document));
})();
