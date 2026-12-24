(() => {
  'use strict';
  function hinge(t, x) {
    const right = x > 50;
    return {
      origin: right ? '100% 50%' : '0% 50%',
      top: 'perspective(1650px) rotateY(' + ((right ? 1 : -1) * 112 * t) + 'deg)',
      shadow: String(0.24 * Math.sin(Math.PI * t))
    };
  }
  function position(scene, pose, progress, x, y) {
    const t = Math.max(0, Math.min(1, progress));
    const eased = t * t * (3 - 2 * t);
    for (const [key, value] of Object.entries(pose(eased, x, y))) {
      scene.style.setProperty('--shift-' + key, value);
    }
  }
  function animateNative(root, render) {
    const pin = root.querySelector('.ts-scene');
    let frame = 0;
    const sync = () => {
      frame = 0;
      const rect = root.getBoundingClientRect();
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const length = rect.height - pin.offsetHeight;
      render(length > 1 ? (top - rect.top) / length : 1);
    };
    const request = () => { if (!frame) frame = requestAnimationFrame(sync); };
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(request) : null;
    resize?.observe(root);
    if (document.body) resize?.observe(document.body);
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    window.addEventListener('pageshow', request);
    sync();
    return () => {
      resize?.disconnect();
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', request);
      window.removeEventListener('resize', request);
      window.removeEventListener('pageshow', request);
    };
  }
  function mount(root, pose, x, y) {
    const scene = root.querySelector('.ts-scene');
    if (!scene || root.hasAttribute('data-mounted')) return () => {};
    root.setAttribute('data-mounted', '');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const narrow = matchMedia('(max-height: 390px)');
    const render = t => position(scene, pose, t, x, y);
    let stop = () => {};
    function reset() {
      stop();
      stop = () => {};
      root.removeAttribute('data-running');
      for (const key of ['origin', 'base', 'top', 'mask', 'shade', 'shadow', 'offset']) {
        scene.style.removeProperty('--shift-' + key);
      }
    }
    function start() {
      reset();
      if (reduced.matches || narrow.matches) return;
      root.setAttribute('data-running', '');
      stop = animateNative(root, render);
    }
    start();
    reduced.addEventListener('change', start);
    narrow.addEventListener('change', start);
    return () => {
      reduced.removeEventListener('change', start);
      narrow.removeEventListener('change', start);
      reset();
      root.removeAttribute('data-mounted');
    };
  }
  for (const root of document.querySelectorAll('[data-taste-shift="hinge"]')) {
    if (root.hasAttribute('data-mounted')) continue;
    const dispose = mount(root, hinge, 63, 22);
    root.addEventListener('taste:detach', dispose, { once: true });
  }
})();
