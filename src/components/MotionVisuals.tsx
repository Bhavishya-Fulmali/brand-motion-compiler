import { useState } from "react";
import type { CSSProperties } from "react";
import { motion } from "framer-motion";
import { MoveUpRight, RotateCcw } from "lucide-react";
import type { BrandTokens, MotionSpec } from "../motion/engine";

const pointOnBezier = (t: number, points: [number, number, number, number]) => {
  const [x1, y1, x2, y2] = points;
  const mt = 1 - t;
  return {
    x: 3 * mt * mt * t * x1 + 3 * mt * t * t * x2 + t * t * t,
    y: 3 * mt * mt * t * y1 + 3 * mt * t * t * y2 + t * t * t,
  };
};

export function BezierPlot({ spec, mode = "bezier" }: { spec: MotionSpec; mode?: "bezier" | "spring" }) {
  const width = 420;
  const height = 250;
  const left = 30;
  const top = 20;
  const plotW = 360;
  const plotH = 180;
  let path = "";
  let area = "";
  if (mode === "bezier") {
    const coordinates = Array.from({ length: 61 }, (_, index) => pointOnBezier(index / 60, spec.easing.primary.points));
    path = coordinates.map((point, index) => `${index ? "L" : "M"} ${left + point.x * plotW} ${top + (1 - point.y) * plotH}`).join(" ");
    area = `${path} L ${left + plotW} ${top + plotH} L ${left} ${top + plotH} Z`;
  } else {
    const maxTime = Math.max(1, spec.spring.response[spec.spring.response.length - 1]?.t ?? 1);
    const coordinates = spec.spring.response.map((sample) => ({ x: sample.t / maxTime, y: sample.value }));
    path = coordinates.map((point, index) => `${index ? "L" : "M"} ${left + point.x * plotW} ${top + (1 - point.y) * plotH}`).join(" ");
    area = `${path} L ${left + plotW} ${top + plotH} L ${left} ${top + plotH} Z`;
  }
  const p = spec.easing.primary.points;
  return (
    <div className="curve-plot" aria-label={mode === "bezier" ? `Brand easing curve ${spec.easing.primary.css}` : `Measured spring response, ${spec.spring.regime}`}>
      <svg viewBox={`0 0 ${width} ${height}`} role="img">
        <defs>
          <linearGradient id={`curve-fill-${mode}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--acid)" stopOpacity=".24" />
            <stop offset="100%" stopColor="var(--acid)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 0.25, 0.5, 0.75, 1].map((tick) => (
          <g key={tick}>
            <line x1={left} x2={left + plotW} y1={top + tick * plotH} y2={top + tick * plotH} className="plot-grid" />
            <text x={left} x2={left + plotW} y={top + tick * plotH} className="plot-label" transform={`translate(-8 3)`} textAnchor="end">{1 - tick}</text>
          </g>
        ))}
        <line x1={left} x2={left + plotW} y1={top + plotH} y2={top + plotH} className="plot-axis" />
        <line x1={left} x2={left} y1={top} y2={top + plotH} className="plot-axis" />
        <path d={area} fill={`url(#curve-fill-${mode})`} />
        <path d={path} className="plot-path" />
        {mode === "bezier" && <>
          <line x1={left} y1={top + plotH} x2={left + p[0] * plotW} y2={top + (1 - p[1]) * plotH} className="plot-handle" />
          <line x1={left + plotW} y1={top} x2={left + p[2] * plotW} y2={top + (1 - p[3]) * plotH} className="plot-handle" />
          <circle cx={left + p[0] * plotW} cy={top + (1 - p[1]) * plotH} r="5" className="plot-point" />
          <circle cx={left + p[2] * plotW} cy={top + (1 - p[3]) * plotH} r="5" className="plot-point" />
        </>}
        <circle cx={left} cy={top + plotH} r="4" className="plot-endpoint" />
        <circle cx={left + plotW} cy={top} r="4" className="plot-endpoint" />
        <text x={left} y={height - 10} className="plot-label">0</text>
        <text x={left + plotW} y={height - 10} textAnchor="end" className="plot-label">{mode === "bezier" ? "1.0 / PROGRESS" : `${Math.max(...spec.spring.response.map((sample) => sample.t)).toFixed(0)} MS`}</text>
      </svg>
      <div className="curve-caption">
        <span>{mode === "bezier" ? spec.easing.primary.css : `${spec.spring.regime} · ζ ${spec.spring.damping_ratio}`}</span>
        <span>{mode === "bezier" ? `${spec.durations_ms.standard} ms` : `${spec.spring.settle_ms} ms to rest`}</span>
      </div>
    </div>
  );
}

function ContourField() {
  return (
    <svg className="contour-field" viewBox="0 0 600 500" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="field-glow">
          <stop offset="0" stopColor="var(--acid)" stopOpacity=".2" />
          <stop offset="1" stopColor="var(--acid)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="340" cy="210" r="210" fill="url(#field-glow)" />
      {Array.from({ length: 11 }, (_, index) => (
        <path
          key={index}
          d={`M ${-50 + index * 7} ${410 - index * 21} C ${80 + index * 9} ${180 - index * 5}, ${250 - index * 4} ${460 - index * 28}, ${360 + index * 3} ${260 - index * 12} S ${570 - index * 6} ${70 + index * 11}, ${680 - index * 4} ${160 + index * 4}`}
          fill="none"
          stroke="currentColor"
          strokeOpacity={0.13 + index * 0.018}
          strokeWidth="1"
        />
      ))}
      <line x1="0" y1="250" x2="600" y2="250" stroke="currentColor" strokeOpacity=".12" />
      <line x1="300" y1="0" x2="300" y2="500" stroke="currentColor" strokeOpacity=".12" />
      <circle cx="360" cy="210" r="5" fill="var(--acid)" />
      <circle cx="360" cy="210" r="18" fill="none" stroke="var(--acid)" strokeOpacity=".5" />
    </svg>
  );
}

interface PreviewProps {
  spec: MotionSpec;
  tokens: BrandTokens;
  reduced: boolean;
  replayKey: number;
  compact?: boolean;
}

export function BrandPreview({ spec, tokens, reduced, replayKey, compact = false }: PreviewProps) {
  const [springOffset, setSpringOffset] = useState(0);
  const ease = spec.easing.primary.points;
  const standard = reduced ? Math.min(spec.durations_ms.micro, 80) / 1000 : spec.durations_ms.standard / 1000;
  const enter = spec.grammar.rules.find((rule) => rule.id === "content-enter")?.use;
  const hidden = reduced || enter === "opacity-only" ? { opacity: 0 } : enter === "scale-in" ? { opacity: 0, scale: 0.96 } : { opacity: 0, y: 18, clipPath: "inset(0 0 100% 0)" };
  const visible = reduced || enter === "opacity-only" ? { opacity: 1 } : enter === "scale-in" ? { opacity: 1, scale: 1 } : { opacity: 1, y: 0, clipPath: "inset(0 0 0% 0)" };
  const delay = reduced ? 0 : (spec.stagger_ms.typography_levels.display ?? spec.stagger_ms.base) / 1000;
  const cameraInitial = reduced ? { opacity: 0 } : { opacity: 0, scale: spec.camera.scale_from, x: `${spec.camera.translate_percent}%` };
  const cameraAnimate = reduced ? { opacity: 1 } : { opacity: 1, scale: spec.camera.scale_to, x: "0%" };
  return (
    <div className={`brand-preview ${compact ? "brand-preview--compact" : ""}`} style={{ "--brand-accent": tokens.color.accent || "#C6F24E" } as CSSProperties}>
      <div className="preview-chrome">
        <span><i /> LIVE SPEC</span>
        <span>{spec.tempo.bpm} BPM&nbsp;&nbsp; / &nbsp;&nbsp;{spec.camera.rig.toUpperCase()}</span>
      </div>
      <motion.div
        key={`camera-${replayKey}`}
        className="preview-scene"
        initial={cameraInitial}
        animate={cameraAnimate}
        transition={{ duration: reduced ? standard : spec.durations_ms.camera / 1000, ease: reduced ? "linear" : ease }}
      >
        <ContourField />
        <div className="preview-coordinate">44° 03′ 18″ N<br />FIELD STUDY / 004</div>
        <div className="preview-title-wrap">
          {["FIELD", "NOTES"].map((line, index) => (
            <div className="preview-mask" key={line}>
              <motion.div
                className={`preview-title ${index === 1 ? "preview-title--outline" : ""}`}
                initial={hidden}
                animate={visible}
                transition={{ duration: standard, ease: reduced ? "linear" : ease, delay: delay * index }}
              >{line}</motion.div>
            </div>
          ))}
        </div>
        <motion.div
          className="preview-footer-copy"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: standard, delay: reduced ? 0 : delay * 2.4 }}
        >
          <span>A reference is not a vibe.<br />It is a system of decisions.</span>
          <MoveUpRight size={compact ? 18 : 24} strokeWidth={1.4} />
        </motion.div>
      </motion.div>
      <div className="preview-transport">
        <button
          type="button"
          onClick={() => setSpringOffset((value) => value ? 0 : compact ? 34 : 62)}
          aria-label="Move the chip to test the compiled spring"
        >
          <span className="spring-track">
            <motion.span
              className="spring-chip"
              animate={{ x: reduced ? 0 : springOffset }}
              transition={reduced ? { duration: 0 } : { type: "spring", stiffness: spec.spring.stiffness, damping: spec.spring.damping, mass: spec.spring.mass, restDelta: spec.spring.rest_delta }}
            />
          </span>
          TEST SPRING
        </button>
        <span>{spec.spring.regime} / {spec.spring.settle_ms} MS</span>
      </div>
    </div>
  );
}

export function ReplayButton({ onClick }: { onClick: () => void }) {
  return <button type="button" className="icon-text-button" onClick={onClick}><RotateCcw size={14} /> Replay</button>;
}
