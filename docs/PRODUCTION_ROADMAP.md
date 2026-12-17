# VOLLEYBALL PINBALL — Production Roadmap

## Product direction

Build a polished, mobile-first anime volleyball pinball game. The **gameplay foundation must remain a recognizable physical pinball machine**: two pivoting flippers, a plunger/serve launcher, slingshots, pop bumpers, metal guide rails, orbit/loop ramps, inlanes/outlanes, rollover targets, drain and ball-save behavior. Volleyball is the theme, not a replacement for pinball rules.

Visual target: premium arcade cabinet, cinematic indoor volleyball arena, warm lacquered court wood, chrome rails, cyan/blue and magenta lighting, detailed volleyball hardware, coherent anime character art. Do not use a flattened concept screenshot as the live game background: all ball, flipper, target, bumper, light and score interactions must remain independently rendered and functional.

## Character art bible

### Nika — player 2 / jersey 14
The user explicitly identified Nika as the person on the **right side of the second supplied photo** and the subject of the first close-up photo. Use those supplied images as the visual reference when producing the anime character asset. Reference traits to preserve: straight light ash-brown / light brown hair, long fringe swept diagonally across the forehead and partly over one eye, light grey/hazel eyes, noticeable upper eyeliner/lashes, soft oval face, small straight nose, natural full lips, calm slightly serious expression. Her hair falls around the shoulders and over the chest in the close-up; keep the silhouette recognizably long and straight rather than converting it to a short bob or dark purple hair. Translate to anime illustration, not photorealism. Keep the face respectful and age-appropriate.

Nika's fixed jersey number is **14** everywhere: character card, shirt front/back, HUD, portraits, unlocks and results. Defensive/libero playstyle. Keep the shared team uniform language; use cool cyan/blue with restrained violet accents. Do not invent additional personal traits or accessories absent from references.

### Lera — player 1 / jersey 11
Use the existing Lera design/reference from the project. Preserve auburn/red hair, freckles where present in the approved design, and jersey number **11**. Attacking / blocker playstyle. Keep her distinct from Nika in face, hair silhouette and accent lighting.

### Character asset deliverables
- High-resolution portrait art for selection cards and backglass.
- Full-body transparent character illustrations for game intro, match results and cabinet side art.
- Separate clean head/face crops for HUD.
- Optional layered/sprite assets for subtle idle motion (hair, blink, jersey accents); never fake 3D models if only 2D art exists.
- A single source-of-truth character sheet per player with front/3/4/back views, uniform numbers and palette.
- Character images should have clean transparent edges, no baked text, no watermark, no background unless the asset explicitly is a background.

## Visual production plan

1. **Art direction and asset inventory**
   - Inventory all current raster artwork and code-drawn assets.
   - Remove temporary silhouette CSS and duplicated CSS overrides.
   - Establish shared palette, lighting, line weight, material and camera rules.
   - Maintain a clean separation between static artwork and interactive game geometry.

2. **Cabinet / playfield**
   - Create a polished cabinet frame and perspective-consistent playfield background.
   - Layer the art: stadium/backglass, wood playfield, court lines, bumpers, ramps/rails, lights, flippers, ball, particles, foreground apron.
   - Ensure artwork positions match physics coordinates; no decorative rail that visually disagrees with collision geometry.
   - Add animated LEDs, subtle stadium light sweeps, score marquee, target lamps and ramp indicators.
   - Add multiple arena skins only after the base table is visually and mechanically stable.

3. **True pinball components**
   - Two broad, rounded pinball flipper bats on visible pivot mounts. Rest and raised angles must be mirrored correctly.
   - Use a consistent rigid-body/segment collision model, including moving surface velocity so a rising flipper actually transfers energy.
   - Add a proper plunger/serve launcher lane and release action.
   - Add pop bumpers with cap, skirt, ring, spring flash and kick impulse.
   - Add slingshot assemblies with rubber edges and triangular kick surfaces.
   - Add wireform/orbit ramps with entry/exit sensors and a visible ball path.
   - Add inlanes/outlanes, rollover switches, stand-up targets and drain.
   - Add ball save, multiball only if designed and tested, tilt/nudge only as an optional mechanic with a fair mobile control.
   - Every visual component must have a matching collision or trigger, unless explicitly decorative.

