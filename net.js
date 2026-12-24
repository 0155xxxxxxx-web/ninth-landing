// Rooms and synchronisation. `api` is the Firebase database functions (injected so it can be tested).
import { emptyWorld } from './logic.js';
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const makeCode = (rand = Math.random) => Array.from({ length: 5 }, () => LETTERS[Math.floor(rand() * LETTERS.length)]).join('');
export const cleanCode = s => (s || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5);

export class Room {
  constructor(api, db, uid) { this.api = api; this.db = db; this.uid = uid; this.subs = []; }
  ref(path = '') { return this.api.ref(this.db, `rooms/${this.code}${path ? '/' + path : ''}`); }

  async claim(slot) {
    const res = await this.api.runTransaction(this.ref('players/' + slot), cur => {
      if (cur && cur.uid !== this.uid) return;            // taken: abort
      return { uid: this.uid, online: true };
    }, { applyLocally: false });
    return res.committed;
  }
  async create(rand) {
    for (let i = 0; i < 6; i++) {
      this.code = makeCode(rand);
      if ((await this.api.get(this.ref('players'))).exists()) continue;
      if (await this.claim('p1')) { this.slot = 'p1'; await this.api.set(this.ref('world'), emptyWorld()); return this.code; }
    }
    throw new Error('Could not create a room. Try again.');
  }
  async join(code) {
    this.code = cleanCode(code);
    if (this.code.length !== 5) throw new Error('Room codes have 5 characters.');
    const snap = await this.api.get(this.ref('players'));
    if (!snap.exists()) throw new Error('No room has that code.');
    const players = snap.val();
    const mine = ['p1', 'p2'].find(s => players[s] && players[s].uid === this.uid);   // reconnect
    const slot = mine || 'p2';
    if (!(await this.claim(slot))) throw new Error('That room already has two players.');
    this.slot = slot;
    return this.code;
  }
  get other() { return this.slot === 'p1' ? 'p2' : 'p1'; }
  get isHost() { return this.slot === 'p1'; }

  async savedPosition() { const s = await this.api.get(this.ref('pos/' + this.slot)); return s.exists() ? s.val() : null; }

  listen({ partnerOnline, partnerPos, world, connected }) {
    const on = (ref, fn) => this.subs.push(this.api.onValue(ref, s => fn(s.val())));
    on(this.api.ref(this.db, '.info/connected'), async up => {
      connected(!!up);
      if (!up) return;
      // Register the "I left" writes first, then announce presence. Runs again after every reconnect.
      await this.api.onDisconnect(this.ref(`players/${this.slot}/online`)).set(false);
      await this.api.onDisconnect(this.ref(`pos/${this.slot}/use`)).set('');
      await this.api.set(this.ref(`players/${this.slot}/online`), true);
    });
    on(this.ref('players/' + this.other), v => partnerOnline(!!(v && v.online), !!v));
    on(this.ref('pos/' + this.other), v => v && partnerPos(v));
    on(this.ref('world'), v => v && world(v));
  }
  send(p) { return this.api.set(this.ref('pos/' + this.slot), p); }
  sendWorld(w) { if (this.isHost) return this.api.set(this.ref('world'), w); }
  close() {
    this.subs.forEach(u => u()); this.subs = [];
    if (this.slot) this.api.set(this.ref(`players/${this.slot}/online`), false);
  }
}
