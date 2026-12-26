// An endless run while it is being played: the gifts, the events and the ranks. What comes next is made up by
// utils/Climb.js; the scene (scenes/GameScene.js) builds and flies it, and asks here at every nest.
import { GAME_W, STAGE_NESTS } from '../utils/Constants.js';
import { Save } from '../utils/SaveStore.js';
import { WORLDS, worldIndexAt } from '../utils/Worlds.js';
import Climb, { EVENTS, GIFTS, GIFT_BIG, TRICKS, tipBit, theWorld } from '../utils/Climb.js';
import { featherSpot, POWER_CENTER } from '../utils/Throw.js';
import { onRing } from '../utils/Levels.js';
import { villainOf } from '../utils/Villains.js';
import { lostTex } from '../utils/Story.js';
import { words } from '../utils/InputMode.js';
import { view, hudInset } from '../utils/Layout.js';

const SPOT_MOVES_FROM = 3;  // worlds into the climb from which the gold spot sits somewhere else each throw
export const NAME_Y = 296;  // a world's name, or what is going on in it
const LINE_Y = 364;         // and the line under it: above the names of the two gifts
const DONE_Y = 890;         // missions done: below the nest the egg sits in
const WIDEST = 1.5;
const AWAKE = 5;            // points for a sleeping egg

export default class ClimbRun {
  constructor(scene) {
    this.scene = scene;
    this.skip = scene.startWorld;      // how many worlds higher than the meadow it set out
    this.perks = Save.perks;
    this.plan = new Climb({ skip: this.skip });
    this.gifts = {};                   // gift id -> the landing it lasts to
    this.event = null;                 // the one going on: { kind, got, won, and a level's chase / flood / boss }
    this.record = Save.climb.n;        // the highest nest ever, as it was when the run began
    this.lines = 0;                    // of news below the nest, at this landing
    this.clean = 0;                    // nests since the last fall
    this.tell();
  }

  get height() { return this.skip * STAGE_NESTS + this.scene.landed; }
  get stage() { return Math.floor(this.height / STAGE_NESTS); } // worlds flown, from the meadow's 0
  get lap() { return Math.floor(this.stage / WORLDS.length); }

  begin() {
    const s = this.scene, w = WORLDS[s.worldIdx];
    if (Save.isNew) return; // the game's name is there
    s.banner(NAME_Y, this.skip ? w.name : 'ENDLESS CLIMB', '#ffe08a', 68);
    if (!this.perks.early) s.banner(LINE_Y, this.record ? 'Your highest: ' + this.record + ' nests' : 'How high can you go?', '#ffffff', 34);
  }

  // ---- the next throw ----

  next() {
    const s = this.scene, n = s.landed, cur = s.current;
    const h = { ...this.plan.next({ landed: n, from: cur.baseX, p: s.diff.params, lives: s.registry.get('lives') ?? 1, firstGift: this.perks.early, won: !!this.event?.won }) };
    if (this.gifts.big) h.scale = Math.min(WIDEST, h.scale * GIFT_BIG);
    if (h.sweet === undefined) h.sweet = this.stage >= SPOT_MOVES_FROM && !cur.spring && !cur.bubble && !h.gifts ? 0.43 + Math.random() * 0.33 : POWER_CENTER;
    if (h.feather) {
      const to = { x: h.x, y: cur.baseY - h.gap, scale: h.scale }, spot = featherSpot({ x: cur.baseX, y: cur.baseY, scale: cur.scaleVal }, to);
      if (spot) { h.spot = { ...spot, rise: spot.y - cur.baseY }; h.sweet = onRing(h.sweet, spot); }
    }
    const nest = s.placeHop(h, n);
    if (this.record >= STAGE_NESTS && this.height === this.record) nest.flyFlag('NEW HIGHEST!');
    this.teach(h);
    return nest;
  }

  // the first time a special nest is met: what it is, in a few words
  teach(h) {
    const id = [h.trick, h.gifts && 'gift', h.crumble && 'crumble', h.sweet !== POWER_CENTER && !h.swirl && !h.spot && 'sweet'].find((k) => k && !Save.climbTold(k));
    if (!id || this.scene.landed === 0) return;
    Save.climbTell(id);
    const text = TRICKS[id];
    this.tip = this.scene.banner(view.h - 240 - hudInset(), Array.isArray(text) ? words(...text) : text, '#ffffff', 36, '#57703f', 3400); // where the coaching always is
  }