4. **Physics and fairness**
   - Use fixed/sub-stepped physics to avoid tunneling at high ball speeds.
   - Add gravity, controlled damping, restitution, friction and speed caps.
   - Make collision response depend on contact normal and flipper angular/tangential velocity; avoid arbitrary hard-coded velocity changes at impact.
   - Prevent score farming with switch cooldowns and edge-triggered events.
   - Keep ball launch reproducible enough for balancing.
   - Add debug toggle for collision shapes, velocity vectors, sensors and ball state.
   - Test edge cases: ball trapped between bumpers, rail corners, flipper gap, ramp transitions, page resize, tab background/resume, ball loss and game restart.

5. **Volleyball identity and scoring**
   - Custom volleyball with accurate panel seams and visible rotation.
   - Ball trail only during fast motion; impact flash and subtle spin.
   - Target names and scoring communicate volleyball actions (ACE, BLOCK, DIG, SPIKE, RALLY) while retaining pinball-style switch scoring.
   - Combo rules, rally multiplier, skill shot, target bank and orbit award.
   - Character abilities must be balanced and readable: Lera's attack/block specialty; Nika's libero/defensive save specialty. No ability should secretly bypass core pinball physics.

6. **UI / UX**
   - Clear title, player selection, match start, instructions, in-game score, ball count, best score, power meter, pause and game-over screens.
   - Explain the launcher and both flippers before first play.
   - Show left/right touch controls with clear pressed feedback; support keyboard.
   - Avoid clutter over the playfield. HUD must be readable on narrow phones.
   - Add reduced-motion option, sound toggle and mute persistence.
   - Localize visible UI consistently (choose English or Russian as product default, avoid accidental mixed language).
   - Ensure buttons have accessible labels and visible focus.

7. **Audio and feedback**
   - Distinct soft mechanical clicks, bumper knocks, flipper snap, ramp roll, target chime and score callouts.
   - Original short synthesized or licensed-safe audio only; no copyrighted commercial tracks.
   - Volume control and mute persistence.
   - Respect browser audio gesture restrictions and recover AudioContext after tab suspension.

8. **Mobile / browser compatibility**
   - Responsive layout for iPhone Safari, Android Chrome and desktop.
   - Prevent accidental zoom/text selection only on game controls; don't block normal page accessibility or scrolling unnecessarily.
   - Correct pointer/touch capture and release even if finger leaves the button.
   - Support landscape and portrait gracefully; choose a deliberate table scaling policy.
   - Respect safe areas and device pixel ratio without excessive GPU use.
   - Test touch latency, 60fps target, low-memory behavior and tab visibility.

9. **Persistence and progression**
   - Persist best score, settings and unlocked cosmetics safely in localStorage with versioned schema and fallbacks.
   - Add career mode only after core single-table loop is reliable: themed stages, score goals, target goals, ball limits and unlocks.
   - Cosmetics are equippable and removable; purchases must never permanently lock an item on the character.
   - No pay-to-win mechanics.

10. **Quality assurance / release**
    - Run TypeScript build after every code batch.
    - Add unit tests for physics helpers and deterministic collision cases.
    - Add browser smoke test for start, serve, flippers, pause/resume, game over, restart and persistence.
    - Check console errors, missing assets, broken image URLs and layout overflow.
    - Validate deployed GitHub Pages build and actual commit SHA, not merely a queued workflow.
    - Keep a known-good release commit and avoid overwriting it with unverified changes.
    - Add README with controls, gameplay rules, development commands and asset credits.

## Release candidate implementation

- Extracted reusable collision geometry and speed-governor math into `src/physics-core.mjs`; deterministic Node tests cover segment projection, collision normals, restitution and speed limiting.
- Added safe local-storage adapters so blocked or malformed browser storage does not prevent game startup; tests cover both normal and blocked storage.
- Added CI execution of the physics/storage/release-smoke test suite before the TypeScript/Vite build.
- Added master volume and reduced-motion controls with persisted preferences; reduced-motion mode lowers particle density.
- Added keyboard pause (`P`) and automatic pause when the browser tab is hidden.
- Fixed all game art URLs to be relative so GitHub Pages deployments under a repository subpath can load assets.
- Corrected orbit transit to follow the exact visible Bezier wireform and exit at its drawn endpoint.
- Hardened service-worker cache versioning and limited offline fallback to navigation requests.
- Added release smoke tests for manifest, relative asset URLs, service worker behavior and accessibility controls.

