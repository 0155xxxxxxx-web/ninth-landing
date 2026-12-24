// Touch: left half = movement stick, right half = camera. Keyboard works too.
export function makeControls(stickZone, lookZone, knob, base, buttons) {
  const s = { x: 0, y: 0, yaw: 0, pitch: 0.38, jump: false, holding: false, ping: false };
  let stick = null, look = null;
  const reset = () => { stick = look = null; s.x = s.y = 0; s.holding = false; base.style.opacity = 0; };
  stickZone.addEventListener('pointerdown', e => {
    stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; stickZone.setPointerCapture(e.pointerId);
    Object.assign(base.style, { left: e.clientX + 'px', top: e.clientY + 'px', opacity: 1 }); knob.style.transform = '';
  });
  stickZone.addEventListener('pointermove', e => {
    if (!stick || e.pointerId !== stick.id) return;
    let dx = (e.clientX - stick.x) / 52, dy = (e.clientY - stick.y) / 52; const d = Math.hypot(dx, dy);
    if (d > 1) { dx /= d; dy /= d; }
    s.x = dx; s.y = dy; knob.style.transform = `translate(${dx * 40}px,${dy * 40}px)`;
  });
  const endStick = e => { if (stick && e.pointerId === stick.id) { stick = null; s.x = s.y = 0; base.style.opacity = 0; } };
  lookZone.addEventListener('pointerdown', e => { look = { id: e.pointerId, x: e.clientX, y: e.clientY }; lookZone.setPointerCapture(e.pointerId); });
  lookZone.addEventListener('pointermove', e => {
    if (!look || e.pointerId !== look.id) return;
    s.yaw -= (e.clientX - look.x) * 0.006; s.pitch = Math.max(0.08, Math.min(1.1, s.pitch + (e.clientY - look.y) * 0.004));
    look.x = e.clientX; look.y = e.clientY;
  });
  for (const ev of ['pointerup', 'pointercancel']) { stickZone.addEventListener(ev, endStick); lookZone.addEventListener(ev, () => look = null); }
  const press = (el, down, up) => {
    el.addEventListener('pointerdown', e => { e.preventDefault(); el.setPointerCapture(e.pointerId); down(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, up);
  };
  press(buttons.jump, () => s.jump = true, () => s.jump = false);
  press(buttons.use, () => s.holding = true, () => s.holding = false);
  press(buttons.ping, () => s.ping = true, () => {});
  const keys = new Set();
  const sync = () => { s.x = (keys.has('d') ? 1 : 0) - (keys.has('a') ? 1 : 0); s.y = (keys.has('s') ? 1 : 0) - (keys.has('w') ? 1 : 0); };
  addEventListener('keydown', e => { keys.add(e.key); sync(); if (e.key === ' ') s.jump = true; if (e.key === 'e') s.holding = true; });
  addEventListener('keyup', e => { keys.delete(e.key); sync(); if (e.key === ' ') s.jump = false; if (e.key === 'e') s.holding = false; });
  document.addEventListener('visibilitychange', reset);
  document.addEventListener('gesturestart', e => e.preventDefault());
  return s;
}
