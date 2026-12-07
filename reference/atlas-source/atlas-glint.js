// Update the toolbar reflection only while a mouse is over the glass.
const enabled = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
const surfaces = document.querySelectorAll('header.top .nav, #canvasTools');

for (const surface of surfaces) {
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;

  function draw() {
    frame = 0;
    const bounds = surface.getBoundingClientRect();
    surface.style.setProperty('--atlas-glint-x', Math.round(pointerX - bounds.left) + 'px');
    surface.style.setProperty('--atlas-glint-y', Math.round(pointerY - bounds.top) + 'px');
  }

  function move(event) {
    if (!enabled.matches || event.pointerType !== 'mouse') return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function clear() {
    cancelAnimationFrame(frame);
    frame = 0;
    surface.style.removeProperty('--atlas-glint-x');
    surface.style.removeProperty('--atlas-glint-y');
  }

  surface.addEventListener('pointermove', move, {passive: true});
  surface.addEventListener('pointerleave', clear);
  surface.addEventListener('pointercancel', clear);
  enabled.addEventListener('change', clear);
}
