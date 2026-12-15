import { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion, useScroll, useTransform } from "framer-motion";
import { ArrowDown, ArrowRight, Check, Clipboard, GitBranch, Menu, PackageOpen, X } from "lucide-react";
import { compileArtifacts, command, sampleInputs } from "./motion/engine";
import { copyText } from "./utils/transfer";
import { BrandPreview } from "./components/MotionVisuals";
import { CompilerLab } from "./components/CompilerLab";
import { ArchitectureSection, GrammarSection, ProblemSection, QuickstartSection, SkillSection } from "./components/ContentSections";

function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><i /><i /><i /><i /></span>;
}

export default function App() {
  const initial = useMemo(sampleInputs, []);
  const [tokens, setTokens] = useState(initial.tokens);
  const [brief, setBrief] = useState(initial.brief);
  const [toast, setToast] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const [heroReplay, setHeroReplay] = useState(0);
  const [copied, setCopied] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const reduced = useReducedMotion() ?? false;
  const { spec, artifacts } = useMemo(() => compileArtifacts(tokens, brief), [tokens, brief]);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 150]);
  const heroScale = useTransform(scrollYProgress, [0, 1], [1, 0.88]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.85], [1, 0.15]);
  const visualY = useTransform(scrollYProgress, [0, 1], [0, -80]);
  const toastTimer = useRef<number | undefined>(undefined);

  const showToast = (message: string) => {
    setToast(message);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(""), 3200);
  };

  const copyCommand = async () => {
    try {
      await copyText(command);
      setCopied(true);
      showToast("Quickstart command copied");
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      showToast("Clipboard unavailable — command remains selectable");
    }
  };

  const headline = ["YOUR BRAND", "IS NOT", "EASE-IN-OUT."];
  const nav = [["Model", "#model"], ["Compiler", "#compiler"], ["Grammar", "#grammar"], ["Quickstart", "#quickstart"]];

  return (
    <div className="site" id="top">
      <header className="site-header">
        <a className="wordmark" href="#top" aria-label="brand-motion-compiler home"><BrandMark /><span>brand-motion-<br /><strong>compiler</strong></span></a>
        <nav className={menuOpen ? "open" : ""} aria-label="Primary navigation">
          {nav.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
          <a className="nav-mobile-cta" href="#compiler" onClick={() => setMenuOpen(false)}>Open compiler <ArrowRight size={14} /></a>
        </nav>
        <div className="header-right"><span>MIT / V1.0.0</span><a href="#compiler">Open compiler <ArrowRight size={14} /></a></div>
        <button type="button" className="menu-button" onClick={() => setMenuOpen((open) => !open)} aria-expanded={menuOpen} aria-label={menuOpen ? "Close navigation" : "Open navigation"}>{menuOpen ? <X /> : <Menu />}</button>
      </header>

      <main>
        <section className="hero" ref={heroRef}>
          <div className="hero-grid" aria-hidden="true" />
          <div className="hero-orbit hero-orbit--one" aria-hidden="true" />
          <div className="hero-orbit hero-orbit--two" aria-hidden="true" />
          <motion.div className="hero-inner" style={reduced ? undefined : { y: heroY, scale: heroScale, opacity: heroOpacity }}>
            <div className="hero-copy">
              <motion.div className="hero-kicker" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.5 }}><span>OPEN-SOURCE MOTION INFRASTRUCTURE</span><i /><span>PYTHON 3 + CLAUDE SKILL</span></motion.div>
              <h1>{headline.map((line, index) => <span className={`headline-mask ${index === 1 ? "headline-serif" : ""}`} key={line}><motion.span initial={reduced ? { opacity: 0 } : { y: "110%", rotate: 2 }} animate={reduced ? { opacity: 1 } : { y: "0%", rotate: 0 }} transition={{ duration: reduced ? 0.01 : 0.85, delay: reduced ? 0 : 0.12 + index * 0.11, ease: spec.easing.primary.points }}>{line}</motion.span></span>)}</h1>
              <motion.p className="hero-description" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.6, delay: reduced ? 0 : 0.52 }}>Compile design tokens and reference metadata into a <strong>locked motion language</strong> for CSS, Framer Motion, and Claude. No more default springs. No more anonymous easing.</motion.p>
              <motion.div className="hero-actions" initial={{ opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: reduced ? 0 : 0.6, delay: reduced ? 0 : 0.62 }}><a href="#compiler" className="button button--dark">Compile your brand <ArrowRight size={17} /></a><a href="#quickstart" className="text-link">Read the quickstart <ArrowDown size={15} /></a></motion.div>
              <motion.div className="hero-command" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: reduced ? 0 : 0.78 }}><div><span>$</span><code>python3 src/compiler.py --tokens … --brief …</code></div><button type="button" onClick={copyCommand} aria-label="Copy full quickstart command">{copied ? <Check size={15} /> : <Clipboard size={15} />}{copied ? "Copied" : "Copy"}</button></motion.div>
            </div>
            <motion.div className="hero-visual" style={reduced ? undefined : { y: visualY }} initial={reduced ? { opacity: 0 } : { opacity: 0, x: 60, rotate: 2 }} animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0, rotate: 0 }} transition={{ duration: reduced ? 0.01 : 0.9, delay: reduced ? 0 : 0.3, ease: spec.easing.primary.points }}>
              <div className="hero-visual-label"><span>LIVE COMPILATION / 001</span><button type="button" onClick={() => setHeroReplay((key) => key + 1)}>REPLAY <RotateGlyph /></button></div>
              <BrandPreview spec={spec} tokens={tokens} reduced={reduced} replayKey={heroReplay} compact />
              <motion.div className="hero-floating-spec" animate={reduced ? undefined : { y: [0, -6, 0] }} transition={{ duration: 5, repeat: Infinity, ease: "easeInOut" }}><span>LOCKED OUTPUT</span><strong>{spec.easing.primary.css}</strong><div><i /><code>{spec.durations_ms.standard} ms / {spec.spring.regime}</code></div></motion.div>
            </motion.div>
          </motion.div>
          <div className="hero-bottom">
            <div className="hero-proof"><span><PackageOpen size={15} />7 GENERATED ARTIFACTS</span><span>0 PYTHON DEPENDENCIES</span><span>1 LOCKED SOURCE OF TRUTH</span></div>
            <a href="#model" className="scroll-cue"><span>SCROLL TO DECOMPILE</span><ArrowDown size={16} /></a>
          </div>
        </section>

        <ProblemSection spec={spec} />
        <ArchitectureSection />
        <CompilerLab tokens={tokens} brief={brief} spec={spec} artifacts={artifacts} setTokens={setTokens} setBrief={setBrief} onToast={showToast} />
        <GrammarSection spec={spec} />
        <SkillSection spec={spec} artifacts={artifacts} onToast={showToast} />
        <QuickstartSection onToast={showToast} />
      </main>

      <footer className="site-footer"><a className="wordmark wordmark--footer" href="#top"><BrandMark /><span>brand-motion-<strong>compiler</strong></span></a><p>Design tokens in. A point of view out.</p><div><span>MIT LICENSE</span><span>NO TELEMETRY</span><span>BUILT FOR THE OPEN WEB</span></div><GitBranch size={18} aria-label="Open-source project" /></footer>
      <AnimatePresence>{toast && <motion.div className="toast" role="status" initial={{ opacity: 0, y: 24, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.98 }} transition={{ duration: reduced ? 0 : 0.24 }}><Check size={16} /><span>{toast}</span><button type="button" onClick={() => setToast("")} aria-label="Dismiss notification"><X size={14} /></button></motion.div>}</AnimatePresence>
    </div>
  );
}

function RotateGlyph() {
  return <svg width="13" height="13" viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M13.5 5.5A6 6 0 1 0 14 9" stroke="currentColor" strokeWidth="1.3" /><path d="M10.5 5.5h3.5V2" stroke="currentColor" strokeWidth="1.3" /></svg>;
}
