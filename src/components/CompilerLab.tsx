import { useRef, useState } from "react";
import type { ChangeEvent, CSSProperties, Dispatch, SetStateAction } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Activity, Braces, Check, ChevronDown, Download, FileUp, Gauge, LoaderCircle, RotateCcw, SlidersHorizontal, Sparkles, Timer, Type, Workflow } from "lucide-react";
import JSZip from "jszip";
import type { ArtifactName, BrandTokens, CameraRig, EnterRule, ExitRule, MotionSpec, PanelRule, ReferenceBrief } from "../motion/engine";
import { sampleInputs, validateInputs } from "../motion/engine";
import { downloadBlob } from "../utils/transfer";
import { ArtifactViewer } from "./ArtifactViewer";
import { BezierPlot, BrandPreview, ReplayButton } from "./MotionVisuals";

type ControlTab = "timing" | "physics" | "grammar" | "tokens";

interface LabProps {
  tokens: BrandTokens;
  brief: ReferenceBrief;
  spec: MotionSpec;
  artifacts: Record<ArtifactName, string>;
  setTokens: Dispatch<SetStateAction<BrandTokens>>;
  setBrief: Dispatch<SetStateAction<ReferenceBrief>>;
  onToast: (message: string) => void;
}

interface RangeProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint: string;
  onChange: (value: number) => void;
}

