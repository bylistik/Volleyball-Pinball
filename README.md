# Volleyball Pinball

A mobile-first anime volleyball pinball arcade game starring Lera and Nika.

## Playstyles

- **Lera #11 — Middle blocker / Attack:** stronger attack-target rebounds, attack-oriented flipper power, iron-block scoring and the Power Spike special.
- **Nika — Libero / Defense:** stronger defensive-target rebounds, more power from flipper control, and one automatic Libero Rescue per ball when the charge threshold is met.
- Character selection changes the rules and scoring incentives, not just the color palette.

## Current playable systems

- Canvas-based pinball table with side rails, bumpers, a reactive volleyball net and an orbit ramp.
- Segment-based flipper collision with separate left/right controls.
- Three-target combo chain, rally multiplier and special meter.
- Manually activated character ultimate when the meter reaches 100%.
- Nika's one-use clutch rescue, rechargeable by her special.
- Personal-best score saved locally in the browser.
- Procedural particle bursts, ball trails, arena glow and synthesized arcade sound effects.
- Responsive portrait-first layout with keyboard and touch controls.

## Controls

| Action | Mobile | Keyboard |
|---|---|---|
| Left flipper | LEFT button | A / ← |
| Right flipper | RIGHT button | D / → |
| Serve / next ball | SERVE button | Space |
| Character special | USE SPECIAL | E |

## Run locally

```bash
npm install
npm run dev
```

## Build

```bash
npm run build
```

## Development roadmap

1. Tune and validate the physics across mobile and desktop.
2. Add bespoke high-resolution character and arena art assets.
3. Expand arena-specific hazards, bonus routes and mission objectives.
4. Add career progression, unlocks, records and save slots.
5. Polish animation, sound mix, accessibility and performance.

The current branch contains the playable arcade foundation; the full career and final art production are still in development.
