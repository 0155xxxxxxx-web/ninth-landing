import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as L from './logic.js';
import { Room, cleanCode } from './net.js';
import { buildWorld } from './world.js';
import { makeCharacter } from './characters.js';
import { makeControls } from './controls.js';
import { startAudio, sfx } from './audio.js';
import { firebaseConfig } from './config.js';

const $ = id => document.getElementById(id);
const renderer = new THREE.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(58, 1, 0.1, 400);
const world3d = buildWorld(scene);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.5, 0.82); composer.addPass(bloom); composer.addPass(new OutputPass());

// ---- adaptive quality ----
const TIERS = [ { px: 1, bloom: false, shadow: false, motes: 0.35 }, { px: 1.25, bloom: false, shadow: true, motes: 0.6 },
  { px: 1.5, bloom: true, shadow: true, motes: 0.8 }, { px: 2, bloom: true, shadow: true, motes: 1 } ];
let tier = 2, saver = false;
function applyQuality() {
  const q = TIERS[tier];
  renderer.setPixelRatio(Math.min(devicePixelRatio, q.px)); composer.setPixelRatio(Math.min(devicePixelRatio, q.px));
  renderer.setSize(innerWidth, innerHeight); composer.setSize(innerWidth, innerHeight);
  bloom.enabled = q.bloom; world3d.sun.castShadow = q.shadow;
  camera.aspect = innerWidth / innerHeight; camera.fov = innerWidth < innerHeight ? 74 : 58; camera.updateProjectionMatrix();
}
addEventListener('resize', applyQuality); applyQuality();

const controls = makeControls($('stickZone'), $('lookZone'), $('knob'), $('stickBase'), { jump: $('jump'), use: $('use'), ping: $('ping') });
const chars = { p1: makeCharacter('p1'), p2: makeCharacter('p2') };
const players = { p1: L.newPlayer('p1'), p2: L.newPlayer('p2') };
for (const r of ['p1', 'p2']) scene.add(chars[r].root);
const pingMark = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.07, 8, 32), new THREE.MeshBasicMaterial({ color: 0xffffff }));
pingMark.rotation.x = Math.PI / 2; pingMark.visible = false; scene.add(pingMark);

let room = null, role = 'p1', playing = false, preview = false, state = L.emptyWorld();
let remote = null, partnerOnline = false, connected = false, myPing = null, seenPing = 0, pingUntil = 0;
let toastTimer;
const toast = (msg, ms = 2600) => { $('toast').textContent = msg; $('toast').classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms); };
const menuError = e => { $('status').textContent = e.message || String(e); console.error(e); };

// ---- online ----
const configured = !Object.values(firebaseConfig).some(v => !v || v.includes('PASTE'));
let backend;
async function connect() {
  if (!configured) throw new Error('Online play is not set up yet. Fill in config.js (README, step 3).');
  if (!firebaseConfig.databaseURL) throw new Error('config.js is missing databaseURL (README, step 3).');
  if (!backend) {
    const v = 'https://www.gstatic.com/firebasejs/10.12.2/';
    const [app, auth, db] = await Promise.all([import(v + 'firebase-app.js'), import(v + 'firebase-auth.js'), import(v + 'firebase-database.js')]);
    const a = app.initializeApp(firebaseConfig), au = auth.getAuth(a);
    const cred = await auth.signInAnonymously(au);
    backend = { api: db, db: db.getDatabase(a), uid: cred.user.uid };
  }
  return new Room(backend.api, backend.db, backend.uid);
}
async function enter(mode) {
  startAudio(); $('status').textContent = 'Connecting…';
  $('create').disabled = $('join').disabled = true;
  try {
    const r = await connect();
    if (mode === 'create') await r.create(); else await r.join($('code').value);
    room = r; role = r.slot;
    const saved = await r.savedPosition();
    if (saved) Object.assign(players[role], saved, { vy: 0, use: '', ping: null });
    else players[role] = L.newPlayer(role);
    r.listen({
      connected: up => { connected = up; },
      partnerOnline: (on, exists) => { if (on !== partnerOnline) toast(on ? `${r.other === 'p1' ? 'Ira' : 'Kabir'} is here` : (exists ? 'Your partner disconnected' : '')); partnerOnline = on; },
      partnerPos: v => { remote = v; if (v.ping && v.ping.n !== seenPing) { seenPing = v.ping.n; showPing(v.ping); } },
      world: w => { if (!r.isHost) setState(w); else if (!state.done && w.done) setState(w); }
    });
    history.replaceState(null, '', '?room=' + r.code);
    $('roomTag').textContent = 'ROOM ' + r.code;
    start();
  } catch (e) { menuError(e); }
  $('create').disabled = $('join').disabled = false;
}
function setState(w) {
  const next = { ...L.emptyWorld(), ...w };
  for (const id of Object.keys(L.USABLES)) if (next[id] && !state[id]) sfx[L.USABLES[id].kind]();
  if (next.done && !state.done) { sfx.win(); $('end').hidden = false; }
  state = next;
}
function showPing(p) { pingMark.position.set(p.x, 0.15, p.z); pingUntil = performance.now() + 4000; sfx.ping(); }