## Release candidate implementation

- Character selection now displays the illustrated Lera and Nika PNG portraits; both are also rendered into the table backglass with their jersey numbers.
- Added a five-stage career mode with score and target-bank objectives; unlocked stages persist locally.
- Added a PWA manifest, PNG app icon and service worker with a cache-first core shell / network fallback for built assets.
- Added a compact career objective panel and active-state control.
- The career system currently validates a stage at match end using total score and completed target banks; per-level narrative scenes, rewards and cloud sync remain future work.

## Latest implementation notes

- The target-bank progress HUD now tracks only the three stand-up targets; bumper combo scoring has its own independent counter.
- Orbit ramp now requires a genuine upward-moving entry and animates the ball along the visible wireform before ejecting it back into the playfield; it no longer teleports the ball instantly.
- Added a global ball speed governor to keep high-energy shots controllable and reduce tunnelling risk.
- Match-over screen now reports the final score, disables pause, and resets correctly when a new match starts.
- Added a pause/resume state that freezes the simulation without resetting the current ball or score.
- Pause state clears held controls so flippers/plunger cannot remain stuck after opening the overlay.
- The build and Pages deployment were last verified successfully at commit `69e564fd`. Career, PWA and character-art integration commits are awaiting their own CI and deployment checks.
- Current character cards use the illustrated PNG assets, including Nika's corrected ash-brown hair silhouette and fixed jersey 14. They are still 2D illustrations, not rigged models.

## Current repository audit (starting point)

- Stack: Vite + TypeScript + Canvas 2D.
- Main files: `src/pinball.ts`, `src/main.ts`, `src/style.css`.
- Assets: `public/arena-bg.png`, `public/volleyball.png`, `public/lera-portrait.png`, `public/nika-portrait.png`.
- Existing features: score/best score, three balls, bumpers, orbit trigger, net interaction, particle bursts, synthesized tones, two selectable characters, special meter, mobile touch buttons.
- Current implementation is a prototype, not yet a full pinball simulation. The collision/physics currently contain fixed coordinates and hand-authored velocity changes. The flippers are animated around pivots but need physically consistent angular collision response.
- Current arena raster artwork is a stylized base layer. It is not a finished HD illustration. Current character PNGs are simplified raster stand-ins, not approved final likeness models. Nika's latest raster illustration has been adjusted to light brown shoulder-length hair and jersey 14, but must be replaced with a polished anime portrait guided by the supplied reference photos.
- Current CSS contains accumulated overrides from iterative styling; consolidate it before the final visual pass.

## Execution order and acceptance criteria

### Phase A — stabilize
- Consolidate CSS and verify all current selectors.
- Fix Nika's jersey number 14 everywhere.
- Add a debug overlay and deterministic physics test helpers.
- Build and verify Pages deployment.

**Done when:** no build errors, no missing assets, no stale jersey number, restart works and touch controls release reliably.

### Phase B — approved character assets
- Produce Nika's anime model from the supplied two photos, prioritizing the first close-up and confirming the second photo identifies her on the right.
- Produce Lera art from her existing approved reference.
- Create selection card portraits and backglass character composition as separate layers.

**Done when:** Nika's hair, fringe, eyes and face silhouette visibly match the references; number 14 is correct on all assets; Lera remains clearly distinct; assets are clean and usable at high resolution.

### Phase C — premium pinball table
- Replace temporary bumper/rail/flipper rendering with detailed layered components.
- Add proper launcher, inlanes/outlanes, wireform ramp and target bank.
- Align every collision boundary with visible hardware.

**Done when:** screenshot looks like a premium physical pinball machine and each visible part participates in gameplay.

### Phase D — physics
- Refactor to fixed-step/sub-stepped physics.
- Implement angular flipper response and proper bumpers/slingshots/rails/sensors.
- Tune ball speed and difficulty.

