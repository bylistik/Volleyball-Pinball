# Volleyball Pinball — consolidated production audit

Updated: 2026-12-18

This audit separates implemented work from work that still needs production assets, engineering or physical-device verification. A successful CI build is not visual sign-off.

## Completed in the current release batch

- Consolidated repeated late-stage cabinet and mobile overrides into one unified production finish block; the base component stylesheet remains intact.
- Added Russian document locale and app/share metadata (some in-game event callouts remain intentionally branded in English).
- Persisted the selected player (Lera #11 / Nika #14) and selected mode (Arcade / Career) across visits.
- Added all eight character pose PNGs to the service-worker core cache so the illustrated players remain available after an initial online visit.
- Extended release smoke tests to verify Russian locale, saved selections and offline character-pose caching.
- Preserved the existing Canvas game, collision model, character art files and gameplay controls.

## Remaining production work — in dependency order

### 1. Final character art
- Replace temporary/placeholder character illustrations with approved, high-resolution Lera and Nika artwork based on the supplied references.
- Create consistent front / three-quarter / back character sheets and transparent full-body assets.
- Verify Lera #11 and Nika #14 on every portrait, pose, uniform and results screen.
- Keep the existing PNG pose pipeline; do not call rough raster stand-ins finished models.
- Add additional idle/blink/hair motion only after approved source art exists.

### 2. Premium cabinet and arena art
- Replace the current stylized arena base with a professionally authored high-resolution indoor volleyball arena and cabinet illustration.
- Produce matching material-quality assets for wood, chrome, backglass, side rails, apron, target bank, bumpers, flippers, slingshots and wireform ramp.
- Keep the playfield layered: background, hardware, characters, ball, particles and foreground.
- Align every visible rail, ramp, target and flipper exactly with its collision geometry.
- Preserve the live Canvas rendering; never flatten gameplay into a static screenshot.
- Check every asset at native mobile size and high-DPI desktop size.

### 3. Pinball physics and table completeness
- Audit every collision surface against its visible counterpart.
- Finish physically consistent flipper angular/tangential response and verify mirrored pivots.
- Review bumper and slingshot impulses, rail rebounds, ramp entry/exit sensors and drain behavior.
- Add missing pinball systems where they improve the table: inlanes/outlanes, rollover switches and a clearly explained ball-save rule.
- Add a developer-only collision/debug overlay for hitboxes, velocity, sensors and ball state.
- Test ball traps, high-speed tunneling, bumper overlaps, flipper gap, ramp transitions, resize and restart edge cases.
- Tune launch reproducibility, difficulty and scoring so no switch can be farmed.

### 4. Gameplay loop and progression
- Make the first-launch tutorial unmissable and explain serve/plunger, both flippers and special.
- Refine career stages with distinct objectives, stage-completion presentation and meaningful unlocks.
- Add clear results and restart flow, plus a visible indication of remaining ball-save/rescue availability.
- Balance Lera's attack specialty and Nika's libero rescue without bypassing the core pinball physics.
- Add cosmetics only after the core match and progression are stable.

### 5. Audio and feedback
- Add distinct original/licensed-safe sounds for plunger, flipper, bumper, target, ramp, score and match result.
- Verify volume/mute persistence and AudioContext recovery after tab suspension.
- Keep reduced-motion mode effective across all new effects.

### 6. Interface, accessibility and localization
- Choose one product language for all visible copy and remove accidental Russian/English mixing.
- Review menu, character selection, HUD, pause, help, settings and results as one visual system.
- Check text hierarchy, contrast, safe-area spacing, focus states and screen-reader labels.
- Ensure all touch controls have clear pressed/disabled/ready states and adequate hit areas.
- Keep the playfield unobstructed on narrow phones.

### 7. Device and release QA
- Manually test current iPhone Safari and Android Chrome: start, launch hold/release, both flippers, special, pause/resume, background/foreground, game over/restart and settings.
- Verify portrait and landscape behavior, safe areas, 60fps target, touch latency, memory use and no horizontal overflow.
- Check console errors, all asset requests, offline revisit and stale service-worker recovery.
- Confirm the deployed Pages commit SHA matches the tested source.
- Do not mark the game fully released until device QA and final visual sign-off are complete.

## Acceptance gate

The project is a playable release candidate, not a finished premium production build, until all sections above are completed and the device/visual checks pass. Automated build and unit tests cannot verify likeness quality, arena art quality, touch feel or real-device layout.


## Coordinated production batch — 2026-12-18

### Completed in this batch
- Consolidated duplicated late-stage cabinet and mobile CSS overrides into one unified finish block while preserving the original component styling.
- Preserved the portrait 420:720 playfield ratio in match mode and retained safe-area spacing.
- Persisted the Arcade/Career choice when the in-game career toggle is used, not only when choosing a mode from the start menu.
- Corrected the README physics rate to the actual 240 Hz fixed-step simulation.
- Clarified production status so the playable build is not misrepresented as final HD artwork or a fully released product.

### Still required for the full production brief
- Author and integrate the final high-resolution arena background and matched raster component artwork.
- Replace temporary/stand-in Lera and Nika art with approved final illustrations and consistent pose sets.
- Complete a full collision-to-art alignment audit and edge-case physics pass.
- Finish the visual design of menu, HUD, pause, help, results and career presentation as one system.
- Complete manual iPhone Safari and Android Chrome testing, then verify the exact deployed commit.

### Release gate
A successful automated build is necessary but does not prove art quality, likeness approval, mobile touch feel or real-device compatibility. Keep these items open until individually verified.


## Physics hardening batch — 2026-12-18

- Fixed the release-smoke cache assertions to follow the actual service-worker cache version; the stale v37 expectations were causing CI to fail after the v38 target-bank patch.
- Slingshot rubber now remains a physical collision surface during its score cooldown. Cooldown suppresses repeat rewards only; it no longer lets the ball ghost through the rubber.
- Removed the arbitrary 4% post-impact velocity multiplier from slingshots. The rebound now comes from the contact-normal impulse itself.
- Flipper hit cooldown now suppresses repeat scoring without disabling the flipper's physical surface. Angular surface velocity and moving-bat collision response remain active.
- Bumped the offline shell cache to v39 so clients receive the updated physics build.
- Added release-smoke assertions for the slingshot and flipper cooldown behavior.

The visual arena, final character art, and physical-device QA remain open release gates; this batch does not mark them complete.


## Live backglass and playfield telemetry — 2026-12-18

- Rebuilt the live backglass into three visual zones: Lera identity wing, central score/telemetry panel, and Nika identity wing.
- Replaced the plain score string with six independently framed illuminated score windows.
- Added a live rally multiplier readout and three remaining-ball lamps alongside the ball counter.
- Added individual illuminated switch inserts beneath the ACE / BLOCK / DIG target bank; insert state follows the target's active score lockout.
- All indicators are drawn live in Canvas 2D; the ball, targets, net, bumpers, flippers and plunger remain separate interactive render/collision systems.
- Bumped the service-worker cache to v40 and added smoke assertions for the new telemetry.

This is a visual hierarchy and readability pass, not the final HD arena/character-art replacement. Final art and real-device sign-off remain open.


## Premium court-surface rendering pass — 2026-12-18

- Added a dedicated Canvas 2D court-surface layer beneath all active game hardware.
- Built a dark mahogany cabinet apron with beveled lacquer, fine deterministic wood-grain strokes, double chrome pinstripes and four corner fasteners.
- Added low-contrast court boundary/service markings and restrained magenta/cyan lacquer pools for the attack and libero halves.
- Kept all gameplay objects independent: athlete poses, net, target bank, bumpers, orbit wireform, slingshots, flippers, plunger and volleyball are still rendered as separate live systems.
- No SVG assets or SVG render path introduced.
- Bumped offline cache to v41 and added a smoke test for layer ordering and live-object separation.

The current art pass improves material layering and visual hierarchy but does not replace the remaining need for approved final character sheets and a fully authored high-resolution arena asset.


## Athlete-stage integration and flipper contact correction — 2026-12-18

- Added recessed side bays around Lera and Nika with vertical architectural light blades, restrained overhead beams and contact shadows to visually seat the transparent character art into the cabinet rather than leave it floating.
- Kept both athlete bays within their outer lanes; the central ball corridor and live playfield hardware remain unobstructed.
- Corrected flipper cooldown semantics: the paddle remains a physical moving collision surface during score cooldown; only repeat score/energy awards are throttled.
- Added regression assertions for stage integration and the separation between physical flipper response and award cooldown.
- Bumped the offline cache to v42.

Final character likeness artwork and the high-resolution arena replacement remain open production gates.


## Mobile gesture scope correction — 2026-12-18

- Restricted the iOS double-tap zoom guard to touches originating inside the game cabinet.
- Restricted pinch-zoom suppression to multi-touch gestures originating inside the cabinet; the start menu and settings remain normal browser content.
- Added release-smoke checks for both scoped gesture paths and advanced the offline cache to v43.
