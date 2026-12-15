export type Bezier = [number, number, number, number];

export interface BrandTokens {
  brand: { name: string; id: string; version: string };
  color: Record<string, string>;
  spacing: { unit_px: number; scale: Record<string, number> };
  typography: {
    base_size_px: number;
    scale_ratio: number;
    hierarchy: Record<string, number>;
    families: Record<string, string>;
  };
}

export interface ReferenceBrief {
  reference: { title: string; source: string; captured_at: string; fps: number; notes: string };
  motion: {
    tempo_bpm: number;
    energy: number;
    stiffness: number;
    damping: number;
    mass: number;
    overshoot: number;
    stagger_direction: "reading-order" | "reverse" | "center-out";
  };
  camera: { rig: CameraRig; intensity: number; parallax: number; snap_pan_degrees: number };
  grammar: { enter: EnterRule; exit: ExitRule; panel: PanelRule; reduced_motion: "opacity-only" | "instant" };
}

export type CameraRig = "dolly-zoom" | "snap-pan" | "locked-off" | "orbital" | "crane-rise";
export type EnterRule = "masked-reveal" | "scale-in" | "opacity-only";
export type ExitRule = "collapse-to-origin" | "opacity-only" | "clip-away";
export type PanelRule = "clip-wipe" | "crossfade" | "scale-clip";

export interface SpringSpec {
  stiffness: number;
  damping: number;
  mass: number;
  damping_ratio: number;
  critical_damping: number;
  natural_frequency_rad_s: number;
  regime: "underdamped" | "critically-damped" | "overdamped";
  settle_ms: number;
  measured_overshoot: number;
  rest_delta: number;
  response: Array<{ t: number; value: number }>;
}

export interface TransitionRule {
  id: string;
  when: string;
  use: string;
  duration_ms?: number;
  easing?: string;
  stagger?: string;
  spring?: { stiffness: number; damping: number; mass: number };
}

export interface MotionSpec {
  schema_version: string;
  package: { name: string; compiler_version: string; brand: string; locked: boolean; license: string };
  sources: { tokens: string; reference_brief: string; algorithm: string };
  tempo: { bpm: number; beat_ms: number; energy: number };
  durations_ms: Record<"micro" | "exit" | "standard" | "expressive" | "camera" | "beat", number>;
  easing: Record<string, { points: Bezier; css: string }>;
  spring: SpringSpec;
  stagger_ms: {
    base: number;
    direction: string;
    typography_levels: Record<string, number>;
    order: string[];
    formula: string;
  };
  camera: {
    rig: CameraRig;
    intensity: number;
    parallax: number;
    snap_pan_degrees: number;
    duration_ms: number;
    easing: string;
    scale_from: number;
    scale_to: number;
    translate_percent: number;
    rules: string[];
  };
  grammar: { rules: TransitionRule[]; banned: string[] };
  typography: { base_size_px: number; scale_ratio: number; hierarchy: Record<string, number> };
  reduced_motion: { strategy: string; allow_transform: boolean; allow_camera: boolean; allow_stagger: boolean };
}

export const defaultTokens: BrandTokens = {
  brand: { name: "Northstar Field Notes", id: "northstar", version: "1.0.0" },
  color: { ink: "#151713", paper: "#F2F0E8", accent: "#C6F24E", muted: "#8B9084" },
  spacing: { unit_px: 4, scale: { "1": 4, "2": 8, "3": 12, "4": 16, "6": 24, "8": 32, "12": 48, "16": 64 } },
  typography: {
    base_size_px: 16,
    scale_ratio: 1.25,
    hierarchy: { display: 64, heading: 32, title: 24, body: 16, caption: 12 },
    families: { display: "Arial Narrow, sans-serif", body: "Inter, sans-serif", mono: "IBM Plex Mono, monospace" },
  },
};

