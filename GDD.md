# FLEDGE — Game Design Document
*Original arcade physics game for YouTube Playables. Inspired by the feel of early-2000s Flash physics games; all art, branding, mechanics and audio are original.*

## Pitch
Toss an egg from nest to nest, forever upward through a cozy sunlit forest. One finger, five-second learning curve, "one more try" runs of 30s–3min. *Fledge: a bird's first flight.*

## Core loop
A brand-new player skips the menu and is in the first throw within a second (title fades over it, "HOLD anywhere to charge" → "RELEASE when the ring glows gold!" for the first 3 throws, with the gold zone drawn on the ring until the best score reaches 15). Returning players see Home (see *Screens*). Start → hold to charge power (auto-aimed at next nest) → release → land? → score + combo + new nest + slightly harder → repeat. Miss → egg falls → game over → instant restart.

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
- **Worlds:** an endless run walks through eight worlds, one per stage (see below).
- **Endless ("the climb")** (`utils/Climb.js` makes up what comes, `objects/ClimbRun.js` runs it, `scenes/ClimbScene.js` is its page; checked by `tools/check-climb.mjs`):
  - The first throw of every world but the first offers **two gifts**, one in each of two wide nests: a life, big nests, a slow ring, double points, or the whole path shown. They last for that world.
  - Each world has its own special nests of the levels (mushroom, bubble, sand whirl, ice, honey, trick nest, lightning, moon nest, wreath ...). Each is explained once, the first time it is met.
  - **Events**, one nest into a world and until the next: feather trail (+3 each, +10 for all five), gold rush, a chase or rising water (+15 for getting away), a duel (two perfects, later three, beat the thief: +25 and his stolen egg is saved). First round: free, kind, hard, free, hard, kind, hard, free. From the second round half of the worlds are hard, special nests of any world turn up, the nests go on shrinking (16% more over 100 nests), and the ring sweeps 8% faster a round (24% at most).
  - Three perfects in a row wake a sleeping egg, as in the levels (+5).
  - **Ranks:** ten, each won by three missions; seven of them give something for every later run (flutter, any starting world, Robin's catch, longer gifts, a second life, a gift at the start, a golden trail), the others nests toward the next bird. After the last one, sets of missions go on for stars.
  - The nest that would be the highest ever flies a flag. Saved in `cl` (rank, mission progress, highest, eggs saved, starting world, what has been explained).
- Best score persisted via the Playables cloud save (see *YouTube Playables compliance*).
- **Game over feedback:** a fall that was within ~2.5 nest half-widths (≈30 ms of timing) of the target says "SO CLOSE!"; a run short of the record says how many points beat it ("N POINTS TO BEAT YOUR BEST"); the rewarded Second Chance is only offered from score 5 up.
- Mercy rule: falling back into the nest you threw from doesn't end the run (combo resets).

## Return hooks (cosmetic, no currency, nothing gated)
- **Daily run:** the same seeded course for every player each UTC day (each stage's nests come from a generator seeded by date + stage number, so earlier choices can't change later stages). Own best per day (`TODAY` in the HUD); every run also counts towards the all-time best. Offered on the menu and on the game-over panel (DAILY RUN ⇄ ENDLESS).
- **Streak:** consecutive days with at least one finished daily run; shown on Home, and on the Daily screen as the last seven days.
- **Egg colours:** cream, peach (best 15), mint (30), sky (50), lilac (80), rose (120). Picked on the Eggs screen, which says how to unlock the rest. Tint only; a golden egg always shows gold.
- **Patterned eggs** (`utils/Designs.js`): strawberry, watermelon, bumblebee, panda at 3, 10, 25, 50 daily goals finished; galaxy and rainbow at 3 and 7 days in a row; clockwork at score 200; golden once every bird has hatched.
- **Nests to sit in:** straw hat, teacup, flower crown at 100, 250, 500 nests; cloud on reaching the Magic Forest; pumpkin at a 5-day streak; golden nest once every egg is owned. The chosen design is worn by the nest you sit in; the nest you aim for keeps the world's look.

## The story (`utils/Story.js`, `objects/Family.js`, `objects/Passenger.js`, `objects/Friend.js`)

The egg does not know where it comes from. In every world it brings two stolen little eggs home, and at the end it finds its own parents and hatches. Told in pictures during play; every scene can be skipped with a press after 1.4 s.

- **The rescue (level 1 of every world, the first time):** the thief dozes beside his cage (Gulp: his bubble) next to the first nest, with the stolen egg in it. The egg lands with a thump (a new player's egg drops in out of the sky, 0.95 s), the door bursts open, he wakes up ("PINCH IS AFTER YOU!") and flies off. About 3 s; it never holds up a throw. Pictures: `<thief>_sleep`, `cage_open`, `bubble_pop`, each with a fallback.
- **Friends:** in five worlds a young bird is locked up with the egg: Robin (Meadow), Kingfisher (Waterfall), Puffin (Ice Land), Jay (Autumn), Starling (Magic Forest). For levels 1–4 of that world it carries the egg in its feet beside ours and sits on the rim of each nest, the egg put down beside ours; the chosen companion stays home meanwhile. At level 4 the parents bow, it cuddles the egg and flies away free ("ROBIN IS FREE!"), and joins the bird collection ("NEW FRIEND!"). Out of tries in those levels, the cage drops over it again ("FREE ROBIN AGAIN"); a second chance lets it out. Desert, Volcano and Storm have no friend: the egg carries the stolen egg itself.
- **The thief prowls:** in levels 2–4 of a world without a villain of their own he crosses the sky far behind the nests once (4.6 s), throwing nothing.
- **Carried:** without a friend the little egg sits beside the big one and flies behind it on a string. Either way it has no part in landing or missing. Its shell cracks a little more on each level.
- **Level 4 and level 8 of a world** end at a family's nest: parents wait on it, the little egg hatches. The two eggs belong to two different families: level 8's (pictures `*_<world>_b`, made by `tools/make-art.py` by recolouring the first family) is another colour, so no family gets an egg back twice. After level 4 the second egg is missing; where the world has a thief (worlds 1–6) he has it, and it is won back by beating him.
- **Level 8** also lights one petal of the eight-petal mark on the egg's shell, and the parents show the next world.
- **World 8 is the Magic Forest** (id `night`). Levels 61-64 are the egg's own way home; level 64 ends with its parents, its hatching, the 15 chicks and every friend it freed, who fly its first flight with it.
- Nothing extra is saved: chicks, friends, petals and the ending all follow from the levels finished. Chicks gather on Home and stand beside their level on the path.
- Art: `art-src/story/` and `art-src/friends/` (prompt `CODEX-PARTNER-PROMPT.md`, plan `PARTNER-PLAN.md`; until a friend's pictures exist its collection bird stands in); whatever is missing is recoloured by `tools/make-art.py` from the Meadow chick, the canary, the phoenix and the cream egg. Prompt in `CODEX-STORY-PROMPT.md`, plan for the other villains in `STORY-PLAN.md`.

## Story scenes (`utils/Cutscenes.js`, `scenes/StoryScene.js`, `scenes/StorybookScene.js`)

Short wordless scenes, like a puppet theatre: a painted backdrop (2048x1280) the camera glides across, the game's cut-out characters moved on top, weather and effects drawn in code, dark film bars and one title. Not video: about 6 MB for the whole story, loaded after play has started, and the same characters as in the game. Plan and research: `CINEMATIC-PLAN.md`; art prompt: `CODEX-CINEMATIC-PROMPT.md`.

- **When:** the opening before level 1 (a new player's only scene before play); in every world THE THIEF before its level 1 (the Meadow's before level 2, so the opening stays alone), THE OTHER EGG before level 5, SHOWDOWN before level 8, BEATEN when level 8 is won (before the family scene), and THE WAY AHEAD before the next world's level 1. The Magic Forest has THE DARK, STOLEN LIGHT, SHOWDOWN, THE MASK FALLS (when level 64 is won, before the hatching) and THE END (after it). 41 scenes.
- **Rules:** first time only (never on a retry or a level already won, never in Daily or Endless); a tap goes to the next shot, SKIP (Esc) ends it; 2–10 s each. The game waits underneath, paused (`GameScene.tellStory`). A picture still missing after a short wait (1.4 s; 3.2 s for a new player's opening) is left out: a shot without its backdrop is skipped, a character without its picture is left off.
- **Saved:** the scenes seen (`sc`, bits); a scene also counts as seen once its level is won, so players from before see the story so far in the storybook.
- **Storybook** (STORY tile on Home): one page a world, each scene seen can be watched again, the rest are locked ("17/41").
- **Loading:** the scenes' pictures are lazy; the ones waiting at the player's next level are fetched first (`LazyScene`).

## Journey (level mode, the main PLAY button)
64 hand-made levels in `utils/Levels.js`, eight to each of the eight worlds, the same on every attempt. A new player starts straight in level 1; Endless and Daily sit beside it, and only Endless sends the score to YouTube.
- A level is 5–16 nests ending in a flagged **home** nest. Scoring does not apply; the HUD shows the level, nests to home and the three feathers.
- **Three feathers:** (1) reach home; (2) catch the floating feather and land; (3) make the level's number of perfect landings (a golden egg counts twice). Feathers are kept across attempts.
- **The floating feather** hangs on a harder (or, on very long hops, softer) throw than the safe one, over a wide nest. It is placed by `utils/Throw.js`, so it is always catchable, never from the gold zone, with about 100–170 ms to release. An orange arc outside the ring, with a small feather beside it, shows where. The feather shines, carries a CATCH ME! tag and the coach line explains it in every level. **Missed, it hangs once more** over the next nest with room for it (`again` in `utils/Levels.js`; once a round in a boss level, and over the home nest if the boss is beaten first); `check-levels` lists the levels with no such nest. The results card says which nest it was at.
- **Wave per world:** 1 shows the new thing, 2–3 practise, 4 mixes, 5 breather, 6–7 hardest, 8 flock level with the world's creature (finishing it wins the world's egg).
- **New thing per world:** Meadow throwing and golden eggs; Waterfall moving nests, bubbles and rising water; Desert a creature to wait out and sand whirls; Ice Land slippery nests (only the middle 70% holds; the wicker nests under feathers do not slip), steady wind and frozen nests; Volcano crumbling nests and rising lava; Autumn a choice of two nests (the small one counts as one more perfect) and fake nests; Storm gusts the aim does not allow for, so throw in the lull; Night moon nests that fade and hold only while visible. In the first level of worlds 3–8 the hint stays up for two throws.
- **The gold spot moves** round the ring from level 3 on (`sweet`, 0.40–0.80; by a fixed pattern where a level does not set it). The arc is always drawn, in every mode. Levels 1–2, the Daily run and the first three worlds of Endless keep it at the top.
- **Flutter** (from level 6; in Endless once level 6 is won or the second rank is reached; never in the Daily run): one tap or Space while flying adds a little upward speed. It stretches a short throw and makes a long one longer, and the landing is never perfect. A tap just before landing is ignored, as it is the next press coming early. A `high` feather can only be reached this way.
- **Pinch** (`objects/Villain.js`), an egg-thieving raccoon in a balloon. *Climb* (levels 2 and 7): rises behind the egg and takes it if he reaches the nest; a perfect shoves him down. He only grabs an egg that is sitting. Being grabbed costs a miss. *Boss* (level 8): throws nets across; a perfect on a nest with a golden acorn hits him; three hits and the home nest appears. Until then the course repeats. Sitting still for 4.6 s lets him snatch. Level 1 ends with him floating by with an empty cage; at the end of level 4 he has the family's second egg in it, carries it in levels 7 and 8, and drops it when beaten.
- **Gulp** (Waterfall), a fat frog on a lily pad. Who the thief of a world is: `utils/Villains.js`. *Ride* (levels 11 and 15): he sits on the rising water. *Boss* (level 16): on a jet of water, shoots his tongue right across after opening his mouth; four acorn hits. He does not snatch: the water does the hurrying, and drops with every hit.
- **Rising water** (`objects/Flood.js`, levels 11, 15, 16; lava in 35, 39, 40): never stops, perfects do not push it back, trails at most 420 px below. Reaching the egg, or the egg falling in, costs a miss; then it drops back.
- **Bubbles** (`objects/Bubble.js`, from level 10): land in one and it carries the egg up and sways over the next nest. A press pops it (not on the way up) and the egg drops straight down; a dotted line shows where, gold when it is the middle. It pops by itself after 7 s. Missed: back in a new bubble. No flutter on a drop.
- **Dusty** (Desert, a fennec fox). *Climb* with `dash` (levels 19, 23): dawdles for 2.6 s, then races for 1 s, shaking before he does. *Boss* (24): a cactus ball bounces across.
- **Grumble** (Ice Land, a small yeti). *Climb* (27, 31). *Boss* (32): two snowballs roll down from his side to the other.
- **Sizzle** (Volcano, a salamander). *Ride* on the rising lava (35, 39). *Boss* (40): fireballs in a high arc, over slowly rising lava.
- **Snatch** (Autumn, a magpie). *Climb* (43, 47). *Boss* (48): a chestnut flies out over the top and comes back low.
- **Rumble** (Storm, a thunder ram on a cloud). *Climb* (51, 55). *Boss* (56): two clouds gather over the way and each drops a bolt, one after the other.
- **Murk** (Magic Forest, a shadow moth). He takes no egg: he steals the light. *Climb* (59, 63). *Boss* (64): slow puffs of shadow drift across; the level starts dark and every hit brings light back. Beaten, he shrinks to a small moth, and is at the party at the end.
- What they throw is in `SHOTS` (`objects/Threat.js`): each is held up and shaken first, then crosses the middle of the throw. A throw only happens in a boss level.
- **Sand whirl** (`swirl`, from level 18): the gold spot drifts 0.12 of the ring either way, also while you hold.
- **Frozen nest** (`frost`, from level 28): two releases break the ice, the third throws.
- **Fake nest** (`fake`, from level 42): a second nest that hangs crooked, with buttons and a blue feather in it. It falls apart when the egg lands (a miss) and is not there for the next try. Without a choice the egg aims at the real one. Pressing picks the nest nearer the finger; while holding, sliding toward the other nest switches to it (past half way, so a shaky finger does not flip it), and sliding 180 px down lets go without a throw. On a keyboard LEFT/RIGHT switch and DOWN lets go. The first charges at a fake pair say so.
- **Thundercloud** (`bolt`, from level 50): hangs over a nest and glows for 1.1 s before it strikes. An egg still in that nest loses a miss; it waits longer after a strike.
- **Dark** (`dark`, Magic Forest): the picture is dimmed away from the egg. **Lantern flowers** beside fading nests are open exactly while the nest is there.
- **Wreaths** (`portal`, from level 58): the egg flies in and drops out of another wreath above the next nest; they work like a mushroom, nothing to time.
- **Snowballs** (levels 30, 31) roll off a snowy ledge through the throw. The springs of the Volcano are steam vents.
- **Meadow's obstacles:** a beehive swinging through the throw; mushrooms that fling the egg on to the next nest; honey nests, where the first release only pulls the egg free.
- **Fairness rules** (held by the checker): never two things to wait for at once; no waiting or feather while the nest under you crumbles; a feather hop is plain and still; a choice hop offers two plain nests.
- **Feathers open** some eggs and nests, as a second way to earn them: strawberry 12, watermelon 36, teacup 72, flower crown 108, clockwork 150.
- One free miss per attempt, as in endless; two in most later levels, three in some of the later fights (`misses`). The rewarded second chance is offered after a lost level. After 3 lost tries at a level the ring slows and the gold zone widens a little, Pinch slows down, ice holds more, lulls and moon nests last longer, without saying so.
- The **level path** screen (one world a page) replaces the map tile; the worlds map is reached from it.
- Save: `jm` (feathers per level, bit mask 1/2/4) and `jf` (level, failed tries). Older saves load unchanged.
- `node tools/check-levels.mjs` checks every throw can be landed, the feather can be caught and the fairness rules hold, and ranks difficulty (timing hazards need a playthrough). Run it after editing levels. `node tools/win-rates.mjs` has simulated players of four kinds play the real game and gives a first-try win rate per level.
- Art (optional): feathers, level stones and home flag, prompt in `CODEX-JOURNEY-PROMPT.md`; Pinch and the Meadow obstacles, prompt in `CODEX-CHALLENGE-PROMPT.md` (all painted; `tools/make-art.py` lines up Pinch's four frames on his basket and splits the mushrooms at the dent, so the egg sits in it).

## Worlds, stages and difficulty (always fair)
A run is a chain of stages of 6 landed nests, and each stage is a world with its own sky, egg shell, nests, perch, particles, landing sound and creature (`utils/Worlds.js`). Order: Meadow, Waterfall, Desert, Ice Land, Volcano, Autumn, Storm, Magic Forest, then round again. The daily run starts at a different world each day. Difficulty follows nests landed, never the world or the score.
| From | New |
|---|---|
| Stage 1 | the toss itself (golden eggs from nest 3, choice nests from nest 6) |
| Stage 2 (nest 7) | moving nests |
| Stage 3 (nest 13) | the world's creature |
| Stage 4 (nest 19) | wind |
| Stage 5 (nest 25) | crumbling nests (never together with a creature) |

The first throw in each new world is an easy one: wide, still, no wind, creature or cracks. The stage's new thing comes on the throw after it.

Creatures behave in three ways (`objects/Threat.js`): **flies across** (owl, vulture, crow, storm cloud, bat; with a `_flap` picture beside it, it swaps the two wing poses), **leaps from below** with a warning glow (fish, fire sprite), **drops from above** after shaking (icicle; only the falling one hurts). A hit drops the egg back to its own nest. Before nest 12 the creature only passes by in the background.

## Eggs
Entering a world flips the egg into that world's shell and unlocks it. The Eggs screen picks: Auto (follows the world), the cream egg in any colour earned, any unlocked world egg or patterned egg; its NESTS tab picks the nest design. The golden egg has a gold glow. The Map screen shows the worlds reached; the results say how far the next one was.

## Screens
`Home` (PLAY, daily card, today's goals, tiles for Birds, Eggs, Levels and Story) · `Storybook` · `Birds` · `Eggs` · `Map` · `Daily` · `Climb` (the Endless page: rank, missions, starting world out of those reached in an endless run, FLY) · results after a run (score, next bird, today's goals or in Endless the rank's missions, FLY AGAIN, second chance, HOME, daily/endless). A bird, egg or nest earned during a run gets a full-screen card before the results. Every menu screen has a back button; Esc goes back; arrows and Enter reach every button. A screen is left only once, so a key and a tap in the same instant cannot start two things. Panels, buttons, icons, backdrops and the map frames are painted pieces cut to size (`utils/Ui.js`); each has a drawn stand-in.

## Screen shapes
The play column is always 720x1280, so throws and difficulty are the same everywhere. The view grows around it (`utils/Layout.js`): sideways on wide screens (up to 32:9), upwards on tall ones (down to 9:32), and follows resizing and rotation without restarting. With room at the sides, two pillars frame the column and hold the perches (`objects/Backdrop.js`); from about 4:3 the score, goals and bird progress move into side panels, and the menu screens and results spread into two columns. Painted wide skies (`bgw_<world>`) and pillars (`pillar_<world>`) are used when present.

Keyboard: hold Space to charge, Left/Right pick a choice nest, Esc pauses, Enter resumes; arrows move between buttons with a visible ring; D daily run, E change egg. Hints say "click" or "tap" to match what is being used.

## Bird collection
13 birds. Nests landed across all runs hatch eight of them (15, 30, 50, 75, 105, 230, 360, 450); the five friends are yours once their stolen egg is home (levels 4, 12, 28, 44, 60). A save from before the friends keeps those it had by nest count then (Robin 5, Puffin 140, Kingfisher 180, Jay 290; stored as `kf`). Shown on the Birds screen, four to a row (silhouettes until hatched; a friend not yet freed behind bars, with the world it waits in), and on the results ("NEXT BIRD IN n NESTS"). An owned bird can be chosen there as a companion that perches by your nest.

## Daily goals
Three goals a day, the same for everyone (seeded by the date): perfect tosses, nests, stage, score, combo, getting past the owl. Each finished goal adds 3 nests toward the next bird. Shown on Home, the Daily screen and the results; `utils/Goals.js`.

## Painted art (optional)
`assets/manifest.json` lists the pictures that exist; `BootScene` loads them under the same texture keys as the drawn stand-ins, so any missing picture falls back to procedural art. Sources go in `art-src/`, `tools/make-art.py` converts them, prompts are in `CODEX-ART-PROMPT.md`, `CODEX-WORLDS-PROMPT.md` and `CODEX-PARTS-2-3-PROMPT.md`. Pictures marked `lazy` load after the game is playable; those also marked `over` (the thieves of the later worlds) are then painted over their drawn stand-ins, which must have the same size.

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
- **Saves** (`src/utils/SaveStore.js`): `{v:2,best,daily:{d,b},streak:{l,n},skin,nests,goals:{d,p},worlds,egg,bird,nest,seen:{b,e,n},wn,gd,sb}` (a few hundred bytes, limit 3 MiB; v1 saves load unchanged) via `saveData` is the sole save mechanism inside Playables. `saveData` is never called before `loadData` has *succeeded*; boot waits at most 1.5 s for it and a late result is merged (max for scores, newer wins for daily/streak) into the live values, with retries on failure. Saves are debounced (1.5 s) on new bests and flushed on game over and on `onPause`. Any earlier save format (bare number, `{best}`, garbage) loads without error. `localStorage` is used only as a dev fallback outside YouTube.
- **Scores:** `sendScore` is sent only after a save is confirmed and always equals the saved best.
- **Size:** the whole game is 16 MB (limit 250 MB): pictures 14.1 MB (WebP, each squeezed as far as it still looks the same, `tools/squeeze.py`), Phaser 1.2 MB (the one file over the 512 KiB *SHOULD*, unavoidable without a custom Phaser build), code 0.5 MB, font 30 KB. A phone needs about 2.6 MB before the first throw (0.75 MB of it pictures); the rest loads quietly while playing, and the wide pictures (2.9 MB) never on a phone. All audio is made in code.
- **Closed ecosystem:** no analytics, no external links, no purchases. Baloo 2 font (`vendor/Baloo2.woff2`) and Phaser (`vendor/phaser.min.js`) are both vendored locally. The only external fetch is the required `https://www.youtube.com/game_api/v1` SDK script.
- **Loading:** `firstFrameReady()` is sent once the "Loading…" frame has actually rendered; `gameReady()` only when the menu is interactable (and never before `firstFrameReady`).
- **UI:** 9:16 canvas FIT-scaled (letterboxes cleanly on 16:9/1:1), no scrollbars, pause target 100px (≥48dp at half scale) with enabled/hover/pressed styles, explicit RESUME button on the pause overlay, HUD contrast > 4.5:1, keyboard: SPACE = throw, ←/→ = pick nest, ESC = pause/resume/close (key-repeat ignored, never `preventDefault`), ENTER = restart. Game-over taps are ignored for the first 400 ms so an in-flight tap can't skip the result.
- **Errors:** window `error` / `unhandledrejection` → `ytgame.health.logError()` (rate-limited).

```
src/
  main.js
  scenes/  Boot · Menu · Birds · Eggs · Map · Daily (on ScreenScene) · Game · UI · Lazy
  objects/ Egg · Nest · Threat · Backdrop
  managers/ AudioManager · DifficultyManager
  utils/   Constants · SaveStore · YTSdk · Ui · Eggs · Designs · Button · Run
```

## Monetization (Playables ads)
No levels — the endless loop maximizes natural breakpoints and "one more run" sessions.
- **Pre-roll**: automatic, handled by YouTube.
- **Rewarded — "Second Chance"** (`fledge-second-chance-v1`): once per run at game over, revives on the last nest with score kept, combo reset. Highest-intent placement in the genre.
- **Interstitial**: on leaving the results (FLY AGAIN or HOME) after every 3rd game over (counted since the last ad shown), ≥60s apart, never in a player's first 2 minutes, never right after a new best, never mid-gameplay, no pre-ad timers (per policy).
- All ad calls gate on `ytgame.ads` availability with graceful fallbacks; the revive button only renders where ads are supported. Declining is always one tap away; nothing is gated behind an ad.
- **Ad lifecycle:** an ad request resolves only when the ad is over, so the game stays frozen for the *whole* ad (no blanket timeout). A request is abandoned early only if the SDK never paused the game for it (8 s), with a 3-minute hard ceiling. After the ad the game waits up to 3 s for the SDK's own `onResume`; only if that never arrives does it run the same resume path itself, so it can't be left frozen.

## Roadmap (post-v1)
Branch blockers, rain squalls (visibility), butterflies (bonus pickups), achievements ("10 perfects in a row", "ride the wind"), haptics on mobile, color-blind-safe wind telegraphs, reduced-motion toggle.
