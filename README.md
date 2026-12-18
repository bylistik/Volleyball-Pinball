# Volleyball Pinball

A mobile-first anime volleyball pinball arcade game starring Lera (#11) and Nika (#14).

## Playstyles

- **Lera #11 — Middle blocker / Attack:** attack-target scoring, stronger attack rebounds and the Power Spike special.
- **Nika #14 — Libero / Defense:** defensive-target scoring, stronger control play and one automatic Libero Rescue per ball.
- Character selection changes scoring and playstyle incentives, not just the color palette.

## Current playable systems

- Portrait-first Canvas 2D pinball table with a dedicated shooter lane and spring plunger.
- Hold-to-charge, release-to-launch serve mechanic.
- Two pivot-mounted flippers with segment collision and angular surface-velocity transfer; collision remains active during hit-score cooldown.
- Fixed-step 240 Hz physics simulation for more consistent collisions across refresh rates.
- Five pop-bumper assemblies with individual lockout timers and character-specific scoring.
- Layered backglass with six segmented score windows, live rally multiplier and remaining-ball lamps.
- Live Canvas court-surface finish with lacquered wood grain, chrome perimeter pinstripes, corner fasteners and restrained attack/defense enamel lighting.
- Individual illuminated switch inserts for ACE / BLOCK / DIG target-bank status.
- Three stand-up targets in a scoring bank with hit animation, independent 0/3 progress lamps and a bank-completion bonus.
- Functional triangular slingshots with matching rubber assemblies; rubber stays physically solid during score cooldown.
- Side rails, reactive volleyball net, orbit route, drain and three-ball match loop.
- Rally multiplier, target-bank bonus, special meter and character abilities.
- Nika's one-use clutch rescue per ball, rechargeable by her special.
- Personal-best score, sound preference and career unlock progress saved locally.
- Five-stage career mode with score targets, stand-up target-bank objectives and persistent stage unlocks.
- Illustrated Lera #11 and Nika #14 portraits integrated into player selection and the animated backglass.
- Installable progressive web app shell with app icon, portrait orientation and an offline cache for the core game shell.
- Procedural impact particles, rolling volleyball rotation, ball trail and synthesized arcade effects.
- Master volume slider, mute persistence and reduced-motion mode.
- Automatic pause when the browser tab is hidden, plus keyboard pause shortcut (P).
- Safe local persistence: blocked or malformed browser storage falls back without preventing the game from loading.
- Deterministic unit tests for segment geometry, collision normals, restitution, speed limiting and storage failures.
- Responsive touch and keyboard controls.
- Pause/resume without resetting the current ball or score.
- The deployment workflow runs the same automated release tests as CI before publishing the Pages artifact.

## Controls

| Action | Mobile | Keyboard |
|---|---|---|
| Left flipper | Hold LEFT | A / ← |
| Right flipper | Hold RIGHT | D / → |
| Charge and launch | Hold SERVE, then release | Hold Space, then release |
| Character special | USE SPECIAL | E |
| Pause / resume | PAUSE MATCH | — |

Start a match first. After the start screen closes, hold SERVE/Space to pull the spring plunger; release it to launch. Each subsequent ball uses the same launcher.

## Install on mobile

Open the published game in a supported mobile browser and use the browser's Add to Home Screen / Install option. The app manifest requests a portrait standalone layout. The service worker caches the core shell and game art; the first visit still requires an internet connection to load the initial build.

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm test
npm run build
```

## Production roadmap

See [docs/PRODUCTION_ROADMAP.md](docs/PRODUCTION_ROADMAP.md) for the full production plan, art direction, QA checklist and completion criteria.

## Production status

The current source is a feature-rich playable prototype / supervised preview, not the finished premium art release. The complete arena background, matched component sprite set and approved final character illustrations remain production deliverables. The current table is layered Canvas 2D with raster assets; it is not a photorealistic 3D cabinet. Manual iPhone Safari and Android Chrome sign-off remains outstanding.

## Release readiness

The production build and automated release checks pass on the current main branch. GitHub Pages deployment is handled by Actions. The game is ready for a supervised public preview; final device-specific sign-off still requires a real iPhone Safari and Android Chrome play session. Do not treat automated browser-independent tests as proof of device QA. Character art is currently high-resolution raster PNG illustrations (not rigged 2D/3D animation), and the playfield is a layered Canvas scene using PNG artwork rather than a photorealistic 3D cabinet. Physics helper and storage tests run in CI; final device-level playtesting and visual sign-off are still required before calling the game fully released.


### Latest coordinated polish
- Lera and Nika now sit inside recessed, individually lit athlete bays with ground-contact shadows; the center ball lane remains unobstructed.
- Flipper score cooldown no longer disables the paddle's physical collision response.
- Offline shell cache advanced to v42.

- iOS double-tap zoom and pinch suppression are now scoped strictly to the game cabinet; menus and settings retain normal page gestures.
- Service-worker shell cache advanced to v43.