export const defaultBrief: ReferenceBrief = {
  reference: {
    title: "Field Notes / Launch Film 04",
    source: "simulated-reference-metadata",
    captured_at: "2026-01-18T09:30:00Z",
    fps: 30,
    notes: "Percussive editorial reveals, restrained depth, and a single decisive dolly-zoom on chapter changes.",
  },
  motion: { tempo_bpm: 112, energy: 0.72, stiffness: 210, damping: 24, mass: 0.9, overshoot: 0.12, stagger_direction: "reading-order" },
  camera: { rig: "dolly-zoom", intensity: 0.45, parallax: 0.3, snap_pan_degrees: 18 },
  grammar: { enter: "masked-reveal", exit: "collapse-to-origin", panel: "clip-wipe", reduced_motion: "opacity-only" },
};

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const round = (value: number, digits = 4) => Number(value.toFixed(digits));
const clone = <T,>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
export const sampleInputs = () => ({ tokens: clone(defaultTokens), brief: clone(defaultBrief) });

function assertRange(value: number, path: string, low: number, high: number) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < low || value > high) {
    throw new Error(`${path} must be a number between ${low} and ${high}`);
  }
}

export function validateInputs(tokens: BrandTokens, brief: ReferenceBrief) {
  if (typeof tokens?.brand?.name !== "string" || !tokens.brand.name.trim() || typeof tokens.brand.id !== "string" || !tokens.brand.id.trim()) throw new Error("tokens.brand requires a string name and id");
  if (!tokens?.typography?.hierarchy || typeof tokens.typography.hierarchy !== "object" || Array.isArray(tokens.typography.hierarchy) || !Object.keys(tokens.typography.hierarchy).length) throw new Error("tokens.typography.hierarchy must be a non-empty object");
  assertRange(tokens.typography.base_size_px, "tokens.typography.base_size_px", 6, 256);
  assertRange(tokens.typography.scale_ratio, "tokens.typography.scale_ratio", 1.01, 2.5);
  Object.entries(tokens.typography.hierarchy).forEach(([name, size]) => {
    if (!/^[a-z][a-z0-9-]*$/.test(name)) throw new Error(`Invalid typography level name: ${name}`);
    assertRange(size, `tokens.typography.hierarchy.${name}`, 6, 512);
  });
  if (tokens.typography.families !== undefined) {
    if (!tokens.typography.families || typeof tokens.typography.families !== "object" || Array.isArray(tokens.typography.families)) throw new Error("tokens.typography.families must be an object");
    Object.entries(tokens.typography.families).forEach(([name, family]) => {
      if (typeof family !== "string" || !family.trim()) throw new Error(`tokens.typography.families.${name} must be a non-empty string`);
    });
  }
  assertRange(tokens.spacing?.unit_px, "tokens.spacing.unit_px", 1, 128);
  if (!tokens.color || typeof tokens.color !== "object" || Array.isArray(tokens.color)) throw new Error("tokens.color must be an object");
  Object.entries(tokens.color).forEach(([name, color]) => {
    if (typeof color !== "string" || !color.trim()) throw new Error(`tokens.color.${name} must be a non-empty string`);
  });
  assertRange(brief.motion?.tempo_bpm, "brief.motion.tempo_bpm", 30, 240);
  assertRange(brief.motion?.energy, "brief.motion.energy", 0, 1);
  assertRange(brief.motion?.stiffness, "brief.motion.stiffness", 1, 2000);
  assertRange(brief.motion?.damping, "brief.motion.damping", 0.1, 500);
  assertRange(brief.motion?.mass, "brief.motion.mass", 0.01, 20);
  assertRange(brief.motion?.overshoot, "brief.motion.overshoot", 0, 0.65);
  assertRange(brief.camera?.intensity, "brief.camera.intensity", 0, 1);
  assertRange(brief.camera?.parallax, "brief.camera.parallax", 0, 1);
  assertRange(brief.camera?.snap_pan_degrees, "brief.camera.snap_pan_degrees", 0, 90);
  const rigs: CameraRig[] = ["dolly-zoom", "snap-pan", "locked-off", "orbital", "crane-rise"];
  if (!brief.camera || !rigs.includes(brief.camera.rig)) throw new Error("brief.camera.rig is not supported");
  const enters: EnterRule[] = ["masked-reveal", "scale-in", "opacity-only"];
  const exits: ExitRule[] = ["collapse-to-origin", "opacity-only", "clip-away"];
  const panels: PanelRule[] = ["clip-wipe", "crossfade", "scale-clip"];
  if (!brief.grammar || !enters.includes(brief.grammar.enter)) throw new Error("brief.grammar.enter is not supported");
  if (!exits.includes(brief.grammar.exit)) throw new Error("brief.grammar.exit is not supported");
  if (!panels.includes(brief.grammar.panel)) throw new Error("brief.grammar.panel is not supported");
  if (brief.grammar.reduced_motion !== "opacity-only" && brief.grammar.reduced_motion !== "instant") throw new Error("brief.grammar.reduced_motion is not supported");
  if (!brief.motion || !["reading-order", "reverse", "center-out"].includes(brief.motion.stagger_direction)) throw new Error("brief.motion.stagger_direction is not supported");
}

