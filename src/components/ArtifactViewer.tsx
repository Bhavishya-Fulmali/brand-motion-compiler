import { useState } from "react";
import { Check, Copy, Download, FileCode2, FileJson2, FileText, LockKeyhole } from "lucide-react";
import type { ArtifactName } from "../motion/engine";
import { copyText, downloadText, formatBytes } from "../utils/transfer";

const descriptions: Record<ArtifactName, string> = {
  "motion-spec.json": "Canonical, machine-readable motion contract with measured spring response and source fingerprints.",
  "motion.css": "Canonical custom properties, grammar-aware keyframes, and reduced-motion behavior.",
  "framer-motion-presets.ts": "Typed easing tuple, spring transition, variants, camera, and stagger helper.",
  "SKILL.md": "Canonical strict instruction set for Claude, generated from the same locked values.",
  "motion-tokens.css": "Compatibility artifact requested by the CLI contract; identical to motion.css.",
  "motion-presets.js": "Dependency-free ESM exports ready for JavaScript and Framer Motion.",
  "CLAUDE_SKILL.md": "Compatibility artifact requested by the CLI contract; identical to SKILL.md.",
};

interface Props {
  artifacts: Record<ArtifactName, string>;
  onToast: (message: string) => void;
}

export function ArtifactViewer({ artifacts, onToast }: Props) {
  const [active, setActive] = useState<ArtifactName>("motion-spec.json");
  const [copied, setCopied] = useState(false);
  const files = Object.keys(artifacts) as ArtifactName[];
  const content = artifacts[active];
  const lines = content.replace(/\n$/, "").split("\n");

  const selectFile = (file: ArtifactName) => {
    setActive(file);
    setCopied(false);
  };

  const copy = async () => {
    try {
      await copyText(content);
      setCopied(true);
      onToast(`${active} copied to clipboard`);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      onToast("Clipboard unavailable — select the code manually");
    }
  };

  return (
    <div className="artifact-viewer">
      <div className="artifact-heading">
        <div>
          <span className="eyebrow eyebrow--dark">OUTPUT / 07 ARTIFACTS</span>
          <h3>One source. Every surface.</h3>
        </div>
        <span className="locked-badge"><LockKeyhole size={13} /> LOCKED SPEC</span>
      </div>
      <div className="artifact-tabs" role="tablist" aria-label="Generated artifacts">
        {files.map((file) => (
          <button key={file} type="button" role="tab" aria-selected={active === file} className={active === file ? "active" : ""} onClick={() => selectFile(file)}>
            {file.endsWith("json") ? <FileJson2 size={14} /> : file.endsWith("md") ? <FileText size={14} /> : <FileCode2 size={14} />}
            {file}
          </button>
        ))}
      </div>
      <div className="artifact-meta">
        <div className="artifact-file-title">
          <strong>{active}</strong>
          <span>{formatBytes(new Blob([content]).size)} · {lines.length} lines</span>
        </div>
        <div className="artifact-actions">
          <button type="button" onClick={copy}>{copied ? <Check size={14} /> : <Copy size={14} />}{copied ? "Copied" : "Copy"}</button>
          <button type="button" onClick={() => { downloadText(content, active); onToast(`${active} downloaded`); }}><Download size={14} />Download</button>
        </div>
      </div>
      <p className="artifact-description">{descriptions[active]}</p>
      <div className="code-window" role="tabpanel">
        <pre aria-label={`Contents of ${active}`}>{lines.map((line, index) => <span className="code-line" key={`${index}-${line.slice(0, 12)}`}><i>{String(index + 1).padStart(3, "0")}</i><code>{line || " "}</code></span>)}</pre>
      </div>
    </div>
  );
}