function start() {
  playing = true; $('menu').hidden = true; $('hud').hidden = false;
  $('who').textContent = preview ? 'PREVIEW' : (role === 'p1' ? 'IRA · Sun Lamp' : 'KABIR · Tide Bell');
  $('use').textContent = role === 'p1' ? 'Lamp' : 'Bell';
  $('ping').hidden = $('use').hidden = preview;
  if (!preview) toast(role === 'p1' ? 'You are Ira. Stand on a golden circle and hold Lamp.' : 'You are Kabir. Stand on a blue circle and hold Bell.', 5000);
}
$('create').onclick = () => enter('create');
$('join').onclick = () => enter('join');
$('preview').onclick = () => { preview = true; startAudio(); $('roomTag').textContent = 'Walk around only. No puzzles.'; start(); };
$('end').onclick = () => $('end').hidden = true;
$('saver').onclick = () => { saver = !saver; $('saver').textContent = saver ? '30 fps' : '60 fps'; };
$('share').onclick = async () => {
  const url = location.href, text = `Join my game. Room code: ${room?.code || ''}`;
  try { if (navigator.share) await navigator.share({ title: 'The Ninth Landing', text, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch {}
};
$('code').value = cleanCode(new URLSearchParams(location.search).get('room'));

// ---- loop ----
let last = performance.now(), sendClock = 0, frames = 0, slow = 0, fast = 0, stepClock = 0, pingN = Date.now();
const camPos = new THREE.Vector3(0, 6, 18), look = new THREE.Vector3(0, 1, 0);
function frame(now) {
  requestAnimationFrame(frame);
  if (saver && now - last < 30) return;
  const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now;
  const t = now / 1000, me = players[role];

  if (playing) {
    frames++; if (raw > 0.04) slow++; else if (raw < 0.02) fast++;
    if (frames >= 90) {
      if (slow > 45 && tier > 0) { tier--; applyQuality(); }
      else if (fast > 85 && tier < 3) { tier++; applyQuality(); }
      frames = slow = fast = 0;
    }
  }
  const paused = playing && !preview && (!partnerOnline || !connected) && !state.done;
  $('wait').hidden = !paused;
  if (paused) $('waitText').textContent = !connected ? 'Reconnecting…' : `Waiting for your partner. Room code ${room.code}`;

  if (playing) {
    const c = controls, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw);
    const usable = preview ? null : L.nearUsable(role, me);
    const holding = !!(usable && c.holding && me.grounded && !paused);
    $('use').classList.toggle('ready', !!usable); $('use').classList.toggle('on', holding);
    me.use = holding ? usable : '';
    sfx.humming(holding && role === 'p1');
    if (!paused) {
      const input = { mx: c.x * cos + c.y * sin, mz: -c.x * sin + c.y * cos, jump: c.jump > 0, holding };
      c.jump = Math.max(0, c.jump - dt);
      const was = me.grounded;
      if (L.step(me, input, state, role, dt) === 'fell') { sfx.fall(); toast('The well returns you to the last landing'); }
      if (was && !me.grounded && me.vy > 0) { sfx.jump(); c.jump = 0; }
      if (me.moving && me.grounded && (stepClock += dt) > 0.33) { stepClock = 0; sfx.step(); }
    }
    if (c.ping) { c.ping = false; me.ping = { x: me.x, z: me.z, n: ++pingN }; showPing(me.ping); }
    if (room) {
      sendClock += dt;
      if (sendClock >= 1 / 12) {
        sendClock = 0;
        const { x, y, z, r, moving, grounded, cp, use, ping } = me, n = v => Math.round(v * 100) / 100;
        room.send({ x: n(x), y: n(y), z: n(z), r: n(r), moving, grounded, cp, use: use || '', ping: ping || null }).catch(menuError);
        if (room.isHost && !paused) {
          const w = L.resolveWorld(state, { p1: me, p2: partnerOnline ? remote : null });
          if (JSON.stringify(w) !== JSON.stringify(state)) { setState(w); room.sendWorld(w).catch(menuError); }
        }
      }
    }
  }

  const other = role === 'p1' ? 'p2' : 'p1', o = players[other];
  if (remote) {
    const k = Math.min(1, dt * 11), jump = Math.hypot(remote.x - o.x, remote.z - o.z) > 4;
    for (const a of ['x', 'y', 'z']) o[a] = jump ? remote[a] : o[a] + (remote[a] - o[a]) * k;
    let dr = remote.r - o.r; dr = Math.atan2(Math.sin(dr), Math.cos(dr)); o.r += dr * k;
    Object.assign(o, { moving: remote.moving, grounded: remote.grounded, use: remote.use });
  }
  chars[other].root.visible = !preview && (!playing || partnerOnline);
  for (const r of ['p1', 'p2']) {
    const p = players[r]; chars[r].root.position.set(p.x, p.y, p.z); chars[r].root.rotation.y = p.r; chars[r].animate(dt, p);
  }
  pingMark.visible = now < pingUntil; pingMark.scale.setScalar(1 + Math.sin(t * 6) * 0.15);

  if (playing) {
    const d = 6.4, cp = Math.cos(controls.pitch);
    const goal = new THREE.Vector3(me.x + Math.sin(controls.yaw) * cp * d, Math.max(Math.min(me.y, 0), -1) + 1.4 + Math.sin(controls.pitch) * d, me.z + Math.cos(controls.yaw) * cp * d);
    goal.x = Math.max(-6.5, Math.min(6.5, goal.x)); goal.z = Math.max(-42, goal.z);
    camPos.lerp(goal, Math.min(1, dt * 6)); look.lerp(new THREE.Vector3(me.x, Math.max(me.y * 0.35, -2) + 1.2, me.z), Math.min(1, dt * 10));
  } else {   // cinematic menu drift
    camPos.set(Math.sin(t * 0.12) * 4, 4.6 + Math.sin(t * 0.17), 13); look.set(0, 0.5, -12);
  }
  camera.position.copy(camPos); camera.lookAt(look);
  world3d.update(dt, t, state, playing ? me : { x: 0, z: -8 }, TIERS[tier].motes);
  composer.render();
}
requestAnimationFrame(frame);
$('boot').hidden = true;