export function springPosition(seconds: number, stiffness: number, damping: number, mass: number) {
  const omega = Math.sqrt(stiffness / mass);
  const zeta = damping / (2 * Math.sqrt(stiffness * mass));
  if (zeta < 0.999999) {
    const damped = omega * Math.sqrt(1 - zeta * zeta);
    const envelope = Math.exp(-zeta * omega * seconds);
    return 1 - envelope * (Math.cos(damped * seconds) + (zeta * omega / damped) * Math.sin(damped * seconds));
  }
  if (zeta <= 1.000001) return 1 - Math.exp(-omega * seconds) * (1 + omega * seconds);
  const root = Math.sqrt(zeta * zeta - 1);
  const slow = omega * (zeta - root);
  const fast = omega * (zeta + root);
  return 1 + (slow * Math.exp(-fast * seconds) - fast * Math.exp(-slow * seconds)) / (fast - slow);
}

export function measureSpring(stiffness: number, damping: number, mass: number): SpringSpec {
  const omega = Math.sqrt(stiffness / mass);
  const critical = 2 * Math.sqrt(stiffness * mass);
  const zeta = damping / critical;
  const step = 1 / 240;
  const values = Array.from({ length: 1921 }, (_, index) => springPosition(index * step, stiffness, damping, mass));
  const peak = Math.max(...values);
  let lastOutside = 0;
  values.forEach((value, index) => { if (Math.abs(value - 1) > 0.001) lastOutside = index; });
  const settleMs = Math.round(Math.min(8, (lastOutside + 1) * step) * 1000);
  const previewMs = Math.max(400, Math.min(2400, settleMs + 120));
  const response = Array.from({ length: 33 }, (_, index) => {
    const at = previewMs / 32 / 1000 * index;
    return { t: round(at * 1000, 1), value: round(springPosition(at, stiffness, damping, mass), 5) };
  });
  return {
    stiffness: round(stiffness), damping: round(damping), mass: round(mass), damping_ratio: round(zeta, 5),
    critical_damping: round(critical, 5), natural_frequency_rad_s: round(omega, 5),
    regime: zeta < 0.999999 ? "underdamped" : zeta <= 1.000001 ? "critically-damped" : "overdamped",
    settle_ms: settleMs, measured_overshoot: round(Math.max(0, peak - 1), 5), rest_delta: 0.001, response,
  };
}

function fingerprint(value: unknown) {
  const input = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `fnv1a:${(hash >>> 0).toString(16).padStart(8, "0")}`;
}

