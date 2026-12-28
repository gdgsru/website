// Pointer-tracked "holo card" tilt — the one deliberate motion moment in
// this app. Applied to the .card-tilt wrapper only, never to the .id-card
// itself, so the exported PNG (captured from #frontCard/#backCard directly)
// is always flat regardless of what the pointer is doing on screen.
(function () {
  const MAX_TILT = 10; // degrees

  function bind(wrap) {
    function onMove(e) {
      const rect = wrap.getBoundingClientRect();
      const px = (e.clientX - rect.left) / rect.width;  // 0..1
      const py = (e.clientY - rect.top) / rect.height;  // 0..1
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

  function init() {
    document.querySelectorAll('.card-tilt').forEach(bind);
  }

  // Temporarily flattens every tilt wrapper (used right before an export
  // capture) and returns a function that restores whatever was there.
  window.withFlatTilt = function withFlatTilt(fn) {
    const wraps = Array.from(document.querySelectorAll('.card-tilt'));
    const prev = wraps.map((w) => w.style.transform);
    wraps.forEach((w) => { w.style.transition = 'none'; w.style.transform = 'none'; });
    const restore = () => wraps.forEach((w, i) => { w.style.transform = prev[i]; w.style.transition = ''; });
    return Promise.resolve(fn()).finally(restore);
  };

  document.addEventListener('DOMContentLoaded', init);
})();
