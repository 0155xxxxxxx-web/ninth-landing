// Pure game rules. No DOM, no 3D, no network.
export const HALF_W = 6, BRIDGE_HALF = 1.7, SPEED = 4.4, JUMP = 6.2, GRAVITY = 18;
export const LANDINGS = [
  { z0: 0, z1: 10, spawn: { p1: { x: -1.5, z: 6 }, p2: { x: 1.5, z: 6 } } },
  { z0: -21, z1: -9, spawn: { p1: { x: -1.5, z: -13 }, p2: { x: 1.5, z: -13 } } },
  { z0: -42, z1: -30, spawn: { p1: { x: -1.5, z: -34 }, p2: { x: 1.5, z: -34 } } }
];
export const CHASMS = [ { z0: -9, z1: 0 }, { z0: -30, z1: -21 } ];
// Interactables. role: who can use it. chasm: which crossing it opens.
export const USABLES = {
  lamp1: { x: 3.6, z: 1.8, role: 'p1', chasm: 0, kind: 'lamp' },
  bell1: { x: -4, z: -11, role: 'p2', chasm: 0, kind: 'bell' },
  bell2: { x: 4, z: -19, role: 'p2', chasm: 1, kind: 'bell' },
  lamp2: { x: -3.6, z: -31.8, role: 'p1', chasm: 1, kind: 'lamp' }
};
export const USE_RANGE = 2.2, GOAL_Z = -38;
export const emptyWorld = () => ({ lamp1: false, bell1: false, bell2: false, lamp2: false, done: false });

export function nearUsable(role, p) {
  for (const [id, u] of Object.entries(USABLES))
    if (u.role === role && p.y > -0.5 && Math.hypot(p.x - u.x, p.z - u.z) <= USE_RANGE) return id;
  return null;
}
export function bridgeOpen(world, i) {
  return Object.entries(USABLES).some(([id, u]) => u.chasm === i && world[id]);
}
export function supported(world, x, z) {
  if (Math.abs(x) <= HALF_W && LANDINGS.some(l => z >= l.z0 && z <= l.z1)) return true;
  return CHASMS.some((c, i) => Math.abs(x) <= BRIDGE_HALF && z > c.z0 && z < c.z1 && bridgeOpen(world, i));
}
export function landingIndex(z) { return LANDINGS.findIndex(l => z >= l.z0 && z <= l.z1); }

// Solid objects as circles: pillars, lamp posts and bell frames.
export const SOLIDS = [
  ...LANDINGS.flatMap(l => [l.z0 + 0.7, l.z1 - 0.7].flatMap(z => [-5.3, 5.3].map(x => ({ x, z, r: 0.8 })))),
  ...Object.values(USABLES).map(u => ({ x: u.x + Math.sign(u.x) * 0.95, z: u.z, r: u.kind === 'bell' ? 0.8 : 0.5 }))
];
export function pushOut(x, z) {
  for (let pass = 0; pass < 2; pass++) for (const s of SOLIDS) {
    const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz);
    if (d > 0 && d < s.r) { x = s.x + dx / d * s.r; z = s.z + dz / d * s.r; }
  }
  return [Math.max(-HALF_W + 0.4, Math.min(HALF_W - 0.4, x)), z];
}

export function newPlayer(role) {
  const s = LANDINGS[0].spawn[role];
  return { x: s.x, y: 0, z: s.z, vy: 0, r: Math.PI, cp: 0, moving: false, grounded: true };
}
// input: {mx, mz} world-space direction (length <= 1), jump, holding
export function step(p, input, world, role, dt) {
  const mx = input.holding ? 0 : input.mx, mz = input.holding ? 0 : input.mz;
  p.moving = Math.hypot(mx, mz) > 0.05;
  let x = p.x + mx * SPEED * dt, z = p.z + mz * SPEED * dt;
  x = Math.max(-HALF_W + 0.4, Math.min(HALF_W - 0.4, x));
  z = Math.max(-41.5, Math.min(9.5, z));
  [x, z] = pushOut(x, z);
  // Below floor level you cannot walk into the side of a landing.
  if (p.y < -0.3 && supported(world, x, z)) { x = p.x; z = p.z; }
  p.x = x; p.z = z;
  if (p.moving) p.r = Math.atan2(mx, mz);
  const floor = supported(world, p.x, p.z) && p.y >= -0.3;
  if (floor && p.y <= 0.001 && p.vy <= 0) {
    p.y = 0; p.vy = 0; p.grounded = true;
    if (input.jump && !input.holding) { p.vy = JUMP; p.grounded = false; }
  } else p.grounded = false;
  if (!p.grounded) { p.vy -= GRAVITY * dt; const ny = p.y + p.vy * dt;
    if (p.y >= 0 && ny <= 0 && supported(world, p.x, p.z)) { p.y = 0; p.vy = 0; p.grounded = true; }
    else p.y = ny; }
  const li = landingIndex(p.z);
  if (p.grounded && li >= 0) p.cp = li;
  if (p.y < -7) { const s = LANDINGS[p.cp].spawn[role]; p.x = s.x; p.z = s.z; p.y = 0; p.vy = 0; return 'fell'; }
  return null;
}
// Host only: turns both players' requests into the one shared world state.
export function resolveWorld(prev, players) {
  const w = emptyWorld();
  for (const role of ['p1', 'p2']) {
    const p = players[role];
    if (!p || !p.use) continue;
    const u = USABLES[p.use];
    if (u && u.role === role && nearUsable(role, p) === p.use) w[p.use] = true;
  }
  w.done = prev.done || ['p1', 'p2'].every(r => players[r] && players[r].z <= GOAL_Z && players[r].y > -0.5);
  return w;
}
