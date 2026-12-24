// The stepwell: all geometry and textures are generated in code.
import * as THREE from 'three';
import { LANDINGS, CHASMS, USABLES, BRIDGE_HALF, bridgeOpen } from './logic.js';

function stoneTexture(base, mortar, rows, cols, seed = 7) {
  let s = seed; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'); g.fillStyle = mortar; g.fillRect(0, 0, 512, 512);
  const h = 512 / rows, w = 512 / cols;
  for (let r = 0; r < rows; r++) for (let i = -1; i < cols; i++) {
    const x = i * w + (r % 2 ? w / 2 : 0), l = (rnd() - 0.5) * 16;
    g.fillStyle = `hsl(${base[0] + rnd() * 6},${base[1]}%,${base[2] + l}%)`;
    g.fillRect(x + 2, r * h + 2, w - 4, h - 4);
    g.fillStyle = 'rgba(255,235,200,.18)'; g.fillRect(x + 2, r * h + 2, w - 4, 3);
    g.fillStyle = 'rgba(40,20,10,.25)'; g.fillRect(x + 2, r * h + h - 6, w - 4, 4);
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,230,190,.12)' : 'rgba(50,25,10,.16)';
    g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 3, 1 + rnd() * 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function glowSprite(color) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, color); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

export function buildWorld(scene) {
  scene.fog = new THREE.FogExp2(0x8a5a55, 0.017);
  const sun = new THREE.DirectionalLight(0xffc27a, 3.1);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0008; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
  scene.add(sun, sun.target, new THREE.HemisphereLight(0x9fb4ff, 0x5a3420, 1.1));

  const sky = new THREE.Mesh(new THREE.SphereGeometry(150, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    vertexShader: 'varying vec3 d; void main(){ d=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 d; void main(){
      vec3 c=mix(vec3(.75,.30,.17),vec3(.33,.16,.30),smoothstep(-.05,.25,d.y));
      c=mix(c,vec3(.03,.05,.16),smoothstep(.2,.8,d.y));
      float s=max(dot(d,normalize(vec3(-.35,.18,-1.))),0.);
      c+=vec3(1.,.6,.25)*(pow(s,500.)*2.5+pow(s,12.)*.35);
      float n=fract(sin(dot(floor(d*220.),vec3(12.9,78.2,37.7)))*43758.5);
      c+=step(.997,n)*smoothstep(.3,.7,d.y);
      gl_FragColor=vec4(pow(c,vec3(1.8)),1.);
      #include <colorspace_fragment>
    }` }));
  scene.add(sky);

  const floorTex = stoneTexture([28, 38, 50], '#5b3a28', 6, 4), wallTex = stoneTexture([22, 42, 42], '#3c2418', 10, 5, 31);
  const mat = (tex, rx, ry, extra = {}) => {
    const t = tex.clone(); t.repeat.set(rx, ry); t.needsUpdate = true;
    return new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.4, roughness: 0.86, ...extra });
  };
  const stone = mat(wallTex, 1, 1), trim = new THREE.MeshStandardMaterial({ color: 0xd9a76c, roughness: 0.7 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc8913a, roughness: 0.3, metalness: 0.85 });
  const add = (geo, m, x, y, z, cast = true) => {
    const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; scene.add(o); return o;
  };
  const box = (w, h, d, m, x, y, z, cast) => add(new THREE.BoxGeometry(w, h, d), m, x, y, z, cast);

  // Landings, with carved lips and supporting piers
  for (const l of LANDINGS) {
    const len = l.z1 - l.z0, mid = (l.z0 + l.z1) / 2;
    box(12, 1, len, mat(floorTex, 3, len / 4), 0, -0.5, mid, false);
    for (const z of [l.z0, l.z1]) box(12.2, 0.14, 0.35, trim, 0, -0.06, z);
    for (const x of [-4.5, 0, 4.5]) box(1.6, 10, Math.min(len - 1, 7), mat(wallTex, 1, 3), x, -6, mid);
  }

  // Terraced well walls with the zig-zag stairs typical of stepwells
  const tri = []; const step = new THREE.BoxGeometry(1, 0.3, 0.55);
  for (const side of [-1, 1]) for (let level = 0; level < 5; level++) {
    const x = side * (7.2 + level * 1.5), y = -5 + level * 2.1;
    box(1.6, 2.1, 66, mat(wallTex, 16, 0.6), x + side * 0.6, y - 0.1, -16, false);
    box(1.8, 0.18, 66, trim, x + side * 0.5, y + 1.02, -16, false);
    for (let z = -46; z < 14; z += 5.5) for (let k = 0; k < 4; k++) for (const dir of [-1, 1])
      tri.push([x - side * 0.4, y + 0.85 - k * 0.3, z + dir * (0.3 + k * 0.5)]);
  }
  const stairs = new THREE.InstancedMesh(step, stone, tri.length), m4 = new THREE.Matrix4();
  tri.forEach((p, i) => stairs.setMatrixAt(i, m4.makeTranslation(...p)));
  stairs.receiveShadow = true; scene.add(stairs);

  // Turned pillars
  const profile = [[0.55, 0], [0.55, 0.2], [0.36, 0.34], [0.42, 0.5], [0.27, 0.66], [0.25, 2.5], [0.38, 2.62], [0.25, 2.76], [0.3, 3.0], [0.62, 3.25], [0.62, 3.45], [0.02, 3.45]]
    .map(([x, y]) => new THREE.Vector2(x, y));
  const pillarGeo = new THREE.LatheGeometry(profile, 12);
  const spots = [];
  for (const l of LANDINGS) for (const z of [l.z0 + 0.7, l.z1 - 0.7]) for (const x of [-5.3, 5.3]) spots.push([x, z]);
  const pillars = new THREE.InstancedMesh(pillarGeo, trim, spots.length);
  spots.forEach(([x, z], i) => pillars.setMatrixAt(i, m4.makeTranslation(x, 0, z)));
  pillars.castShadow = pillars.receiveShadow = true; scene.add(pillars);

  // Scalloped arches across the well
  const arch = (z, y = 3.45) => {
    for (const x of [-5.3, 5.3]) box(1, 0.35, 1, trim, x, y + 0.15, z);
    const a = add(new THREE.TorusGeometry(5.3, 0.28, 8, 48, Math.PI), stone, 0, y, z); a.scale.y = 0.55;
    for (let i = 1; i < 12; i++) {
      const t = Math.PI * i / 12;
      add(new THREE.TorusGeometry(0.45, 0.07, 6, 12, Math.PI), trim, Math.cos(t) * 4.95, y + Math.sin(t) * 2.7, z, false).rotation.z = t + Math.PI / 2;
    }
  };
  [0.7, -9.7, -20.3, -30.7].forEach(z => arch(z));

  // The sealed door of the ninth landing
  box(12, 7, 1.2, mat(wallTex, 3, 2), 0, 3.5, -43);
  box(3.6, 4.8, 0.3, new THREE.MeshStandardMaterial({ color: 0x3a2016, roughness: 0.5, metalness: 0.3 }), 0, 2.4, -42.3);
  const sigilMat = new THREE.MeshStandardMaterial({ color: 0x223a40, emissive: 0x2ad6c4, emissiveIntensity: 0.15 });
  for (const r of [0.35, 0.7, 1.1]) add(new THREE.TorusGeometry(r, 0.05, 8, 48), sigilMat, 0, 2.8, -42.1, false);

  // Lamp daises and bells
  const usables = {};
  for (const [id, u] of Object.entries(USABLES)) {
    add(new THREE.CylinderGeometry(1, 1.15, 0.12, 24), trim, u.x, 0.06, u.z, false);
    const glowMat = new THREE.MeshStandardMaterial({ color: 0x3a2a18, emissive: u.kind === 'lamp' ? 0xffb030 : 0x27d0e0, emissiveIntensity: 0.6 });
    add(new THREE.TorusGeometry(0.85, 0.05, 8, 40), glowMat, u.x, 0.14, u.z, false).rotation.x = Math.PI / 2;
    const bx = u.x + Math.sign(u.x) * 0.95;
    if (u.kind === 'lamp') {
      add(new THREE.CylinderGeometry(0.12, 0.2, 1.3, 10), brass, bx, 0.65, u.z);
      add(new THREE.OctahedronGeometry(0.28), glowMat, bx, 1.55, u.z);
    } else {
      for (const dz of [-0.55, 0.55]) box(0.14, 2, 0.14, brass, bx, 1, u.z + dz);
      box(0.18, 0.14, 1.3, brass, bx, 2, u.z);
      add(new THREE.LatheGeometry([[0.02, 0.6], [0.2, 0.55], [0.27, 0.15], [0.42, 0], [0.36, 0]].map(([x, y]) => new THREE.Vector2(x, y)), 20), brass, bx, 1.32, u.z);
    }
    usables[id] = glowMat;
  }

  // Bridges: light planks and stone rafts for each chasm
  const bridges = CHASMS.map((c, i) => {
    const n = 9, len = (c.z1 - c.z0) / n, lights = new THREE.Group(), rafts = new THREE.Group();
    const lm = new THREE.MeshBasicMaterial({ color: 0xffc454, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    for (let k = 0; k < n; k++) {
      const z = c.z0 + (k + 0.5) * len;
      const p = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF * 2, 0.08, len - 0.08), lm); p.position.set(0, -0.05, z); lights.add(p);
      const r = new THREE.Mesh(new THREE.BoxGeometry(BRIDGE_HALF * 2, 0.4, len - 0.1), mat(floorTex, 1, 0.4)); r.position.set(0, -0.2, z);
      r.castShadow = r.receiveShadow = true; rafts.add(r);
    }
    // faint carved pattern shows where light can become solid
    const hint = new THREE.GridHelper(1, 1, 0xffb050, 0xffb050); hint.scale.set(BRIDGE_HALF * 2, 1, c.z1 - c.z0);
    hint.position.set(0, -0.02, (c.z0 + c.z1) / 2); hint.material.transparent = true; hint.material.opacity = 0.35;
    scene.add(lights, rafts, hint);
    return { c, i, lights, rafts, lm, light: 0, water: 0 };
  });

  // Water
  const water = new THREE.Mesh(new THREE.PlaneGeometry(14, 66, 56, 200), new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 } },
    vertexShader: `uniform float t; varying vec3 w; varying vec3 n;
      void main(){ vec4 p=modelMatrix*vec4(position,1.);
        float a=p.x*1.3+t*1.1, b=p.z*.9-t*.8, c=(p.x+p.z)*2.4+t*2.;
        p.y+=sin(a)*.07+sin(b)*.09+sin(c)*.025;
        n=normalize(vec3(-cos(a)*.09-cos(c)*.06,1.,-cos(b)*.08-cos(c)*.06));
        w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }`,
    fragmentShader: `uniform float t; varying vec3 w; varying vec3 n;
      void main(){
        vec3 nn=normalize(n+vec3(sin(w.z*5.+t*2.)*.05,0.,cos(w.x*6.-t*2.3)*.05));
        vec3 v=normalize(cameraPosition-w), r=reflect(-v,nn);
        float f=pow(1.-max(dot(v,nn),0.),3.);
        vec3 refl=mix(vec3(.80,.36,.20),vec3(.08,.08,.22),smoothstep(0.,.7,r.y));
        vec3 c=mix(vec3(.008,.09,.11),refl,clamp(f+.15,0.,1.));
        c+=vec3(1.,.65,.3)*pow(max(dot(r,normalize(vec3(-.35,.35,-1.))),0.),90.)*1.6;
        float d=length(cameraPosition-w); c=mix(c,vec3(.25,.10,.09),1.-exp(-d*d*.0003));
        gl_FragColor=vec4(pow(c,vec3(1.4)),1.);
        #include <colorspace_fragment>
      }` }));
  water.rotation.x = -Math.PI / 2; water.position.set(0, -4.4, -16); scene.add(water);

  // Drifting fireflies and petals
  const motes = (count, color, size, spread) => {
    const base = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) base.set([(Math.random() - 0.5) * spread, Math.random() * 7 - 2, 10 - Math.random() * 54], i * 3);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(base.slice(), 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ map: glowSprite(color), size, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    pts.frustumCulled = false; scene.add(pts); return { pts, base };
  };
  const clouds = [motes(220, '#ffd27a', 0.16, 13), motes(160, '#ff7a9a', 0.11, 16)];
  const lanterns = [];
  for (const [x, z] of [[-5.3, 0.7], [5.3, -9.7], [-5.3, -20.3], [5.3, -30.7]]) {
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('#ffb45a'), blending: THREE.AdditiveBlending, depthWrite: false }));
    halo.position.set(x * 0.9, 2.6, z); halo.scale.setScalar(1.6); scene.add(halo); lanterns.push(halo);
    const light = new THREE.PointLight(0xff9a40, 9, 9, 1.8); light.position.copy(halo.position); scene.add(light);
  }
  const goalLight = new THREE.PointLight(0x40e0d0, 0, 14, 1.6); goalLight.position.set(0, 3, -40.5); scene.add(goalLight);

  return {
    sun,
    update(dt, t, state, focus, quality) {
      water.material.uniforms.t.value = t;
      sun.position.set(focus.x - 9, 13, focus.z - 6); sun.target.position.set(focus.x, 0, focus.z);
      for (const [id, m] of Object.entries(usables)) m.emissiveIntensity = state[id] ? 3 : 0.5 + Math.sin(t * 2.5) * 0.2;
      for (const b of bridges) {
        const lamp = Object.entries(USABLES).some(([id, u]) => u.chasm === b.i && u.kind === 'lamp' && state[id]);
        const tide = Object.entries(USABLES).some(([id, u]) => u.chasm === b.i && u.kind === 'bell' && state[id]);
        b.light += ((lamp ? 1 : 0) - b.light) * Math.min(1, dt * 9);
        b.water += ((tide ? 1 : 0) - b.water) * Math.min(1, dt * 7);
        b.lm.opacity = b.light * (0.72 + Math.sin(t * 7) * 0.08); b.lights.visible = b.light > 0.02;
        b.rafts.children.forEach((r, k) => r.position.y = -4.6 + 4.4 * b.water + Math.sin(t * 2 + k) * 0.06 * (1 - b.water));
      }
      for (const { pts, base } of clouds) {
        const p = pts.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) p.setXYZ(i, base[i * 3] + Math.sin(t * 0.4 + i) * 0.5,
          base[i * 3 + 1] + Math.sin(t * 0.7 + i * 1.7) * 0.4, base[i * 3 + 2] + Math.cos(t * 0.3 + i) * 0.5);
        p.needsUpdate = true; pts.geometry.setDrawRange(0, Math.ceil(p.count * quality));
      }
      lanterns.forEach((l, i) => l.scale.setScalar(1.5 + Math.sin(t * 9 + i * 3) * 0.08));
      const open = state.done ? 1 : (bridgeOpen(state, 1) && focus.z < -30 ? 0.3 : 0);
      sigilMat.emissiveIntensity = 0.15 + open * 3; goalLight.intensity = open * 40;
    }
  };
}
