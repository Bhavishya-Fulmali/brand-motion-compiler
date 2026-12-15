# brand-motion-compiler

**Compile a brand’s design tokens and reference motion metadata into a locked, reusable motion language—for CSS, Framer Motion, and Claude.**

AI coding assistants are remarkably good at layout and remarkably consistent at making motion feel the same: a generic `ease-in-out`, a panel sliding in from the edge, and an untouched spring. `brand-motion-compiler` turns those vague instincts into explicit, reviewable source artifacts. Your tokens and reference brief are the only inputs; the generated curves, physical response, timing, camera rules, and Claude instructions are deterministic and versionable.

- **Zero Python dependencies.** Python 3.9+ and the standard library are enough.
- **Real math, not labels.** Tempo sets durations, type scale weights stagger, and an analytical damped-spring response determines settling and overshoot.
- **Portable output.** CSS custom properties, JavaScript ESM, typed Framer Motion variants, JSON, and a strict Claude Skill.
- **Accessible by contract.** Reduced-motion output disables transforms, staggers, and camera movement.
- **Reproducible.** Canonical SHA-256 source fingerprints make spec drift visible in code review.

## Quickstart

Clone the repository and run the compiler from its root:

```bash
git clone https://github.com/your-org/brand-motion-compiler.git
cd brand-motion-compiler
python3 src/compiler.py \
  --tokens examples/sample-brand/tokens.json \
  --brief examples/sample-brand/reference-brief.json
```

No `pip install`, virtual environment, API key, or video service is needed. The command writes the package to `dist/`:

```text
dist/
├── motion-spec.json             # canonical machine-readable source of truth
├── motion.css                   # canonical CSS custom properties + utilities
├── framer-motion-presets.ts     # typed Framer Motion variants and spring
├── SKILL.md                     # strict Claude Skill / system instruction
├── motion-tokens.css            # requested compatibility name; same CSS
├── motion-presets.js            # dependency-free ESM / Framer Motion presets
└── CLAUDE_SKILL.md              # requested compatibility name; same skill
```

Both naming sets are intentional: the canonical four-file Motion Language Package is accompanied by the three exact CLI artifact names, so existing integrations can use either convention without a lossy conversion.

Choose another output directory or suppress success logs:

```bash
python3 src/compiler.py \
  --tokens path/to/tokens.json \
  --brief path/to/reference-brief.json \
  --out packages/ui/src/motion

python3 src/compiler.py --tokens tokens.json --brief brief.json --quiet
python3 src/compiler.py --version
python3 src/compiler.py --help
```

The CLI exits with `0` on success and `2` for invalid input or I/O errors. Validation messages include the failing JSON path, such as `brief.motion.tempo_bpm must be between 30 and 240`.

## Interactive website

The repository includes the public React/Vite documentation and browser compiler. It provides live motion previews, JSON importing, response graphs, generated artifact inspection, and local package exports. Uploaded JSON stays in the browser; the site has no accounts, analytics, telemetry, API keys, or server component.

Run the website locally with Node.js 20 or newer:

```bash
npm ci
npm run dev
```

Create and preview the production build:

```bash
npm run build
npm run preview
```

The included deployment workflow runs the Python tests, verifies the sample CLI command, installs locked Node dependencies, and builds the production website before deployment.

## The problem: motion needs constraints, not more prompts

“Make it premium” does not define an acceleration curve. “Use a nice spring” does not define mass or damping. When those decisions are left implicit, an assistant repeatedly reaches for framework defaults. A Motion Language Package moves those decisions into source control:

1. **Ingest** brand colors, spacing, typography hierarchy, and reference motion parameters.
2. **Compile** durations, cubic Bézier coordinates, spring metrics, typographic staggers, camera limits, and transition grammar.
3. **Lock** the result into generated files that applications and AI assistants must consume.
4. **Recompile** when the brand changes instead of patching individual components.

The reference brief is **metadata**, not a video-analysis claim. It can be hand-authored, exported from an editing tool, or populated by a separate analyzer. This compiler never pretends to inspect pixels or call an online service.

## Input schemas

### `tokens.json`

The sample contains a complete brand. Required fields are `brand`, `color`, `spacing.unit_px`, and the typography values below. Additional color and font-family keys are preserved in CSS.

```json
{
  "brand": { "name": "Northstar Field Notes", "id": "northstar", "version": "1.0.0" },
  "color": { "ink": "#151713", "paper": "#F2F0E8", "accent": "#C6F24E" },
  "spacing": { "unit_px": 4, "scale": { "1": 4, "2": 8, "4": 16 } },
  "typography": {
    "base_size_px": 16,
    "scale_ratio": 1.25,
    "hierarchy": { "display": 64, "heading": 32, "body": 16, "caption": 12 },
    "families": { "display": "Arial Narrow, sans-serif", "body": "Inter, sans-serif" }
  }
}
```

### `reference-brief.json`

