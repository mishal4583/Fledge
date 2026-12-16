# FLEDGE — Game Design Document
*Original arcade physics game for YouTube Playables. Inspired by the feel of early-2000s Flash physics games; all art, branding, mechanics and audio are original.*

## Pitch
Toss an egg from nest to nest, forever upward through a cozy sunlit forest. One finger, five-second learning curve, "one more try" runs of 30s–3min. *Fledge: a bird's first flight.*

## Core loop
A brand-new player skips the menu and is in the first throw within a second (title fades over it, "HOLD anywhere to charge" → "RELEASE when the ring glows gold!" for the first 3 throws, with the gold zone drawn on the ring until the best score reaches 15). Returning players see the menu (daily run, streak, egg colours). Start → hold to charge power (auto-aimed at next nest) → release → land? → score + combo + new nest + slightly harder → repeat. Miss → egg falls → game over → instant restart.

## Controls
- **Hold** anywhere: power ring fills (ping-pongs 0→100→0). A dotted trajectory preview shows the arc live.
- **Release**: egg flies. Direction is always auto-aimed at the next nest; only *power timing* is the skill. The aim solver centres the throw at power 0.51, and the gold arc on the ring marks exactly the perfect zone (±0.035). The ring sweeps 0→1 in 0.65 s. Measured with a physics sim of the throw: perfect window ≈ 40–100 ms (≈ 35 ms on the smallest late-game nests), any-landing window ≈ 130–470 ms.
- Pausing mid-charge cancels the charge (a hold can't survive a pause).
- One-handed, portrait, mouse + touch.

## Scoring
- Landing: +1 point. **Golden egg**: ×3.
- **Perfect landing** (center 38% of the nest): combo streak +1; multiplier = 1 + streak (cap ×5). Off-center landing resets the combo.
- **Free life:** one automatic "SAVED!" per run on the first miss. Landing slightly off the rim ("lucky", +2) is rewarded too.
- **Choice nests:** from nest 6, sometimes a second, harder, +3 nest is offered (tap closer to it / ←→ to target it).
- **Nest types:** flower, bee, frozen (cosmetic/feel only, same hitbox).
- **Biomes:** each stage the light shifts sunny → autumn → rain → night (visual; autumn/rain add extra gust chance once the ramp has begun).
- Best score persisted via the Playables cloud save (see *YouTube Playables compliance*).
- **Game over feedback:** a fall that was within ~2.5 nest half-widths (≈30 ms of timing) of the target says "SO CLOSE!"; a run short of the record says how many points beat it ("N POINTS TO BEAT YOUR BEST"); the rewarded Second Chance is only offered from score 5 up.
- Mercy rule: falling back into the nest you threw from doesn't end the run (combo resets).

## Return hooks (cosmetic, no currency, nothing gated)
- **Daily run:** the same seeded course for every player each UTC day (each stage's nests come from a generator seeded by date + stage number, so earlier choices can't change later stages). Own best per day (`TODAY` in the HUD); every run also counts towards the all-time best. Offered on the menu and on the game-over panel (DAILY RUN ⇄ ENDLESS).
- **Streak:** consecutive days with at least one finished daily run; shown on the menu ("PLAY TO KEEP IT" until done today).
- **Egg colours:** cream, peach (best 15), mint (30), sky (50), lilac (80), rose (120). Tap the egg on the menu to cycle; the menu teases the next unlock. Tint only; a golden egg always shows gold.

## Stages and difficulty (always fair)
A run is a chain of stages of 8 landed nests (HUD: STAGE n + progress bar). Finishing one gives a banner, +5 points and the next biome, and its first throw always shows the new thing (never as a choice pair). Difficulty follows nests landed, not score, so combos don't distort it and the daily course is identical for everyone.
| From | New | Detail |
|---|---|---|
| Stage 1 | the toss itself | still nests, no wind; golden eggs from nest 3, choice nests from nest 6 |
| Stage 2 (nest 8) | moving nests | the aim solver predicts the nest, so a perfect throw always exists |
| Stage 3 (nest 16) | the owl | patrols the gap on a readable sine; a hit ("BONK!") drops the egg, which can only fall back to its own nest |
| Stage 4 (nest 24) | wind | telegraphed by leaves and the HUD arrow |
| Stage 5 (nest 32) | crumbling nests | cracked look, holds 4 s once you land, shakes harder; never combined with an owl |
Gaps widen over nests 8-48 (240-340 px up to 380-560 px); nests shrink to 65% over nests 30-70.
A first-ever player's first two throws are eased toward the gold zone.

## Bird collection
Nests landed across all runs hatch 12 birds (5, 15, 30, 50, 75, 105, 140, 180, 230, 290, 360, 450). Shown on the menu (silhouettes until hatched) and on the game-over panel ("NEXT BIRD IN n NESTS").

## Daily goals
Three goals a day, the same for everyone (seeded by the date): perfect tosses, nests, stage, score, combo, getting past the owl. Each finished goal adds 3 nests toward the next bird. Shown on the menu and the game-over panel; `utils/Goals.js`.

## Painted art (optional)
`assets/manifest.json` lists the pictures that exist; `BootScene` loads them under the same texture keys as the drawn stand-ins, so any missing picture falls back to procedural art. Sources go in `art-src/`, `tools/make-art.py` converts them, prompts are in `CODEX-ART-PROMPT.md`.

## Juice
Egg squash/stretch, a gold trail while a perfect streak runs, nest bounce + recoil, feather/dust bursts, floating score popups, camera zoom pulse + micro-shake on perfect landings, ambient falling leaves, parallax painted canopy.

## Visual style
Cozy forest, late-afternoon warm light, soft greens, hand-painted look (procedural radial-gradient foliage + branch strokes), rounded friendly shapes, glassmorphism HUD, Baloo 2 typography. No realism, no clutter.

## Audio (100% synthesized, 0 KB assets)
WebAudio: soft pad + filtered-noise breeze ambience, random bird chirps, pop/whoosh/landing chimes (perfect = little arpeggio), gentle fail slide. No loud arcade sounds.

## Tech
Phaser 3 · ES6 modules · Canvas · 720×1280 FIT-scaled · all textures generated at boot · no backend · 60 FPS target.

## YouTube Playables compliance
- **SDK lifecycle:** `https://www.youtube.com/game_api/v1` loads first in `index.html`; `firstFrameReady()` fires at boot, `gameReady()` when the menu is interactive — or, for a brand-new player who skips the menu, when the first throw is playable (`src/utils/YTSdk.js` wraps `ytgame`, no-ops outside YouTube).
- **Audio:** `isAudioEnabled()` checked at boot; `onAudioEnabledChange` hard-silences the WebAudio master gain + suspends the context instantly. No in-game mute button (per requirements).
- **Pause:** `onPause` → in-game PAUSED overlay + `game.loop.sleep()` (deferred one frame, cancelled by an early `onResume`) + audio suspend; `onResume` → wake (the overlay stays until the player taps RESUME / Esc, with audio still silent). The SDK is the *only* pause signal: no Page Visibility / blur handling (`disableVisibilityChange`).
- **Saves** (`src/utils/SaveStore.js`): `{v:2,best,daily:{d,b},streak:{l,n},skin,nests,goals:{d,p}}` (under 100 bytes, limit 3 MiB; v1 saves load unchanged) via `saveData` is the sole save mechanism inside Playables. `saveData` is never called before `loadData` has *succeeded*; boot waits at most 1.5 s for it and a late result is merged (max for scores, newer wins for daily/streak) into the live values, with retries on failure. Saves are debounced (1.5 s) on new bests and flushed on game over and on `onPause`. Any earlier save format (bare number, `{best}`, garbage) loads without error. `localStorage` is used only as a dev fallback outside YouTube.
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
  objects/ Egg · Nest · Owl
  managers/ AudioManager · DifficultyManager
  utils/   Constants · SaveStore · YTSdk · Button · Run
```

## Monetization (Playables ads)
No levels — the endless loop maximizes natural breakpoints and "one more run" sessions.
- **Pre-roll**: automatic, handled by YouTube.
- **Rewarded — "Second Chance"** (`fledge-second-chance-v1`): once per run at game over, revives on the last nest with score kept, combo reset. Highest-intent placement in the genre.
- **Interstitial**: at the restart tap after every 3rd game over (counted since the last ad shown), ≥60s apart, never in a player's first 2 minutes, never right after a new best, never mid-gameplay, no pre-ad timers (per policy).
- All ad calls gate on `ytgame.ads` availability with graceful fallbacks; the revive button only renders where ads are supported. Declining is always one tap away; nothing is gated behind an ad.
- **Ad lifecycle:** an ad request resolves only when the ad is over, so the game stays frozen for the *whole* ad (no blanket timeout). A request is abandoned early only if the SDK never paused the game for it (8 s), with a 3-minute hard ceiling. After the ad the game waits up to 3 s for the SDK's own `onResume`; only if that never arrives does it run the same resume path itself, so it can't be left frozen.

## Roadmap (post-v1)
Branch blockers, rain squalls (visibility), butterflies (bonus pickups), achievements ("10 perfects in a row", "ride the wind"), haptics on mobile, color-blind-safe wind telegraphs, reduced-motion toggle.
