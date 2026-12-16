// Smooth, always-fair procedural difficulty. It follows the number of nests landed in this run (not the
// score, which combos inflate), so every player meets the same new thing at the same point, and each
// stage (8 nests) introduces one: moving nests, then the owl, then wind, then crumbling nests.
export default class DifficultyManager {
  constructor() { this.nests = 0; }
  set(nests) { this.nests = nests; }
  get ramping() { return this.nests >= 24; }
  get params() {
    const n = this.nests;
    const ramp = (from, len) => Math.min(1, Math.max(0, n - from) / len);
    const t = ramp(8, 40);
    return {
      gapMin: 240 + 140 * t,
      gapMax: 340 + 220 * t,
      nestScale: 1 - 0.35 * ramp(30, 40),
      moveChance: n < 8 ? 0 : Math.min(0.5, 0.2 + (n - 8) * 0.012),
      moveAmp: 40 + 80 * t,
      moveSpeed: 1 + 1.2 * t,
      owlChance: n < 16 ? 0 : Math.min(0.4, 0.2 + (n - 16) * 0.008),
      windChance: n < 24 ? 0 : Math.min(0.45, 0.2 + (n - 24) * 0.01),
      windMax: 120 + 240 * ramp(24, 40),
      crumbleChance: n < 32 ? 0 : Math.min(0.35, 0.18 + (n - 32) * 0.006),
      goldenChance: n < 3 ? 0 : 0.12,
      choiceChance: n < 6 ? 0 : 0.18,
    };
  }
}
