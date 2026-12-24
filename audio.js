// All sound is synthesised, so there are no audio files to upload.
let ac, master, hum;
export function startAudio() {
  if (ac) { ac.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination);
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 700; filter.connect(master);
  [73.4, 110, 146.8, 220.5].forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), lfo = ac.createOscillator(), depth = ac.createGain();
    o.type = i % 2 ? 'sine' : 'triangle'; o.frequency.value = f; g.gain.value = 0.05;
    lfo.frequency.value = 0.05 + i * 0.03; depth.gain.value = 0.035; lfo.connect(depth).connect(g.gain);
    o.connect(g).connect(filter); o.start(); lfo.start();
  });
  hum = ac.createGain(); hum.gain.value = 0;
  const h = ac.createOscillator(); h.type = 'sine'; h.frequency.value = 440; h.connect(hum).connect(master); h.start();
  const melody = [293.7, 349.2, 440, 392, 523.3, 440, 349.2, 261.6]; let n = 0;
  setInterval(() => { if (!document.hidden) tone(melody[n++ % melody.length], 2.4, 0.05); }, 2600);
}
function tone(f, len, vol, type = 'sine') {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(master); o.start(t); o.stop(t + len);
}
export const sfx = {
  bell: () => [1, 2.01, 2.76, 5.4].forEach((m, i) => tone(196 * m, 2.5 - i * 0.4, 0.18 / (i + 1))),
  lamp: () => [660, 880, 1320].forEach((f, i) => setTimeout(() => tone(f, 0.8, 0.1), i * 70)),
  step: () => tone(80 + Math.random() * 30, 0.07, 0.12, 'triangle'),
  jump: () => tone(260, 0.18, 0.08, 'triangle'),
  fall: () => tone(70, 0.9, 0.3, 'sawtooth'),
  ping: () => tone(1046, 0.5, 0.15),
  win: () => [392, 494, 587, 784].forEach((f, i) => setTimeout(() => tone(f, 2, 0.15), i * 220)),
  humming: on => hum && hum.gain.setTargetAtTime(on ? 0.035 : 0, ac.currentTime, 0.15)
};