export function compileMotion(tokens: BrandTokens, brief: ReferenceBrief): MotionSpec {
  validateInputs(tokens, brief);
  const { motion, camera, grammar } = brief;
  const { typography } = tokens;
  const beatMs = 60000 / motion.tempo_bpm;
  const micro = Math.round(clamp(beatMs * 0.18 / (0.85 + motion.energy * 0.3), 60, 160));
  const standard = Math.round(clamp(beatMs * (0.75 - motion.energy * 0.15), 220, 700));
  const durations = {
    micro, exit: Math.round(standard * 0.68), standard, expressive: Math.round(standard * 1.65),
    camera: Math.round(clamp(beatMs * 1.5, 500, 1400)), beat: Math.round(beatMs),
  };
  const x1 = clamp(0.18 + 0.14 * (1 - motion.energy), 0.05, 0.95);
  const y1 = clamp(0.72 + 0.18 * motion.energy, 0, 1.2);
  const x2 = clamp(0.22 + 0.12 * (1 - motion.energy), 0.05, 0.95);
  const curves: Record<string, Bezier> = {
    primary: [round(x1), round(y1), round(x2), round(1 + motion.overshoot)],
    exit: [round(clamp(0.55 + motion.energy * 0.2, 0, 0.95)), 0, round(clamp(0.9 - motion.energy * 0.12, 0.05, 0.95)), round(0.18 + motion.energy * 0.12)],
    linear: [0, 0, 1, 1],
  };
  const ratio = typography.scale_ratio;
  const baseStagger = Math.round(clamp(beatMs * 0.055 * ((ratio - 1) / 0.25), 8, 80));
  const order = Object.keys(typography.hierarchy).sort((a, b) => typography.hierarchy[b] - typography.hierarchy[a]);
  const levels = Object.fromEntries(order.map((name) => {
    const exponent = Math.log(typography.hierarchy[name] / typography.base_size_px) / Math.log(ratio);
    return [name, Math.round(baseStagger * clamp(1 + 0.18 * exponent, 0.65, 1.9))];
  }));
  const spring = measureSpring(motion.stiffness, motion.damping, motion.mass);
  let scaleFrom = 1;
  let scaleTo = 1;
  let translate = 0;
  if (camera.rig === "dolly-zoom") {
    scaleFrom = 1 + camera.intensity * 0.08;
    scaleTo = 1 - camera.intensity * 0.035;
    translate = camera.intensity * camera.parallax * 8;
  } else if (camera.rig === "snap-pan") {
    translate = Math.min(18, camera.snap_pan_degrees * 0.35 * camera.intensity);
  } else if (camera.rig === "orbital") {
    scaleFrom = 1 + camera.intensity * 0.02;
    translate = camera.intensity * camera.parallax * 6;
  } else if (camera.rig === "crane-rise") {
    scaleFrom = 1 + camera.intensity * 0.02;
    translate = camera.intensity * camera.parallax * 5;
  }
  const rules: TransitionRule[] = [
    { id: "content-enter", when: "new content enters the reading flow", use: grammar.enter, duration_ms: durations.standard, easing: "primary", stagger: "typography_levels" },
    { id: "content-exit", when: "content leaves before the next state", use: grammar.exit, duration_ms: durations.exit, easing: "exit", stagger: "none" },
    { id: "panel-change", when: "a panel or route changes context", use: grammar.panel, duration_ms: durations.expressive, easing: "primary", stagger: "none" },
    { id: "physical-object", when: "an object responds to drag or direct manipulation", use: "brand-spring", spring: { stiffness: spring.stiffness, damping: spring.damping, mass: spring.mass } },
    { id: "reduced-motion", when: "prefers-reduced-motion is reduce", use: grammar.reduced_motion, duration_ms: grammar.reduced_motion === "instant" ? 1 : durations.micro, stagger: "none" },
  ];
  return {
    schema_version: "1.0",
    package: { name: `${tokens.brand.id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "brand"}-motion-language`, compiler_version: "1.0.0-web", brand: tokens.brand.name, locked: true, license: "MIT" },
    sources: { tokens: fingerprint(tokens), reference_brief: fingerprint(brief), algorithm: "FNV-1a browser preview; Python CLI emits SHA-256" },
    tempo: { bpm: motion.tempo_bpm, beat_ms: round(beatMs, 3), energy: motion.energy }, durations_ms: durations,
    easing: Object.fromEntries(Object.entries(curves).map(([name, points]) => [name, { points, css: `cubic-bezier(${points.join(", ")})` }])),
    spring,
    stagger_ms: { base: baseStagger, direction: motion.stagger_direction, typography_levels: levels, order, formula: "base * clamp(1 + 0.18 * log(level_px / base_px, scale_ratio), 0.65, 1.9)" },
    camera: {
      rig: camera.rig, intensity: camera.intensity, parallax: camera.parallax, snap_pan_degrees: camera.snap_pan_degrees,
      duration_ms: durations.camera, easing: "primary", scale_from: round(scaleFrom), scale_to: round(scaleTo), translate_percent: round(translate),
      rules: ["Use one camera move per narrative beat; never stack rigs.", "Preserve the subject focal point while depth or framing changes.", "Disable spatial camera movement when reduced motion is requested."],
    },
    grammar: { rules, banned: ["generic ease or ease-in-out", "unmodified default spring parameters", "sliding panels from screen edges", "uniform delay for every typography level", "infinite decorative motion", "stacking multiple camera rigs"] },
    typography: { base_size_px: typography.base_size_px, scale_ratio: ratio, hierarchy: typography.hierarchy },
    reduced_motion: { strategy: grammar.reduced_motion, allow_transform: false, allow_camera: false, allow_stagger: false },
  };
}

