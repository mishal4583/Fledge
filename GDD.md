# FLEDGE — Game Design Document
*Original arcade physics game for YouTube Playables. Inspired by the feel of early-2000s Flash physics games; all art, branding, mechanics and audio are original.*

## Pitch
Toss an egg from nest to nest, forever upward through a cozy sunlit forest. One finger, five-second learning curve, "one more try" runs of 30s–3min. *Fledge: a bird's first flight.*

## Core loop
Start → hold to charge power (auto-aimed at next nest) → release → land? → score + combo + new nest + slightly harder → repeat. Miss → egg falls → game over → instant restart.

## Controls
- **Hold** anywhere: power ring fills (ping-pongs 0→100→0). A dotted trajectory preview shows the arc live.
- **Release**: egg flies. Direction is always auto-aimed at the next nest; only *power timing* is the skill. The aim solver centres the throw at power 0.51, and the gold arc on the ring marks exactly the perfect zone (±0.035). The ring sweeps 0→1 in 0.65 s. Measured with a physics sim of the throw: perfect window ≈ 40–100 ms (≈ 35 ms on the smallest late-game nests), any-landing window ≈ 130–470 ms.
- Pausing mid-charge cancels the charge (a hold can't survive a pause).
- One-handed, portrait, mouse + touch.

## Scoring
- Landing: +1 point. **Golden egg**: ×3.
- **Perfect landing** (center 38% of the nest): combo streak +1; multiplier = 1 + streak (cap ×5). Off-center landing resets the combo.
- **Free life:** one automatic "SAVED!" per run on the first miss. Landing slightly off the rim ("lucky", +2) is rewarded too.
- **Choice nests:** from the plateau end, sometimes a second, harder, +3 nest is offered (tap closer to it / ←→ to target it).
- **Nest types:** flower, bee, frozen (cosmetic/feel only, same hitbox).
- **Biomes:** every 20 points the light shifts sunny → autumn → rain → night (visual; autumn/rain add extra gust chance once the ramp has begun).
- Best score persisted via the Playables cloud save (see *YouTube Playables compliance*).
- Mercy rule: falling back into the nest you threw from doesn't end the run (combo resets).

## Procedural difficulty (always fair)
Easy plateau through score 80 (fixed gap, full-size nests, no wind/movement/golden/choice nests — biome gusts are held back too) so beginners have room to learn the timing before the ramp starts. Past 80, scales smoothly with score exactly as below, seeded per throw:
- Nest gap: 240–340px → up to 380–560px
- Nest size: 100% → 65% (from score 10)
- Moving nests: from score 5, chance and amplitude grow; amplitude clamped to screen; aim solver predicts the nest's future position so a perfect throw always exists
- Wind gusts: from score 8, per-throw sideways force, telegraphed by drifting leaves + HUD arrow, bends the preview arc
- Golden eggs: ~12% of throws, from 3 points past the plateau (score 83)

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
- **Pause:** `onPause` → in-game PAUSED overlay + `game.loop.sleep()` (deferred one frame, cancelled by an early `onResume`) + audio suspend; `onResume` → wake (the overlay stays until the player taps RESUME / Esc, with audio still silent). The SDK is the *only* pause signal: no Page Visibility / blur handling (`disableVisibilityChange`).
- **Saves** (`src/utils/SaveStore.js`): `{v:1,best}` (a few bytes, limit 3 MiB) via `saveData` is the sole save mechanism inside Playables. `saveData` is never called before `loadData` has *succeeded*; boot waits at most 1.5 s for it and a late result is merged (max) into the live best, with retries on failure. Saves are debounced (1.5 s) on new bests and flushed on game over and on `onPause`. Any earlier save format (bare number, `{best}`, garbage) loads without error. `localStorage` is used only as a dev fallback outside YouTube.
- **Scores:** `sendScore` is sent only after a save is confirmed and always equals the saved best.
- **Size:** code ≈ 60 KB; Baloo 2 font subset to Latin ≈ 70 KB (variable weight kept); Phaser ≈ 1.2 MB (the one file over the 512 KiB *SHOULD*, unavoidable without a custom Phaser build) → initial bundle ≈ 1.3 MB (limit 30 MB). All art/audio is procedural. Interactive well under 5 s.
- **Closed ecosystem:** no analytics, no external links, no purchases. Baloo 2 font (`vendor/Baloo2.ttf`) and Phaser (`vendor/phaser.min.js`) are both vendored locally. The only external fetch is the required `https://www.youtube.com/game_api/v1` SDK script.
- **Loading:** `firstFrameReady()` is sent once the "Loading…" frame has actually rendered; `gameReady()` only when the menu is interactable (and never before `firstFrameReady`).
- **UI:** 9:16 canvas FIT-scaled (letterboxes cleanly on 16:9/1:1), no scrollbars, pause target 100px (≥48dp at half scale) with enabled/hover/pressed styles, explicit RESUME button on the pause overlay, HUD contrast > 4.5:1, keyboard: SPACE = throw, ←/→ = pick nest, ESC = pause/resume/close (key-repeat ignored, never `preventDefault`), ENTER = restart. Game-over taps are ignored for the first 400 ms so an in-flight tap can't skip the result.
- **Errors:** window `error` / `unhandledrejection` → `ytgame.health.logError()` (rate-limited).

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
- **Interstitial**: at the restart tap after every 3rd game over (counted since the last ad shown), ≥60s apart, never mid-gameplay, no pre-ad timers (per policy).
- All ad calls gate on `ytgame.ads` availability with graceful fallbacks; the revive button only renders where ads are supported. Declining is always one tap away; nothing is gated behind an ad.
- **Ad lifecycle:** an ad request resolves only when the ad is over, so the game stays frozen for the *whole* ad (no blanket timeout). A request is abandoned early only if the SDK never paused the game for it (8 s), with a 3-minute hard ceiling. After the ad the game waits up to 3 s for the SDK's own `onResume`; only if that never arrives does it run the same resume path itself, so it can't be left frozen.

## Roadmap (post-v1)
Owls (moving obstacles), branch blockers, rain squalls (visibility), butterflies (bonus pickups), disappearing nests, daily challenge seed, achievements ("10 perfects in a row", "ride the wind"), haptics on mobile, color-blind-safe wind telegraphs, reduced-motion toggle.
