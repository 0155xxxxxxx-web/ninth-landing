import * as THREE from 'three';
const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.75, ...o });

export function makeCharacter(role) {
  const ira = role === 'p1';
  const cloth = M(ira ? 0x14807e : 0xb24a27), accent = M(ira ? 0xf0b84a : 0x35485e), skin = M(ira ? 0xb9774f : 0x9a5f3c),
    hair = M(0x1c1110), dark = M(0x2b1d18), brass = M(0xd09a3e, { metalness: 0.85, roughness: 0.3 });
  const root = new THREE.Group(), body = new THREE.Group(); root.add(body);
  const add = (parent, geo, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
  const tunic = [[0.34, 0], [0.3, 0.14], [0.22, 0.38], [0.25, 0.6], [0.2, 0.74], [0.08, 0.8]].map(([x, y]) => new THREE.Vector2(x, y));
  add(body, new THREE.LatheGeometry(tunic, 20), cloth, 0, 0.62);
  add(body, new THREE.TorusGeometry(0.235, 0.04, 8, 24), accent, 0, 0.99).rotation.x = Math.PI / 2;
  add(body, new THREE.TorusGeometry(0.32, 0.022, 8, 28), accent, 0, 0.65).rotation.x = Math.PI / 2;
  const head = new THREE.Group(); head.position.y = 1.6; body.add(head);
  add(head, new THREE.SphereGeometry(0.2, 24, 18), skin);
  add(head, new THREE.SphereGeometry(0.215, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, 0, 0.015, -0.015).rotation.x = -0.35;
  for (const x of [-0.072, 0.072]) add(head, new THREE.SphereGeometry(0.022, 8, 8), dark, x, 0.01, 0.185);
  if (ira) {
    for (let i = 0; i < 6; i++) add(head, new THREE.SphereGeometry(0.085 - i * 0.009, 12, 10), hair, 0, -0.08 - i * 0.1, -0.19 - i * 0.012);
    add(body, new THREE.TorusGeometry(0.22, 0.035, 8, 20), accent, 0, 1.3).rotation.x = 1.3;
  } else {
    add(head, new THREE.TorusGeometry(0.19, 0.045, 8, 24), M(0xe9d5a8), 0, 0.09).rotation.x = Math.PI / 2 - 0.15;
    add(body, new THREE.BoxGeometry(0.34, 0.36, 0.18), M(0x6b4a2b), 0, 1.12, -0.29);
  }
  const limb = (x, y, len, r, m, end) => {
    const g = new THREE.Group(); g.position.set(x, y, 0); body.add(g);
    add(g, new THREE.CapsuleGeometry(r, len, 4, 10), m, 0, -len / 2);
    add(g, new THREE.SphereGeometry(r * 1.15, 10, 8), end, 0, -len - r * 0.6, r * 0.4);
    return g;
  };
  const legL = limb(-0.12, 0.7, 0.52, 0.08, accent, dark), legR = limb(0.12, 0.7, 0.52, 0.08, accent, dark);
  const armL = limb(-0.29, 1.3, 0.44, 0.062, cloth, skin), armR = limb(0.29, 1.3, 0.44, 0.062, cloth, skin);
  const item = new THREE.Group(); item.position.set(0, -0.62, 0.06); armR.add(item);
  let glow;
  if (ira) {
    glow = M(0xffd27a, { emissive: 0xffa520, emissiveIntensity: 1.2 });
    add(item, new THREE.OctahedronGeometry(0.11), glow);
    add(item, new THREE.TorusGeometry(0.13, 0.015, 6, 20), brass);
  } else {
    glow = M(0xd09a3e, { metalness: 0.8, roughness: 0.3, emissive: 0x14a0b0, emissiveIntensity: 0.2 });
    add(item, new THREE.ConeGeometry(0.13, 0.22, 16, 1, true), glow, 0, -0.06);
    add(item, new THREE.SphereGeometry(0.035, 8, 8), brass, 0, -0.17);
  }
  let walk = 0, t = 0;
  return {
    root,
    animate(dt, p) {
      t += dt; walk += dt * (p.moving ? 10 : 0);
      const k = Math.min(1, dt * 12), ease = (o, v) => o.rotation.x += (v - o.rotation.x) * k;
      const s = p.moving ? Math.sin(walk) * 0.65 : 0, air = !p.grounded;
      ease(legL, air ? -0.7 : s); ease(legR, air ? 0.4 : -s);
      ease(armL, air ? -2.2 : -s * 0.8);
      ease(armR, p.use ? -1.7 + (ira ? 0 : Math.sin(t * 9) * 0.35) : (air ? -2.2 : s * 0.8));
      body.position.y = p.moving && !air ? Math.abs(Math.cos(walk)) * 0.05 : Math.sin(t * 2) * 0.012;
      glow.emissiveIntensity = p.use ? 4 : (ira ? 1.2 : 0.2);
    }
  };
}