function enterHidden(rule: EnterRule) {
  if (rule === "scale-in") return { opacity: 0, scale: 0.96 };
  if (rule === "opacity-only") return { opacity: 0 };
  return { opacity: 0, y: "0.35em", clipPath: "inset(0 0 100% 0)" };
}
function enterVisible(rule: EnterRule) {
  if (rule === "scale-in") return { opacity: 1, scale: 1 };
  if (rule === "opacity-only") return { opacity: 1 };
  return { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" };
}
function exitState(rule: ExitRule) {
  if (rule === "opacity-only") return { opacity: 0 };
  if (rule === "clip-away") return { opacity: 0, clipPath: "inset(0 0 100% 0)" };
  return { opacity: 0, scale: 0.985, clipPath: "inset(0 0 100% 0)" };
}
function panelHidden(rule: PanelRule) {
  if (rule === "crossfade") return { opacity: 0 };
  if (rule === "scale-clip") return { opacity: 0, scale: 0.96, clipPath: "inset(8% 8% 8% 8%)" };
  return { opacity: 0, scale: 0.985, clipPath: "inset(0 100% 0 0)" };
}
function panelVisible(rule: PanelRule) {
  if (rule === "crossfade") return { opacity: 1 };
  if (rule === "scale-clip") return { opacity: 1, scale: 1, clipPath: "inset(0% 0% 0% 0%)" };
  return { opacity: 1, scale: 1, clipPath: "inset(0 0% 0 0)" };
}

const pretty = (value: unknown) => JSON.stringify(value, null, 2);
const cssFontStack = (value: string) => {
  const generics = new Set(["serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace"]);
  const families = value.replace(/\n/g, " ").split(",").map((part) => part.trim()).filter(Boolean).map((family) => {
    if (generics.has(family.toLowerCase()) || /^[a-zA-Z0-9_-]+$/.test(family)) return family;
    return `"${family.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  });
  return families.length ? families.join(", ") : "sans-serif";
};

export function renderCss(spec: MotionSpec, tokens: BrandTokens) {
  const lines = ["/* Generated by brand-motion-compiler. Do not hand-edit; recompile instead. */", ":root {", "  /* Locked brand easing */"];
  Object.entries(spec.easing).forEach(([name, curve]) => lines.push(`  --ease-brand-${name}: ${curve.css};`));
  lines.push("  /* Tempo-derived durations */");
  Object.entries(spec.durations_ms).forEach(([name, value]) => lines.push(`  --duration-${name}: ${value}ms;`));
  lines.push("  /* Physical response */", `  --spring-stiffness: ${spec.spring.stiffness};`, `  --spring-damping: ${spec.spring.damping};`, `  --spring-mass: ${spec.spring.mass};`, `  --spring-settle: ${spec.spring.settle_ms}ms;`, `  --stagger-base: ${spec.stagger_ms.base}ms;`);
  Object.entries(spec.stagger_ms.typography_levels).forEach(([name, value]) => lines.push(`  --stagger-${name}: ${value}ms;`));
  lines.push("  /* Source design tokens */");
  Object.entries(tokens.color).forEach(([name, value]) => lines.push(`  --color-${name.replace(/[^a-zA-Z0-9-]/g, "-")}: ${value.trim()};`));
  Object.entries(tokens.typography.hierarchy).forEach(([name, value]) => lines.push(`  --type-${name}: ${value}px;`));
  Object.entries(tokens.typography.families ?? {}).forEach(([name, value]) => lines.push(`  --font-${name}: ${cssFontStack(value)};`));
  lines.push(`  --camera-rig-scale-from: ${spec.camera.scale_from};`, `  --camera-rig-scale-to: ${spec.camera.scale_to};`, `  --camera-rig-translate: ${spec.camera.translate_percent}%;`, "}", "");
  const hidden = enterHidden(tokensToRules(spec).enter);
  const visible = enterVisible(tokensToRules(spec).enter);
  const cssProps = (properties: object) => {
    const values = properties as { opacity?: number; scale?: number; y?: string | number; clipPath?: string };
    const declarations: string[] = [];
    if (values.opacity !== undefined) declarations.push(`opacity: ${values.opacity}`);
    if (values.clipPath !== undefined) declarations.push(`clip-path: ${values.clipPath}`);
    const transforms: string[] = [];
    if (values.y !== undefined) transforms.push(`translateY(${typeof values.y === "number" ? `${values.y}px` : values.y})`);
    if (values.scale !== undefined) transforms.push(`scale(${values.scale})`);
    if (transforms.length) declarations.push(`transform: ${transforms.join(" ")}`);
    return declarations.join("; ");
  };
  lines.push(".brand-motion-enter {", "  animation: brand-content-enter var(--duration-standard) var(--ease-brand-primary) both;", "}", "", ".brand-motion-stagger > * {", "  animation-delay: calc(var(--stagger-base) * var(--motion-index, 0));", "}", "", ".brand-motion-panel {", "  animation: brand-panel-change var(--duration-expressive) var(--ease-brand-primary) both;", "}", "", "@keyframes brand-content-enter {", `  from { ${cssProps(hidden)}; }`, `  to { ${cssProps(visible)}; }`, "}", "", "@keyframes brand-panel-change {", `  from { ${cssProps(panelHidden(tokensToRules(spec).panel))}; }`, `  to { ${cssProps(panelVisible(tokensToRules(spec).panel))}; }`, "}", "", "@media (prefers-reduced-motion: reduce) {", "  .brand-motion-enter, .brand-motion-panel {", "    animation-name: brand-reduced-fade;", `    animation-duration: ${grammarDuration(spec)}ms;`, "    animation-timing-function: linear;", "  }", "  .brand-motion-stagger > * { animation-delay: 0ms; }", "}", "", "@keyframes brand-reduced-fade {", "  from { opacity: 0; }", "  to { opacity: 1; }", "}", "");
  return lines.join("\n");
}

function tokensToRules(spec: MotionSpec) {
  return {
    enter: (spec.grammar.rules.find((rule) => rule.id === "content-enter")?.use || "masked-reveal") as EnterRule,
    panel: (spec.grammar.rules.find((rule) => rule.id === "panel-change")?.use || "clip-wipe") as PanelRule,
    exit: (spec.grammar.rules.find((rule) => rule.id === "content-exit")?.use || "collapse-to-origin") as ExitRule,
  };
}

function renderPreset(spec: MotionSpec, typescript: boolean) {
  const rules = tokensToRules(spec);
  const { durations_ms: duration, spring, camera } = spec;
  const defaultLevel = spec.stagger_ms.typography_levels.body === undefined ? spec.stagger_ms.order[0] : "body";
  const type = typescript ? ": [number, number, number, number]" : "";
  const springType = typescript ? ": Transition" : "";
  const satisfies = typescript ? " satisfies Variants" : "";
  const levelType = typescript ? ": keyof typeof typographyStagger" : "";
  return `${typescript ? "import type { Transition, Variants } from 'framer-motion';\n\n" : ""}// Generated by brand-motion-compiler. Do not hand-edit; recompile instead.
export const motionSpec = ${pretty(spec)}${typescript ? " as const" : ""};
export const brandEase${type} = ${JSON.stringify(spec.easing.primary.points)};
export const exitEase${type} = ${JSON.stringify(spec.easing.exit.points)};
export const brandSpring${springType} = { type: 'spring', stiffness: ${spring.stiffness}, damping: ${spring.damping}, mass: ${spring.mass}, restDelta: ${spring.rest_delta} };
export const durations = ${pretty(spec.durations_ms)}${typescript ? " as const" : ""};
export const typographyStagger = ${pretty(spec.stagger_ms.typography_levels)}${typescript ? " as const" : ""};

export const revealVariants = {
  hidden: ${JSON.stringify(enterHidden(rules.enter))},
  visible: { ...${JSON.stringify(enterVisible(rules.enter))}, transition: { duration: ${duration.standard / 1000}, ease: brandEase } },
  exit: { ...${JSON.stringify(exitState(rules.exit))}, transition: { duration: ${duration.exit / 1000}, ease: exitEase } }
}${satisfies};

export const panelVariants = {
  hidden: ${JSON.stringify(panelHidden(rules.panel))},
  visible: { ...${JSON.stringify(panelVisible(rules.panel))}, transition: { duration: ${duration.expressive / 1000}, ease: brandEase } },
  exit: { opacity: 0, transition: { duration: ${duration.exit / 1000}, ease: exitEase } }
}${satisfies};

export const cameraVariants = {
  initial: { scale: ${camera.scale_from}, x: '${camera.translate_percent}%' },
  animate: { scale: ${camera.scale_to}, x: '0%', transition: { duration: ${duration.camera / 1000}, ease: brandEase } }
}${satisfies};

export const reducedMotionVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: ${grammarDuration(spec) / 1000}, ease: 'linear' } },
  exit: { opacity: 0, transition: { duration: ${grammarDuration(spec) / 1000}, ease: 'linear' } }
}${satisfies};

export function createStagger(level${levelType} = '${defaultLevel}', direction${typescript ? ": 'reading-order' | 'reverse' | 'center-out'" : ""} = '${spec.stagger_ms.direction}') {
  const delay = (typographyStagger[level] ?? ${spec.stagger_ms.base}) / 1000;
  if (direction === 'center-out') {
    return {
      delayChildren: (index${typescript ? ": number" : ""}, total${typescript ? ": number" : ""}) => delay + Math.abs(index - (total - 1) / 2) * delay,
      staggerChildren: 0
    };
  }
  return { delayChildren: delay, staggerChildren: delay, staggerDirection: direction === 'reverse' ? -1 : 1 };
}
`;
}

function grammarDuration(spec: MotionSpec) {
  return spec.grammar.rules.find((rule) => rule.id === "reduced-motion")?.duration_ms ?? spec.durations_ms.micro;
}

export function renderSkill(spec: MotionSpec) {
  const lines = [
    `# Claude Skill — ${spec.package.brand} Locked Motion Language`, "",
    "Use this file as a project skill or paste it into the system/project instructions.",
    "It is a binding implementation contract, not a mood board.", "", "## Non-negotiable directive", "",
    `For every UI, prototype, or video edit in **${spec.package.brand}**, use ONLY the motion tokens below. Import the generated presets rather than retyping values. Treat this package as locked: if a requested behavior cannot be expressed with it, explain the conflict and request a recompile instead of inventing a new easing or spring.`, "",
    "**Banned:** generic `ease`, `ease-in-out`, default/unmodified springs, sliding panels from screen edges, uniform stagger delays, perpetual floating decoration, and stacked camera rigs. A masked reveal may use its specified local transform; that is not permission to slide an entire panel.", "", "## Locked easing curves", "",
  ];
  Object.entries(spec.easing).forEach(([name, curve]) => lines.push(`- \`${name}\`: \`${curve.css}\` — CSS \`--ease-brand-${name}\`; JS \`brandEase\` for primary.`));
  lines.push("", "## Locked durations", "");
  Object.entries(spec.durations_ms).forEach(([name, value]) => lines.push(`- \`${name}\`: **${value} ms** (\`--duration-${name}\`).`));
  lines.push("", "## Locked physical response", "", `Use \`type: 'spring', stiffness: ${spec.spring.stiffness}, damping: ${spec.spring.damping}, mass: ${spec.spring.mass}, restDelta: ${spec.spring.rest_delta}\` for direct manipulation only. The measured ${spec.spring.regime} response settles in ${spec.spring.settle_ms} ms with ${spec.spring.measured_overshoot.toFixed(3)} overshoot. Do not substitute Framer Motion defaults.`, "", "## Typography-derived stagger", "", `Base: **${spec.stagger_ms.base} ms**, direction: **${spec.stagger_ms.direction}**. Use \`createStagger(level)\` where possible. Level delays:`, "");
  Object.entries(spec.stagger_ms.typography_levels).forEach(([name, value]) => lines.push(`- \`${name}\`: ${value} ms`));
  lines.push("", "Never replace these with one delay copied across every level.", "", "## Transition grammar", "", "| Situation | Required behavior | Timing |", "|---|---|---|");
  spec.grammar.rules.forEach((rule) => lines.push(`| ${rule.when} | \`${rule.use}\` | ${rule.duration_ms === undefined ? "locked brand spring" : `${rule.duration_ms} ms / ${rule.easing || "linear"}`} |`));
  lines.push("", "## Camera rig", "", `Use **one \`${spec.camera.rig}\`** per narrative beat. Intensity \`${spec.camera.intensity}\`, parallax \`${spec.camera.parallax}\`, snap-pan limit \`${spec.camera.snap_pan_degrees}°\`, duration \`${spec.camera.duration_ms} ms\`, easing \`primary\`. Scale runs from \`${spec.camera.scale_from}\` to \`${spec.camera.scale_to}\` with maximum translation \`${spec.camera.translate_percent}%\`. Preserve the subject focal point. Never combine this with another rig.`, "", "## Accessibility and delivery", "", `When reduced motion is requested, use \`${spec.reduced_motion.strategy}\` only: no transforms, camera movement, parallax, or stagger. Preserve immediate state comprehension and focus order. Use \`useReducedMotion()\` in Framer Motion and the generated CSS media query elsewhere.`, "", "Before delivering code, verify: (1) every duration/easing resolves to a generated token, (2) panels clip rather than slide from screen edges, (3) typography stagger uses its level, (4) direct manipulation uses the exact spring, (5) reduced motion is implemented, and (6) no default `transition: true` or unnamed animation values remain.", "", `Source fingerprints: tokens \`${spec.sources.tokens}\`; brief \`${spec.sources.reference_brief}\`. Re-run the compiler when either source changes.`, "");
  return lines.join("\n");
}

export type ArtifactName = "motion-spec.json" | "motion.css" | "framer-motion-presets.ts" | "SKILL.md" | "motion-tokens.css" | "motion-presets.js" | "CLAUDE_SKILL.md";

export function compileArtifacts(tokens: BrandTokens, brief: ReferenceBrief) {
  const spec = compileMotion(tokens, brief);
  const css = renderCss(spec, tokens);
  const skill = renderSkill(spec);
  const artifacts: Record<ArtifactName, string> = {
    "motion-spec.json": `${pretty(spec)}\n`, "motion.css": css,
    "framer-motion-presets.ts": renderPreset(spec, true), "SKILL.md": skill,
    "motion-tokens.css": css, "motion-presets.js": renderPreset(spec, false), "CLAUDE_SKILL.md": skill,
  };
  return { spec, artifacts };
}

export const command = "python3 src/compiler.py --tokens examples/sample-brand/tokens.json --brief examples/sample-brand/reference-brief.json";