function RangeControl({ label, value, min, max, step, unit = "", hint, onChange }: RangeProps) {
  const id = `range-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  const progress = ((value - min) / (max - min)) * 100;
  return (
    <div className="range-control">
      <div className="range-label"><label htmlFor={id}>{label}</label><output htmlFor={id}>{Number.isInteger(step) ? value : value.toFixed(step < 0.1 ? 2 : 1)}{unit}</output></div>
      <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(event) => onChange(Number(event.target.value))} style={{ "--range-progress": `${progress}%` } as CSSProperties} />
      <p>{hint}</p>
    </div>
  );
}

function SelectControl({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }) {
  return (
    <label className="select-control">
      <span>{label}</span>
      <span className="select-wrap">
        <select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option value={option} key={option}>{option}</option>)}</select>
        <ChevronDown size={14} aria-hidden="true" />
      </span>
    </label>
  );
}

const controlTabs: Array<{ id: ControlTab; label: string; icon: typeof Timer }> = [
  { id: "timing", label: "Timing", icon: Timer },
  { id: "physics", label: "Physics", icon: Activity },
  { id: "grammar", label: "Grammar", icon: Workflow },
  { id: "tokens", label: "Tokens", icon: Type },
];

export function CompilerLab({ tokens, brief, spec, artifacts, setTokens, setBrief, onToast }: LabProps) {
  const [tab, setTab] = useState<ControlTab>("timing");
  const [plot, setPlot] = useState<"bezier" | "spring">("bezier");
  const [replayKey, setReplayKey] = useState(0);
  const [reducedOverride, setReducedOverride] = useState(false);
  const [exporting, setExporting] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const systemReduced = useReducedMotion() ?? false;
  const reduced = reducedOverride || systemReduced;

  const updateMotion = <K extends keyof ReferenceBrief["motion"]>(key: K, value: ReferenceBrief["motion"][K]) => {
    setBrief((current) => ({ ...current, motion: { ...current.motion, [key]: value } }));
  };
  const updateCamera = <K extends keyof ReferenceBrief["camera"]>(key: K, value: ReferenceBrief["camera"][K]) => {
    setBrief((current) => ({ ...current, camera: { ...current.camera, [key]: value } }));
  };
  const updateGrammar = <K extends keyof ReferenceBrief["grammar"]>(key: K, value: ReferenceBrief["grammar"][K]) => {
    setBrief((current) => ({ ...current, grammar: { ...current.grammar, [key]: value } }));
  };

  const reset = () => {
    const sample = sampleInputs();
    setTokens(sample.tokens);
    setBrief(sample.brief);
    setReplayKey((key) => key + 1);
    onToast("Sample brand restored");
  };

  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object") throw new Error("The file must contain a JSON object");
      if ("motion" in parsed && "camera" in parsed) {
        const imported = parsed as ReferenceBrief;
        validateInputs(tokens, imported);
        setBrief(imported);
        onToast(`${file.name} compiled as reference brief`);
      } else {
        const imported = parsed as BrandTokens;
        validateInputs(imported, brief);
        setTokens(imported);
        onToast(`${file.name} compiled as design tokens`);
      }
      setReplayKey((key) => key + 1);
    } catch (error) {
      onToast(error instanceof Error ? error.message : "Could not import that JSON file");
    }
  };

  const exportZip = async () => {
    setExporting(true);
    try {
      const zip = new JSZip();
      (Object.entries(artifacts) as Array<[ArtifactName, string]>).forEach(([name, content]) => zip.file(name, content));
      zip.file("INPUTS/tokens.json", `${JSON.stringify(tokens, null, 2)}\n`);
      zip.file("INPUTS/reference-brief.json", `${JSON.stringify(brief, null, 2)}\n`);
      const blob = await zip.generateAsync({ type: "blob" });
      downloadBlob(blob, `${spec.package.name}.zip`);
      onToast("Motion Language Package exported — 7 artifacts + inputs");
    } catch {
      onToast("ZIP export failed; individual downloads are still available");
    } finally {
      setExporting(false);
    }
  };

  return (
    <section className="compiler-section" id="compiler">
      <div className="section-intro compiler-intro">
        <div><span className="eyebrow">02 / LIVE COMPILER</span><h2>Tune the reference.<br /><em>Keep the language.</em></h2></div>
        <p>A working browser port of the Python engine. Change any source value and the composition, curves, JSON, CSS, presets, Skill, and ZIP all recompile together.</p>
      </div>
      <div className="compiler-shell">
        <div className="compiler-toolbar">
          <div className="compiler-status"><span className="status-light" /><div><strong>{spec.package.name}</strong><span>Compiled locally · schema {spec.schema_version}</span></div></div>
          <div className="compiler-toolbar-actions">
            <input ref={fileInput} type="file" accept=".json,application/json" onChange={importJson} hidden />
            <button type="button" onClick={() => fileInput.current?.click()}><FileUp size={15} />Import JSON</button>
            <button type="button" onClick={reset}><RotateCcw size={14} />Reset</button>
            <button type="button" className="export-button" onClick={exportZip} disabled={exporting}>{exporting ? <LoaderCircle className="spin" size={15} /> : <Download size={15} />}{exporting ? "Building ZIP" : "Export package"}</button>
          </div>
        </div>
        <div className="compiler-workspace">
          <aside className="control-panel">
            <div className="control-panel-heading"><SlidersHorizontal size={16} /><span>SOURCE PARAMETERS</span><span>{tab === "timing" ? "01" : tab === "physics" ? "02" : tab === "grammar" ? "03" : "04"}/04</span></div>
            <div className="control-tabs" role="tablist" aria-label="Compiler inputs">
              {controlTabs.map(({ id, label, icon: Icon }) => <button key={id} type="button" role="tab" aria-selected={tab === id} className={tab === id ? "active" : ""} onClick={() => setTab(id)}><Icon size={14} />{label}</button>)}
            </div>
            <AnimatePresence mode="wait" initial={false}>
              <motion.div key={tab} className="control-tab-content" initial={{ opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -8 }} transition={{ duration: systemReduced ? 0 : 0.18 }}>
                {tab === "timing" && <>
                  <RangeControl label="Reference tempo" value={brief.motion.tempo_bpm} min={60} max={180} step={1} unit=" BPM" hint="One beat anchors every duration." onChange={(value) => updateMotion("tempo_bpm", value)} />
                  <RangeControl label="Motion energy" value={brief.motion.energy} min={0} max={1} step={0.01} hint="Positions both primary Bézier handles." onChange={(value) => updateMotion("energy", value)} />
                  <RangeControl label="Curve overshoot" value={brief.motion.overshoot} min={0} max={0.3} step={0.01} hint="Raises the final Y control point above 1." onChange={(value) => updateMotion("overshoot", value)} />
                  <RangeControl label="Type scale ratio" value={tokens.typography.scale_ratio} min={1.1} max={1.6} step={0.01} hint="Re-weights each hierarchy stagger." onChange={(value) => setTokens((current) => ({ ...current, typography: { ...current.typography, scale_ratio: value } }))} />
                  <SelectControl label="Stagger direction" value={brief.motion.stagger_direction} options={["reading-order", "reverse", "center-out"]} onChange={(value) => updateMotion("stagger_direction", value as ReferenceBrief["motion"]["stagger_direction"])} />
                  <div className="derived-note"><Timer size={15} /><span>One beat<strong>{spec.tempo.beat_ms} ms</strong></span><span>Standard<strong>{spec.durations_ms.standard} ms</strong></span></div>
                </>}
                {tab === "physics" && <>
                  <RangeControl label="Stiffness" value={brief.motion.stiffness} min={40} max={500} step={1} hint="Spring force per unit displacement (k)." onChange={(value) => updateMotion("stiffness", value)} />
                  <RangeControl label="Damping" value={brief.motion.damping} min={4} max={80} step={0.5} hint="Resistance controls oscillation decay (c)." onChange={(value) => updateMotion("damping", value)} />
                  <RangeControl label="Mass" value={brief.motion.mass} min={0.2} max={3} step={0.05} unit=" kg" hint="Inertia changes natural frequency (m)." onChange={(value) => updateMotion("mass", value)} />
                  <div className="physics-readout">
                    <div><span>REGIME</span><strong>{spec.spring.regime}</strong></div>
                    <div><span>DAMPING RATIO ζ</span><strong>{spec.spring.damping_ratio}</strong></div>
                    <div><span>MEASURED PEAK</span><strong>+{(spec.spring.measured_overshoot * 100).toFixed(2)}%</strong></div>
                    <div><span>0.1% SETTLING</span><strong>{spec.spring.settle_ms} ms</strong></div>
                  </div>
                  <p className="control-footnote"><Check size={13} />Measured from an analytical 240 Hz step response.</p>
                </>}
                {tab === "grammar" && <>
                  <SelectControl label="Content enter" value={brief.grammar.enter} options={["masked-reveal", "scale-in", "opacity-only"]} onChange={(value) => updateGrammar("enter", value as EnterRule)} />
                  <SelectControl label="Content exit" value={brief.grammar.exit} options={["collapse-to-origin", "opacity-only", "clip-away"]} onChange={(value) => updateGrammar("exit", value as ExitRule)} />
                  <SelectControl label="Panel change" value={brief.grammar.panel} options={["clip-wipe", "crossfade", "scale-clip"]} onChange={(value) => updateGrammar("panel", value as PanelRule)} />
                  <SelectControl label="Camera rig" value={brief.camera.rig} options={["dolly-zoom", "snap-pan", "locked-off", "orbital", "crane-rise"]} onChange={(value) => { updateCamera("rig", value as CameraRig); setReplayKey((key) => key + 1); }} />
                  <RangeControl label="Camera intensity" value={brief.camera.intensity} min={0} max={1} step={0.01} hint="Bounds depth and directional travel." onChange={(value) => updateCamera("intensity", value)} />
                  <RangeControl label="Parallax" value={brief.camera.parallax} min={0} max={1} step={0.01} hint="Locked-off always resolves to zero travel." onChange={(value) => updateCamera("parallax", value)} />
                  <SelectControl label="Reduced motion" value={brief.grammar.reduced_motion} options={["opacity-only", "instant"]} onChange={(value) => updateGrammar("reduced_motion", value as ReferenceBrief["grammar"]["reduced_motion"])} />
                </>}
                {tab === "tokens" && <>
                  <label className="text-control"><span>Brand name</span><input value={tokens.brand.name} onChange={(event) => { if (event.target.value) setTokens((current) => ({ ...current, brand: { ...current.brand, name: event.target.value } })); }} /></label>
                  <div className="color-control"><span>Accent token</span><label><input type="color" value={/^#[0-9a-fA-F]{6}$/.test(tokens.color.accent || "") ? tokens.color.accent : "#C6F24E"} onChange={(event) => setTokens((current) => ({ ...current, color: { ...current.color, accent: event.target.value.toUpperCase() } }))} /><code>{tokens.color.accent}</code></label></div>
                  <div className="hierarchy-editor"><span>TYPOGRAPHY HIERARCHY / PX</span>{Object.entries(tokens.typography.hierarchy).map(([level, size]) => <label key={level}><span>{level}</span><input type="number" min="6" max="512" value={size} onChange={(event) => { const value = Number(event.target.value); if (Number.isFinite(value)) setTokens((current) => ({ ...current, typography: { ...current.typography, hierarchy: { ...current.typography.hierarchy, [level]: Math.max(6, Math.min(512, value)) } } })); }} /></label>)}</div>
                  <p className="control-footnote"><Braces size={14} />Import a complete tokens.json to edit all colors, spacing, and font families.</p>
                </>}
              </motion.div>
            </AnimatePresence>
          </aside>
          <div className="preview-panel">
            <div className="preview-panel-toolbar">
              <div className="preview-mode"><Gauge size={14} /><span>COMPOSITION PREVIEW</span></div>
              <div className="preview-actions">
                <button type="button" role="switch" aria-checked={reduced} className={`reduced-toggle ${reduced ? "active" : ""}`} onClick={() => setReducedOverride((value) => !value)} disabled={systemReduced}><span />Reduced motion</button>
                <ReplayButton onClick={() => { setReplayKey((key) => key + 1); setReducedOverride(false); }} />
              </div>
            </div>
            <div className="preview-stage"><BrandPreview spec={spec} tokens={tokens} reduced={reduced} replayKey={replayKey} /></div>
            <div className="spec-strip">
              <div><span>PRIMARY EASE</span><strong>{spec.easing.primary.points.map((point) => point.toFixed(2)).join(" / ")}</strong></div>
              <div><span>EXPRESSIVE</span><strong>{spec.durations_ms.expressive} ms</strong></div>
              <div><span>DISPLAY STAGGER</span><strong>{spec.stagger_ms.typography_levels.display ?? spec.stagger_ms.base} ms</strong></div>
              <div><span>SPRING REST</span><strong>{spec.spring.settle_ms} ms</strong></div>
            </div>
            <div className="plot-panel">
              <div className="plot-panel-header"><div><Sparkles size={14} /><span>RESPONSE INSPECTOR</span></div><div><button type="button" className={plot === "bezier" ? "active" : ""} onClick={() => setPlot("bezier")}>Bézier</button><button type="button" className={plot === "spring" ? "active" : ""} onClick={() => setPlot("spring")}>Spring</button></div></div>
              <BezierPlot spec={spec} mode={plot} />
            </div>
          </div>
        </div>
        <ArtifactViewer artifacts={artifacts} onToast={onToast} />
        <div className="compiler-disclosure"><span>LOCAL BY DEFAULT</span><p>No file leaves your browser. Live preview fingerprints use FNV-1a for speed; the Python CLI emits production SHA-256 fingerprints. ZIP export includes your edited source JSON.</p></div>
      </div>
    </section>
  );
}
