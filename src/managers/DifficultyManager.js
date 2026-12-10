// Smooth, always-fair procedural difficulty derived from current score.
export const EASY_UNTIL = 80; // beginner-friendly plateau: ramp only begins past this score
export default class DifficultyManager {
  constructor() { this.score = 0; }
  set(score) { this.score = score; }
  get ramping() { return this.score >= EASY_UNTIL; }
  get params() {
    const s = Math.max(0, this.score - EASY_UNTIL);
    const t = Math.min(1, s / 40); // 0..1 ramp over 40 points past the easy plateau
    return {
      gapMin: 240 + 140 * t,
      gapMax: 340 + 220 * t,
      nestScale: 1 - 0.35 * Math.min(1, Math.max(0, s - 10) / 30),
      moveChance: s < 5 ? 0 : Math.min(0.6, (s - 5) * 0.05),
      moveAmp: 40 + 80 * t,
      moveSpeed: 1 + 1.2 * t,
      windChance: s < 8 ? 0 : Math.min(0.5, (s - 8) * 0.05),
      windMax: 120 + 240 * t,
      goldenChance: s < 3 ? 0 : 0.12,
      choiceChance: s < 6 ? 0 : 0.18,
    };
  }
}