  // a new world begins
  arrive() {
    const s = this.scene;
    s.banners.filter((b) => b.active && b.slot < NAME_Y).forEach((b) => b.destroy());
    s.banner(NAME_Y, s.world.name, '#ffe08a', 72);
    if (this.stage % WORLDS.length === 0) s.banner(LINE_Y, `ROUND ${this.lap + 1}: WILDER!`, '#ffffff', 36);
  }

  // ---- a landing ----

  // before the next nest is made: what this one gave
  land(n, perfect, comboMult) {
    const s = this.scene;
    this.lines = 0;
    this.hush(); // it was about the throw just made
    this.clean++;
    if (this.height > this.record && this.record >= STAGE_NESTS && !this.said && s.landed % STAGE_NESTS) { // (a new world's name comes first)
      this.said = true;
      s.banner(236, 'YOUR HIGHEST CLIMB EVER!', '#ffd76a', 38);
    }
    Save.climbHeight(this.height);
    if (s.featherHeld) {
      s.featherHeld = false;
      if (this.event) this.event.got++;
      this.award(EVENTS.feathers.reward, n, 'FEATHER!');
      this.tally('feather', 1, n);
    }
    s.dropFeather();
    if (n.gift) this.take(n.gift, n);
    this.tally('nests', 1, n);
    this.tally('clean', this.clean, n);
    if (perfect) { this.tally('perfect', 1, n); this.tally('combo', comboMult, n); }
    if (n.bonus > 1) this.tally('hard', 1, n);
    this.tell();
  }

  // the egg sits in its new nest: an event ends with its world, and the next begins one nest into its own
  step(n, newStage) {
    const s = this.scene;
    if (newStage) {
      this.end(n);
      Object.keys(this.gifts).forEach((g) => { if (this.gifts[g] <= s.landed) delete this.gifts[g]; });
      this.tally('stage', this.stage + 1, n);
      s.setTiming();
    }
    if (s.landed % STAGE_NESTS === 1) this.start();
    this.tell();
  }

  take(id, n) {
    const s = this.scene;
    if (id === 'life') s.registry.set('lives', (s.registry.get('lives') || 0) + 1);
    else this.gifts[id] = (Math.floor(s.landed / STAGE_NESTS) + (this.perks.long ? 2 : 1)) * STAGE_NESTS;
    s.setTiming();
    n.tag?.setVisible(false);
    s.popup(n.x, n.baseY - 250, GIFTS[id].got, '#fff3a8', 46);
    s.burst(n.x, n.baseY - 40, true, 0xfff3a8);
    s.audio.golden();
    this.tally('gift', 1, n);
  }

  // ---- events ----

  start() {
    const s = this.scene, kind = this.plan.event;
    if (!kind) return;
    const what = EVENTS[kind], next = WORLDS[worldIndexAt(s.worldIdx, 1)].name;
    this.event = { kind, got: 0, won: false, ...this.plan.rules(this.plan.stage, s.landed) };
    s.hits = 0;
    if (kind === 'feathers' || kind === 'gold') {
      s.banner(NAME_Y, what.name, '#ffe08a', 64);
      s.banner(LINE_Y, what.say, '#ffffff', 34);
      s.audio.milestone(4);
      return;
    }
    s.makeVillain(); // he says himself what he is up to
    s.banner(LINE_Y, kind === 'duel' ? `Perfect landings throw acorns!  +${what.reward}` : `Reach ${theWorld(next)} to escape!  +${what.reward}`, '#ffffff', 34);
  }