```json
{
  "motion": {
    "tempo_bpm": 112,
    "energy": 0.72,
    "stiffness": 210,
    "damping": 24,
    "mass": 0.9,
    "overshoot": 0.12,
    "stagger_direction": "reading-order"
  },
  "camera": {
    "rig": "dolly-zoom",
    "intensity": 0.45,
    "parallax": 0.3,
    "snap_pan_degrees": 18
  },
  "grammar": {
    "enter": "masked-reveal",
    "exit": "collapse-to-origin",
    "panel": "clip-wipe",
    "reduced_motion": "opacity-only"
  }
}
```

Supported camera rigs: `dolly-zoom`, `snap-pan`, `locked-off`, `orbital`, `crane-rise`. Enter rules: `masked-reveal`, `scale-in`, `opacity-only`. Panel rules: `clip-wipe`, `crossfade`, `scale-clip`. The schema rejects unknown values rather than silently producing mixed grammar.

## What the compiler calculates

### Tempo and duration

`beat_ms = 60000 / tempo_bpm`. Micro, standard, exit, expressive, and camera durations are bounded functions of that beat and the brief’s `energy`. A faster reference produces faster interface timing without arbitrary magic numbers.

### Brand easing

Energy positions the Bézier control points; the brief’s `overshoot` moves the final Y control point above `1`. For example, the sample compiles to a curve similar to `cubic-bezier(0.2192, 0.8496, 0.2536, 1.12)`. X coordinates remain in `[0, 1]`, as CSS requires. Exit and linear curves are generated separately.

### Spring physics

For stiffness `k`, damping `c`, and mass `m`:

- natural frequency `ω = √(k / m)`
- critical damping `c_critical = 2√(km)`
- damping ratio `ζ = c / c_critical`

The compiler evaluates the analytical unit-step response for underdamped, critically damped, and overdamped systems at 240 Hz. It reports the measured peak overshoot and the first stable settling time within `restDelta = 0.001`, plus 33 response samples for visualization. These are measurements, not a hard-coded “springy” label.

### Typography-derived stagger

The base delay follows tempo and scale ratio. Each hierarchy level is weighted by:

```text
base × clamp(1 + 0.18 × log(level_px / base_px, scale_ratio), 0.65, 1.9)
```

Display, heading, body, and caption therefore receive different delays rooted in the actual type system. Direction can be `reading-order`, `reverse`, or `center-out`.

### Transition grammar and camera

Rules connect content entry, exit, panel changes, direct manipulation, and reduced motion to specific generated values. Camera metadata defines one rig per narrative beat, bounded scale/translation, and a focal-point rule. The Claude Skill explicitly prohibits generic screen-edge panel slides and default springs.

## Use the generated package

### CSS

```html
<link rel="stylesheet" href="./dist/motion-tokens.css" />
<section class="brand-motion-enter">A masked editorial reveal</section>
```

Use variables in your own component CSS:

```css
.button {
  transition: opacity var(--duration-micro) var(--ease-brand-primary);
}
```

### JavaScript / Framer Motion

```jsx
import { motion, useReducedMotion } from 'framer-motion';
import {
  revealVariants,
  reducedMotionVariants,
  brandSpring,
  createStagger,
} from './dist/motion-presets.js';

export function Story() {
  const reduce = useReducedMotion();
  return (
    <motion.article
      variants={reduce ? reducedMotionVariants : revealVariants}
      initial="hidden"
      animate="visible"
      exit="exit"
      transition={createStagger('heading')}
    >
      <motion.button whileTap={{ scale: 0.98 }} transition={brandSpring}>
        Continue
      </motion.button>
    </motion.article>
  );
}
```

### TypeScript

Copy `dist/framer-motion-presets.ts` into a TypeScript app with `framer-motion` installed. It exports `motionSpec`, `brandEase`, `brandSpring`, `durations`, `typographyStagger`, reveal/panel/reduced-motion variants, and `createStagger`. The compiler itself does not install Node packages.

### Claude Skill

Copy `dist/SKILL.md` (or `CLAUDE_SKILL.md`) into your project instructions or Skill content. It contains exact locked values, required transition grammar, banned patterns, camera limits, reduced-motion behavior, and a delivery checklist. Commit it alongside application code so assistant behavior changes only when the package is intentionally recompiled.

## Run the tests

```bash
python3 -m unittest discover -s tests -v
```

The suite verifies all artifacts, JSON round-tripping, CSS variables and balanced blocks, JavaScript/TypeScript exports, deterministic tempo math, typography-weighted stagger, underdamped/overdamped spring behavior, validation paths, and the documented CLI invocation in a subprocess.

## Repository map

```text
.
├── README.md
├── LICENSE
├── examples/sample-brand/
│   ├── tokens.json
│   └── reference-brief.json
├── src/
│   └── compiler.py
└── tests/
    └── test_compiler.py
```

`compiler.py` is organized into input validation, mathematical compilation, artifact renderers, file output, and CLI parsing. `compile_spec()` is pure; `compile_package()` is the file-writing boundary. This keeps the core easy to test and straightforward to embed in another build system.

## Contributing and license

Issues and pull requests are welcome. Add tests for schema or math changes, avoid new runtime dependencies unless there is a compelling reason, and never hand-edit generated files as a fix. Update both the compiler and documentation when the schema changes.

Released under the [MIT License](LICENSE).
