# FLEDGE — Game Design Document
*Original arcade physics game for YouTube Playables. Inspired by the feel of early-2000s Flash physics games; all art, branding, mechanics and audio are original.*

## Pitch
Toss an egg from nest to nest, forever upward through a cozy sunlit forest. One finger, five-second learning curve, "one more try" runs of 30s–3min. *Fledge: a bird's first flight.*

## Core loop
Start → hold to charge power (auto-aimed at next nest) → release → land? → score + combo + new nest + slightly harder → repeat. Miss → egg falls → game over → instant restart.

## Controls
- **Hold** anywhere: power ring fills (ping-pongs 0→100→0). A dotted trajectory preview shows the arc live.
- **Release**: egg flies. Direction is always auto-aimed at the next nest; only *power timing* is the skill. Perfect power ≈ mid-ring (highlighted gold).
- One-handed, portrait, mouse + touch.

## Scoring
- Landing: +1 point. **Golden egg**: ×3.
- **Perfect landing** (center 38% of the nest): combo streak +1; multiplier = 1 + streak (cap ×5). Off-center landing resets the combo.
- Best score persisted in LocalStorage.
- Mercy rule: falling back into the nest you threw from doesn't end the run (combo resets).

## Procedural difficulty (always fair)
Easy plateau through score 80 (fixed gap, full-size nests, no wind/movement) so beginners have room to learn the timing before the ramp starts. Past 80, scales smoothly with score exactly as below, seeded per throw:
- Nest gap: 240–340px → up to 380–560px
- Nest size: 100% → 65% (from score 10)
- Moving nests: from score 5, chance and amplitude grow; amplitude clamped to screen; aim solver predicts the nest's future position so a perfect throw always exists
- Wind gusts: from score 8, per-throw sideways force, telegraphed by drifting leaves + HUD arrow, bends the preview arc
- Golden eggs: ~12% of throws after score 3

## Juice
Egg squash/stretch, nest bounce + recoil, feather/dust bursts, floating score popups, camera zoom pulse + micro-shake on perfect landings, ambient falling leaves, parallax painted canopy.

## Visual style
Cozy forest, late-afternoon warm light, soft greens, hand-painted look (procedural radial-gradient foliage + branch strokes), rounded friendly shapes, glassmorphism HUD, Baloo 2 typography. No realism, no clutter.

## Audio (100% synthesized, 0 KB assets)
WebAudio: soft pad + filtered-noise breeze ambience, random bird chirps, pop/whoosh/landing chimes (perfect = little arpeggio), gentle fail slide. No loud arcade sounds.

## Tech
Phaser 3 · ES6 modules · Canvas · 720×1280 FIT-scaled · all textures generated at boot · no backend · 60 FPS target.

## YouTube Playables compliance
- **SDK lifecycle:** `https://www.youtube.com/game_api/v1` loads first in `index.html`; `firstFrameReady()` fires at boot, `gameReady()` when the menu is interactive (`src/utils/YTSdk.js` wraps `ytgame`, no-ops outside YouTube).
- **Audio:** `isAudioEnabled()` checked at boot; `onAudioEnabledChange` hard-silences the WebAudio master gain + suspends the context instantly. No in-game mute button (per requirements).
- **Pause:** `onPause` → `game.loop.sleep()` + audio suspend (all execution frozen); `onResume` → wake. Window blur also auto-pauses gameplay.
- **Saves:** best score → `saveData({best})` (a few bytes, limit is 3 MB) is the sole save mechanism inside the Playables environment; `loadData()` seeds it at boot. `localStorage` is used only as a fallback when previewed outside YouTube. `sendScore` reports the persisted best on every game over.
- **Size:** code + font ≈ 0.5 MB; Phaser ≈ 1.2 MB → initial bundle < 2 MB (limit 30 MB). All art/audio is procedural. Interactive well under 5 s.
- **Closed ecosystem:** no analytics, no external links, no purchases. Baloo 2 font (`vendor/Baloo2.ttf`) and Phaser (`vendor/phaser.min.js`) are both vendored locally. The only external fetch is the required `https://www.youtube.com/game_api/v1` SDK script.
- **UI:** 9:16 canvas FIT-scaled (letterboxes cleanly on 16:9/1:1), no scrollbars, pause target 100px (≥48dp at half scale), HUD contrast > 4.5:1, keyboard: SPACE = throw, ←/→ = pick nest, ESC = pause/close modal, ENTER = restart.

```
src/
  main.js
  scenes/  BootScene · MenuScene · GameScene · UIScene
  objects/ Egg · Nest
  managers/ AudioManager · DifficultyManager
  utils/   Constants
```

## Monetization (Playables ads)
No levels — the endless loop maximizes natural breakpoints and "one more run" sessions.
- **Pre-roll**: automatic, handled by YouTube.
- **Rewarded — "Second Chance"** (`fledge-second-chance-v1`): once per run at game over, revives on the last nest with score kept, combo reset. Highest-intent placement in the genre.
- **Interstitial**: at the restart tap after every 3rd game over, ≥60s apart, never mid-gameplay, no pre-ad timers (per policy).
- All ad calls gate on `ytgame.ads` availability with graceful fallbacks; the revive button only renders where ads are supported.

## Roadmap (post-v1)
Owls (moving obstacles), branch blockers, rain squalls (visibility), butterflies (bonus pickups), disappearing nests, daily challenge seed, achievements ("10 perfects in a row", "ride the wind"), haptics on mobile, color-blind-safe wind telegraphs, reduced-motion toggle.