  // The next world is reached.
  end(n) {
    const e = this.event, s = this.scene;
    this.event = null;
    if (!e) return;
    if (e.kind === 'feathers') { if (e.got === STAGE_NESTS - 1) this.award(EVENTS.feathers.all, n, 'EVERY FEATHER!'); return; }
    if (e.kind === 'gold') return;
    const { villain, flood } = s; // he goes his way without us
    s.villain = null; s.flood = null;
    s.time.delayedCall(4500, () => { villain?.destroy(); flood?.destroy(); });
    if (e.won) return;
    villain?.leave(); flood?.leave();
    if (e.kind === 'duel') { s.popup(n.x, n.baseY - 200, villainOf(this.stageWorld()).name + ' GOT AWAY!', '#ffb95e', 44); return; }
    this.award(EVENTS[e.kind].reward, n, 'YOU GOT AWAY!');
    this.tally('escape', 1, n);
  }

  // (the scene has not moved on to the next world yet)
  stageWorld() { return this.scene.worldIdx; }

  // The last acorn has hit him. loot: where the egg he had comes loose, or null; world: whose egg it is (the hit may land
  // when the next world has begun)
  won(loot, world) {
    const s = this.scene, n = s.current;
    if (loot) this.free(...loot, world);
    this.award(EVENTS.duel.reward, n, 'THIEF BEATEN!');
    this.tally('duel', 1, n);
    this.tell();
  }

  // the stolen egg sails off home
  free(x, y, world) {
    const s = this.scene, e = s.add.image(x, y, lostTex(s, world, true)).setDepth(8.5);
    e.setScale(58 / e.height);
    s.tweens.add({ targets: e, x: GAME_W / 2, y: y - 160, angle: 360, duration: 700, ease: 'Quad.easeOut' });
    s.tweens.add({ targets: e, y: y - 900, alpha: 0, delay: 1100, duration: 1300, ease: 'Sine.easeIn', onComplete: () => e.destroy() });
    this.saved(1);
  }

  // a sleeping egg has woken beside ours
  woke(n) { this.award(AWAKE, n); this.saved(1); }
  saved(k) { Save.climbEggs(k); this.tally('egg', k, this.scene.current); }

  fell() { this.clean = 0; }

  // ---- points, and the ranks ----

  award(points, n, text = '') {
    const s = this.scene, got = points * (this.gifts.double ? 2 : 1);
    s.addScore(got, n);
    s.popup(n.x, n.baseY - (text ? 200 : 60), (text ? text + '  ' : '') + '+' + got, '#ffd76a', text ? 44 : 36);
    if (text) s.audio.lucky();
  }

  // Something a mission may ask for. A mission or a whole rank finished is told at once.
  tally(id, value, n) {
    const got = Save.climbProgress(id, value);
    if (!got) return;
    const s = this.scene;
    const line = (text, color, size) => { s.banner(DONE_Y + 46 * this.lines++, text, color, size, '#57703f', 2400); };
    if (got.rank) {
      this.lines = 0; // it matters more than the missions before it
      line((got.rank.stars ? 'A NEW STAR: ' : 'NEW RANK: ') + got.rank.name + '!', '#ffe08a', 50);
      line(got.rank.reward, '#ffffff', 30);
      this.promote();
      s.audio.milestone(5);
      got.hatched.forEach((i) => s.hatch(i, n));
    } else line('DONE!  ' + got.done.text, '#c8f0a8', 34);
    s.audio.golden();
  }

  // what the new rank gives works from this very nest on (a start elsewhere and a first gift wait for the next run)
  promote() {
    const s = this.scene, before = this.perks, now = this.perks = Save.perks;
    if (now.flutter) s.flutterOn = true;
    if (now.life && !before.life) s.registry.set('lives', (s.registry.get('lives') || 0) + 1);
    if (now.trail && !before.trail) s.heat();
  }

  // something else is to be read at the foot of the screen
  hush() { this.tip?.destroy(); this.tip = null; }

  // what the panels at the top show
  tell() {
    const s = this.scene, e = this.event, left = STAGE_NESTS - 1;
    const text = !e || e.won ? '' : e.kind === 'feathers' ? `FEATHERS ${e.got}/${left}` : e.kind === 'gold' ? 'GOLD RUSH' : e.kind === 'duel' ? `HITS ${Math.min(s.hits, e.boss.hits)}/${e.boss.hits}` : 'ESCAPE!';
    s.registry.set('event', text);
    s.registry.set('gifts', Object.keys(this.gifts).map((g) => GIFTS[g].hud).join('\n'));
  }
}
