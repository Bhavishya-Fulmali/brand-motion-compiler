# Claude Skill — Northstar Field Notes Locked Motion Language

Use this file as a project skill or paste it into the system/project instructions.
It is a binding implementation contract, not a mood board.

## Non-negotiable directive

For every UI, prototype, or video edit in **Northstar Field Notes**, use ONLY the motion tokens below. Import the generated presets rather than retyping values. Treat this package as locked: if a requested behavior cannot be expressed with it, explain the conflict and request a recompile instead of inventing a new easing or spring.

**Banned:** generic `ease`, `ease-in-out`, default/unmodified springs, sliding panels from screen edges, uniform stagger delays, perpetual floating decoration, and stacked camera rigs. A masked reveal may use its specified local transform; that is not permission to slide an entire panel.

## Locked easing curves

- `primary`: `cubic-bezier(0.2192, 0.8496, 0.2536, 1.12)` — CSS `--ease-brand-primary`; JS `brandEase` for primary.
- `exit`: `cubic-bezier(0.694, 0, 0.8136, 0.2664)` — CSS `--ease-brand-exit`; JS `brandEase` for primary.
- `linear`: `cubic-bezier(0, 0, 1, 1)` — CSS `--ease-brand-linear`; JS `brandEase` for primary.

## Locked durations

- `micro`: **90 ms** (`--duration-micro`).
- `exit`: **234 ms** (`--duration-exit`).
- `standard`: **344 ms** (`--duration-standard`).
- `expressive`: **568 ms** (`--duration-expressive`).
- `camera`: **804 ms** (`--duration-camera`).
- `beat`: **536 ms** (`--duration-beat`).

## Locked physical response

Use `type: 'spring', stiffness: 210, damping: 24, mass: 0.9, restDelta: 0.001` for direct manipulation only. The measured underdamped response settles in 575 ms with 0.004 overshoot. Do not substitute Framer Motion defaults.

## Typography-derived stagger

Base: **29 ms**, direction: **reading-order**. Use `createStagger(level)` where possible. Level delays:

- `display`: 55 ms
- `heading`: 45 ms
- `title`: 38 ms
- `body`: 29 ms
- `caption`: 22 ms

Never replace these with one delay copied across every level.

## Transition grammar

| Situation | Required behavior | Timing |
|---|---|---|
| new content enters the reading flow | `masked-reveal` | 344 ms / primary |
| content leaves before the next state | `collapse-to-origin` | 234 ms / exit |
| a panel or route changes context | `clip-wipe` | 568 ms / primary |
| an object responds to drag or direct manipulation | `brand-spring` | locked brand spring |
| prefers-reduced-motion is reduce | `opacity-only` | 90 ms / linear |

## Camera rig

Use **one `dolly-zoom`** per narrative beat. Intensity `0.45`, parallax `0.3`, snap-pan limit `18°`, duration `804 ms`, easing `primary`. Scale runs from `1.036` to `0.9842` with maximum translation `1.08%`. Preserve the subject focal point. Never combine this with another rig.

## Accessibility and delivery

When reduced motion is requested, use `opacity-only` only: no transforms, camera movement, parallax, or stagger. Preserve immediate state comprehension and focus order. Use `useReducedMotion()` in Framer Motion and the generated CSS media query elsewhere.

Before delivering code, verify: (1) every duration/easing resolves to a generated token, (2) panels clip rather than slide from screen edges, (3) typography stagger uses its level, (4) direct manipulation uses the exact spring, (5) reduced motion is implemented, and (6) no default `transition: true` or unnamed animation values remain.

Source fingerprints: tokens `fnv1a:63970543`; brief `fnv1a:52f204de`. Re-run the compiler when either source changes.
