import { useState } from "react";
import type { ReactNode } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowDown, ArrowRight, Ban, Check, CheckCircle2, Clipboard, Code2, FileCode2, FileJson2, Film, GitBranch, LockKeyhole, Package, Play, ShieldCheck, Terminal, Type, X } from "lucide-react";
import type { ArtifactName, CameraRig, MotionSpec } from "../motion/engine";
import { command } from "../motion/engine";
import { copyText } from "../utils/transfer";

export function Reveal({ children, className = "", delay = 0 }: { children: ReactNode; className?: string; delay?: number }) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={className}
      initial={reduced ? { opacity: 0 } : { opacity: 0, y: 42, clipPath: "inset(0 0 18% 0)" }}
      whileInView={reduced ? { opacity: 1 } : { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" }}
      viewport={{ once: true, amount: 0.14 }}
      transition={{ duration: reduced ? 0.01 : 0.72, delay: reduced ? 0 : delay, ease: [0.22, 0.85, 0.25, 1.08] }}
    >{children}</motion.div>
  );
}

export function ProblemSection({ spec }: { spec: MotionSpec }) {
  const [mode, setMode] = useState<"default" | "compiled">("compiled");
  const [run, setRun] = useState(0);
  const reduced = useReducedMotion();
  const isBrand = mode === "compiled";
  return (
    <section className="problem-section" id="model">
      <div className="problem-statement">
        <Reveal><span className="eyebrow eyebrow--dark">01 / THE DEFAULT PROBLEM</span></Reveal>
        <Reveal delay={0.06}><h2>Your layout has a point of view.<br /><em>Your motion should too.</em></h2></Reveal>
        <Reveal delay={0.12}><p>Without explicit constraints, assistants reach for the same three decisions: generic easing, a screen-edge slide, and an untouched spring. The implementation works. The brand disappears.</p></Reveal>
      </div>
      <Reveal className="comparison-wrap" delay={0.08}>
        <div className="comparison-header">
          <div className="segmented-control" role="tablist" aria-label="Motion comparison">
            <button type="button" role="tab" aria-selected={!isBrand} className={!isBrand ? "active" : ""} onClick={() => { setMode("default"); setRun((value) => value + 1); }}>Assistant default</button>
            <button type="button" role="tab" aria-selected={isBrand} className={isBrand ? "active" : ""} onClick={() => { setMode("compiled"); setRun((value) => value + 1); }}>Compiled language</button>
          </div>
          <button type="button" className="comparison-replay" onClick={() => setRun((value) => value + 1)}><Play size={13} fill="currentColor" />Run comparison</button>
        </div>
        <div className="comparison-stage">
          <div className="comparison-meta"><span>{isBrand ? "NORTHSTAR / LOCKED" : "UNBRANDED / FRAMEWORK DEFAULT"}</span><code>{isBrand ? spec.easing.primary.css : "cubic-bezier(0.42, 0, 0.58, 1)"}</code></div>
          <div className="comparison-composition">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${mode}-${run}`}
                className={`comparison-panel ${isBrand ? "is-brand" : "is-default"}`}
                initial={reduced ? { opacity: 0 } : isBrand ? { opacity: 0, clipPath: "inset(0 100% 0 0)", scale: 0.985 } : { opacity: 0, x: -180 }}
                animate={reduced ? { opacity: 1 } : isBrand ? { opacity: 1, clipPath: "inset(0 0% 0 0)", scale: 1 } : { opacity: 1, x: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduced ? 0.01 : isBrand ? spec.durations_ms.expressive / 1000 : 0.3, ease: reduced ? "linear" : isBrand ? spec.easing.primary.points : "easeInOut" }}
              >
                <span>CHAPTER 01</span><strong>Make the system<br />visible.</strong><i />
              </motion.div>
            </AnimatePresence>
            <div className="comparison-sidecopy"><span>{isBrand ? "MASKED / ORIGIN HELD" : "SLIDE / EDGE ORIGIN"}</span><p>{isBrand ? "Clip reveals preserve layout context. The type hierarchy sets the entrance cadence." : "A panel travels from off-screen. The same uniform timing lands on every element."}</p></div>
          </div>
          <div className="comparison-ledger">
            {(isBrand ? [
              ["EASING", "Derived from energy + overshoot"], ["STAGGER", `${spec.stagger_ms.typography_levels.display} ms display / ${spec.stagger_ms.typography_levels.body} ms body`], ["SPRING", `k ${spec.spring.stiffness} / c ${spec.spring.damping} / m ${spec.spring.mass}`],
            ] : [
              ["EASING", "Unnamed ease-in-out"], ["STAGGER", "One uniform delay"], ["SPRING", "Framework defaults"],
            ]).map(([label, value]) => <div key={label}><span>{label}</span><strong>{value}</strong>{isBrand ? <CheckCircle2 size={16} /> : <X size={16} />}</div>)}
          </div>
        </div>
      </Reveal>
      <div className="problem-principles">
        {[["No magic values", "Every number resolves to a generated token."], ["No pixel-reading claims", "The input is transparent reference metadata."], ["No motion at any cost", "Reduced motion is part of the grammar."]].map(([title, copy], index) => <Reveal key={title} delay={index * 0.06}><span>0{index + 1}</span><h3>{title}</h3><p>{copy}</p></Reveal>)}
      </div>
    </section>
  );
}

const pipeline = [
  { number: "01", icon: FileJson2, title: "Ingest the source", text: "Design tokens define type, color, and spacing. Reference metadata defines tempo, physics, grammar, and camera.", code: "tokens.json + reference-brief.json" },
  { number: "02", icon: GitBranch, title: "Resolve the math", text: "BPM becomes duration. Type ratio weights delay. Energy positions Bézier handles. k, c, and m produce a measured response.", code: "ω = √(k/m)   ·   ζ = c / 2√(km)" },
  { number: "03", icon: LockKeyhole, title: "Lock the grammar", text: "Entry, exit, panels, direct manipulation, camera, and reduced motion each receive an explicit implementation rule.", code: "locked: true   ·   restDelta: 0.001" },
  { number: "04", icon: Package, title: "Compile every surface", text: "The same spec becomes CSS, JSON, JavaScript, typed Framer Motion variants, and a strict Claude Skill.", code: "7 artifacts   ·   0 runtime dependencies" },
];

export function ArchitectureSection() {
  return (
    <section className="architecture-section">
      <div className="section-intro"><div><span className="eyebrow">THE COMPILATION MODEL</span><h2>Reference in.<br /><em>Rules out.</em></h2></div><p>A deterministic build step between a brand’s sources and everything that moves. Review the inputs, inspect the math, commit the result.</p></div>
      <div className="pipeline-grid">{pipeline.map(({ number, icon: Icon, title, text, code }, index) => <Reveal key={number} className="pipeline-card" delay={index * 0.07}><div className="pipeline-card-top"><span>{number}</span><Icon size={22} strokeWidth={1.5} /></div><h3>{title}</h3><p>{text}</p><code>{code}</code>{index < pipeline.length - 1 && <ArrowRight className="pipeline-arrow" size={18} />}</Reveal>)}</div>
      <Reveal className="math-ledger">
        <div><Type size={18} /><span>TYPOGRAPHY STAGGER</span><code>base × clamp(1 + .18 log(level / base, ratio), .65, 1.9)</code></div>
        <div><Film size={18} /><span>CAMERA BOUNDS</span><code>one rig / narrative beat · focal point preserved</code></div>
        <div><ShieldCheck size={18} /><span>REDUCED MOTION</span><code>opacity-only · no transforms · no stagger</code></div>
      </Reveal>
    </section>
  );
}

const rigNotes: Record<CameraRig, { title: string; use: string; behavior: string }> = {
  "dolly-zoom": { title: "Dolly-zoom", use: "Chapter transitions", behavior: "Counter-scaled depth with restrained lateral drift; the focal subject remains anchored while context compresses." },
  "snap-pan": { title: "Snap-pan", use: "Decisive directional cuts", behavior: "A bounded directional displacement resolves on the primary curve. Degree metadata limits travel instead of adding shake." },
  "locked-off": { title: "Locked-off", use: "Reading and product detail", behavior: "Scale and translation both compile to identity. Content grammar can move; the camera never does." },
  orbital: { title: "Orbital", use: "Object or environment reveals", behavior: "Small scale compensation and parallax imply an arc without stacking a second rig or spinning the viewport." },
  "crane-rise": { title: "Crane-rise", use: "Revealing a broader system", behavior: "Restrained vertical parallax opens the field of view while preserving type legibility and focal position." },
};

export function GrammarSection({ spec }: { spec: MotionSpec }) {
  return (
    <section className="grammar-section" id="grammar">
      <div className="section-intro section-intro--light"><div><span className="eyebrow eyebrow--dark">03 / TRANSITION GRAMMAR</span><h2>Rules for what happens<br /><em>between the screens.</em></h2></div><p>The spec describes when a behavior is allowed, not just how it looks. These rows update with the live compiler above.</p></div>
      <Reveal className="grammar-table-wrap">
        <div className="grammar-table-head"><span>ID</span><span>TRIGGER</span><span>REQUIRED BEHAVIOR</span><span>TIMING</span></div>
        {spec.grammar.rules.map((rule, index) => <motion.div className="grammar-row" key={rule.id} initial={{ opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: index * 0.04 }}><code>{rule.id}</code><span>{rule.when}</span><strong>{rule.use}</strong><code>{rule.duration_ms === undefined ? `k${rule.spring?.stiffness} / c${rule.spring?.damping} / m${rule.spring?.mass}` : `${rule.duration_ms} ms · ${rule.easing || "linear"}`}</code></motion.div>)}
      </Reveal>
      <div className="rig-layout">
        <Reveal className="rig-intro"><span className="eyebrow eyebrow--dark">CAMERA IS GRAMMAR TOO</span><h3>One move.<br />One narrative beat.</h3><p>No rig stacking. No unmotivated drift. Spatial motion is removed entirely when reduced motion is requested.</p><div className="current-rig"><span>CURRENT SPEC</span><strong>{spec.camera.rig}</strong><code>scale {spec.camera.scale_from} → {spec.camera.scale_to}<br />translate {spec.camera.translate_percent}% / {spec.camera.duration_ms} ms</code></div></Reveal>
        <div className="rig-list">{(Object.entries(rigNotes) as Array<[CameraRig, (typeof rigNotes)[CameraRig]]>).map(([id, rig], index) => <Reveal key={id} className={`rig-item ${spec.camera.rig === id ? "current" : ""}`} delay={index * 0.04}><div><span>0{index + 1}</span>{spec.camera.rig === id && <i>ACTIVE</i>}</div><h4>{rig.title}</h4><strong>{rig.use}</strong><p>{rig.behavior}</p></Reveal>)}</div>
      </div>
      <Reveal className="banned-strip"><Ban size={22} /><div><span>EXPLICITLY BANNED BY THE GENERATED SKILL</span><div>{spec.grammar.banned.map((item) => <code key={item}>{item}</code>)}</div></div></Reveal>
    </section>
  );
}

interface SkillProps {
  spec: MotionSpec;
  artifacts: Record<ArtifactName, string>;
  onToast: (message: string) => void;
}

export function SkillSection({ spec, artifacts, onToast }: SkillProps) {
  const excerpt = artifacts["SKILL.md"].split("\n").slice(0, 24).join("\n");
  const copySkill = async () => {
    try { await copyText(artifacts["SKILL.md"]); onToast("Complete CLAUDE_SKILL.md copied"); }
    catch { onToast("Clipboard unavailable — use the artifact download instead"); }
  };
  return (
    <section className="skill-section" id="skill">
      <div className="skill-copy">
        <Reveal><span className="eyebrow">04 / CLAUDE SKILL</span><h2>A contract your<br />assistant <em>cannot miss.</em></h2><p>The Skill names exact curves, durations, spring constants, hierarchy delays, camera bounds, and forbidden patterns. If a request falls outside the language, Claude must ask for a recompile—not invent a new default.</p></Reveal>
        <Reveal delay={0.08} className="skill-checklist">
          {["Import presets instead of retyping values", "Clip panels; never slide them from screen edges", "Reserve the locked spring for direct manipulation", "Ask for a recompile when the grammar cannot express a request"].map((item) => <div key={item}><Check size={15} />{item}</div>)}
        </Reveal>
        <Reveal delay={0.12}><button type="button" className="button button--acid" onClick={copySkill}><Clipboard size={16} />Copy complete Skill</button></Reveal>
      </div>
      <Reveal className="skill-document" delay={0.08}>
        <div className="skill-document-bar"><span><i /><i /><i /></span><strong>CLAUDE_SKILL.md</strong><LockKeyhole size={14} /></div>
        <div className="skill-document-body"><div className="skill-watermark">SKILL</div><pre>{excerpt}</pre><div className="skill-fade" /></div>
        <div className="skill-document-footer"><span>GENERATED FROM {spec.package.name}</span><span>{artifacts["SKILL.md"].split("\n").length} LINES</span></div>
      </Reveal>
    </section>
  );
}

async function copyWithToast(value: string, label: string, onToast: (message: string) => void) {
  try { await copyText(value); onToast(`${label} copied`); }
  catch { onToast("Clipboard unavailable in this browser context"); }
}

export function QuickstartSection({ onToast }: { onToast: (message: string) => void }) {
  const testCommand = "python3 -m unittest discover -s tests -v";
  return (
    <section className="quickstart-section" id="quickstart">
      <div className="section-intro"><div><span className="eyebrow">05 / QUICKSTART</span><h2>Zero install.<br /><em>One command.</em></h2></div><p>Python 3.9+ and the standard library. No virtual environment, API key, video service, or Node runtime is required to compile the package.</p></div>
      <div className="quickstart-grid">
        <Reveal className="terminal-card">
          <div className="terminal-bar"><span><Terminal size={15} />TERMINAL</span><button type="button" onClick={() => copyWithToast(command, "Quickstart command", onToast)}><Clipboard size={14} />Copy</button></div>
          <div className="terminal-body"><div><i>$</i><code>cd brand-motion-compiler</code></div><div><i>$</i><code>python3 src/compiler.py \</code></div><div><i></i><code>&nbsp;&nbsp;--tokens examples/sample-brand/tokens.json \</code></div><div><i></i><code>&nbsp;&nbsp;--brief examples/sample-brand/reference-brief.json</code></div><div className="terminal-success"><i>✓</i><code>Compiled locked motion language for Northstar Field Notes</code></div><div><i></i><code>&nbsp;&nbsp;dist/motion-spec.json</code></div><div><i></i><code>&nbsp;&nbsp;dist/motion-tokens.css</code></div><div><i></i><code>&nbsp;&nbsp;dist/motion-presets.js</code></div><div><i></i><code>&nbsp;&nbsp;dist/CLAUDE_SKILL.md</code></div></div>
        </Reveal>
        <div className="quickstart-steps">
          {[["01", "Edit the inputs", "Start with examples/sample-brand. Required fields are validated with precise JSON paths; malformed values stop the build."], ["02", "Run the compiler", "Use --out to target another directory or --quiet for CI logs. Output writes are atomic per file."], ["03", "Use the package", "Import generated values in CSS or Framer Motion, then paste the Skill into project instructions. Recompile on source changes."]].map(([number, title, text], index) => <Reveal key={number} className="quickstart-step" delay={index * 0.06}><span>{number}</span><div><h3>{title}</h3><p>{text}</p></div></Reveal>)}</div>
      </div>
      <div className="repo-grid">
        <Reveal className="repo-tree"><div className="repo-tree-title"><Code2 size={16} /><span>REPOSITORY MAP</span></div><pre>{`brand-motion-compiler/
├── README.md
├── LICENSE
├── examples/sample-brand/
│   ├── tokens.json
│   └── reference-brief.json
├── src/
│   └── compiler.py
└── tests/
    └── test_compiler.py`}</pre></Reveal>
        <Reveal className="test-card" delay={0.06}><FileCode2 size={26} strokeWidth={1.4} /><span>STANDARD-LIBRARY TESTS</span><h3>Verify the math.<br />Then verify the CLI.</h3><p>The suite covers JSON round-trips, CSS structure, JS/TS exports, determinism, spring regimes, invalid fields, and a real subprocess invocation.</p><button type="button" onClick={() => copyWithToast(testCommand, "Test command", onToast)}><code>{testCommand}</code><Clipboard size={15} /></button></Reveal>
      </div>
      <Reveal className="license-strip"><div><span>MIT LICENSED</span><strong>Use it. Fork it. Make motion less generic.</strong></div><a href="#top">Back to top <ArrowDown size={15} /></a></Reveal>
    </section>
  );
}