**Done when:** repeated playtests are fair, predictable, no ball traps/tunneling, and scoring is based on actual switch hits.

### Phase E — complete game loop
- Refine HUD, pause, help, results, progression and character abilities.
- Add audio feedback, settings persistence and mobile polish.

**Done when:** a new player can understand and complete a match without instructions from the developer.

### Phase F — release quality
- Run build/tests/smoke tests and device layout checks.
- Verify Pages deployment by commit.
- Update README and release notes.

**Done when:** deployed game matches the verified source and has no critical gameplay or visual defects.

## Working rules for autonomous implementation

- Proceed through tasks in dependency order without repeatedly asking the user for routine decisions.
- Use the supplied Nika photos as the authoritative reference; do not ask the user to re-describe her.
- Preserve jersey numbers: Lera 11, Nika 14.
- Never substitute CSS silhouettes or rough geometric stand-ins for final character art and call them finished models.
- Never replace interactive pinball components with a static background image.
- Do not claim a build, deployment, test or visual match succeeded until its actual result is checked.
- If a task genuinely requires a missing source file, account permission, or user-only decision, complete all independent work first and report only that blocker.

## Remaining release sign-off

- [x] CI physics, storage and release-smoke tests pass on commit `999ccf0c`.
- [x] Vite production build passes on commit `999ccf0c`.
- [x] GitHub Pages deployment completed successfully for commit `999ccf0c`.
- [x] Pages deployment workflow now runs the same test suite before publishing, using Node 22.
- [ ] CI and Pages deployment pass again for the final release-hardening commit.
- [ ] Manually test on iPhone Safari and Android Chrome: start, plunger hold/release, both flippers, special, pause/resume, background/foreground, game over/restart, settings and offline revisit.
- [ ] Verify no console errors, missing PNG assets, horizontal overflow or blocked controls.
- [ ] Verify portrait composition and safe-area spacing on narrow and tall screens.
- [ ] Final visual review of Nika #14 and Lera #11 illustrations; confirm they are presented as 2D illustrations, not rigged models.


## Autonomous implementation batch — 2026-12-17

### Implemented in source
- Lera is assigned to the upper attack / block half of the playfield.
- Nika is assigned to the lower receive / libero half.
- Upper attack bumpers are specialist contacts for Lera; lower save bumpers and lower flipper contacts are credited to Nika.
- Both characters have independent reaction meters and role-driven poses.
- Court-side spotlights and engraved role plates visually distinguish the two zones.
- The cabinet and surrounding interface now use a unified chrome / cyan / magenta visual language, including mobile layout refinements.
- Flipper pivots and blade length have been adjusted toward the approved reference geometry.
- Direct touch input on the left and right halves of the playfield is implemented.

### Remaining work — required before claiming reference-level visual completion
1. Replace the current arena background with the approved high-resolution arena artwork, while keeping the ball, targets, bumpers, characters, flippers, net and launcher as separate live layers.
2. Replace / refine every component sprite as one matched art set: chrome cabinet rails, shooter lane, plunger, flippers, bumpers, slingshots, wireform/orbit, target bank, net, drain apron and HUD.
3. Review sprite placement against the new art so visible hardware and collision geometry are aligned.
4. Redraw Lera and Nika as clean, high-resolution transparent character art with separate attack / block / receive poses; preserve their approved face designs and jersey numbers.
5. Verify the complete build and tests on the final source revision, then verify the Pages deployment and perform manual iPhone Safari / Android Chrome checks.

**Release rule:** the current changes are a gameplay / styling foundation, not a finished visual match. Do not mark the arena-art replacement, complete sprite pass, character-art pass or device sign-off as complete until each is actually delivered and verified.


### Follow-up physics hardening — 2026-12-17
- Increased fixed-step collision sampling from 120 Hz to 240 Hz to reduce tunnelling through narrow target faces and rail edges.
- Retained a global 860 px/s speed governor to keep shots controllable and collision sampling effective.
- Added release smoke assertions for the simulation step, speed governor, and Lera/Nika role zones.
- CI physics unit tests have passed for commit `0c87cd662ff4dd59c18edc93623d233489a6db67`; production build is still being checked.
