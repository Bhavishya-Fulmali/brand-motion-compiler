#!/usr/bin/env python3
"""Compile design tokens and reference metadata into a locked motion language.

The compiler intentionally uses only the Python standard library. Import
``compile_package`` for programmatic use, or run this file as a CLI::

    python3 src/compiler.py \
      --tokens examples/sample-brand/tokens.json \
      --brief examples/sample-brand/reference-brief.json

All generated values are derived from the two inputs. No network, video decoder,
or third-party animation package is required.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import sys
from pathlib import Path
from typing import Any, Mapping, Optional, Sequence, Union

VERSION = "1.0.0"
SCHEMA_VERSION = "1.0"
CAMERA_RIGS = {"dolly-zoom", "snap-pan", "locked-off", "orbital", "crane-rise"}
ENTER_RULES = {"masked-reveal", "scale-in", "opacity-only"}
EXIT_RULES = {"collapse-to-origin", "opacity-only", "clip-away"}
PANEL_RULES = {"clip-wipe", "crossfade", "scale-clip"}
REDUCED_MOTION_RULES = {"opacity-only", "instant"}


class CompilerError(ValueError):
    """A readable input or compilation error suitable for CLI output."""


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def number(value: Any, path: str, low: float, high: float) -> float:
    """Return a finite number in an inclusive range, rejecting booleans."""
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        raise CompilerError(f"{path} must be a number")
    result = float(value)
    if not math.isfinite(result) or not low <= result <= high:
        raise CompilerError(f"{path} must be between {low:g} and {high:g}")
    return result


def text(mapping: Mapping[str, Any], key: str, path: str) -> str:
    value = mapping.get(key)
    if not isinstance(value, str) or not value.strip():
        raise CompilerError(f"{path}.{key} must be a non-empty string")
    return value.strip()


def section(mapping: Mapping[str, Any], key: str, path: str) -> Mapping[str, Any]:
    value = mapping.get(key)
    if not isinstance(value, Mapping):
        raise CompilerError(f"{path}.{key} must be an object")
    return value


def choice(mapping: Mapping[str, Any], key: str, allowed: set[str], path: str) -> str:
    value = text(mapping, key, path)
    if value not in allowed:
        raise CompilerError(f"{path}.{key} must be one of: {', '.join(sorted(allowed))}")
    return value


def slugify(value: str) -> str:
    slug = re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")
    return slug or "brand"


def load_json(path: Union[str, Path]) -> dict[str, Any]:
    source = Path(path)
    try:
        with source.open("r", encoding="utf-8") as handle:
            value = json.load(handle)
    except FileNotFoundError as exc:
        raise CompilerError(f"input file not found: {source}") from exc
    except json.JSONDecodeError as exc:
        raise CompilerError(
            f"invalid JSON in {source} at line {exc.lineno}, column {exc.colno}: {exc.msg}"
        ) from exc
    if not isinstance(value, dict):
        raise CompilerError(f"{source} must contain a JSON object")
    return value


def validate_inputs(tokens: Mapping[str, Any], brief: Mapping[str, Any]) -> None:
    """Fail early with precise paths instead of emitting a partial package."""
    brand = section(tokens, "brand", "tokens")
    text(brand, "name", "tokens.brand")
    text(brand, "id", "tokens.brand")
    typography = section(tokens, "typography", "tokens")
    number(typography.get("base_size_px"), "tokens.typography.base_size_px", 6, 256)
    number(typography.get("scale_ratio"), "tokens.typography.scale_ratio", 1.01, 2.5)
    hierarchy = section(typography, "hierarchy", "tokens.typography")
    if not hierarchy:
        raise CompilerError("tokens.typography.hierarchy must not be empty")
    for name, size in hierarchy.items():
        if not re.fullmatch(r"[a-z][a-z0-9-]*", name):
            raise CompilerError(f"invalid typography level name: {name!r}")
        number(size, f"tokens.typography.hierarchy.{name}", 6, 512)
    spacing = section(tokens, "spacing", "tokens")
    number(spacing.get("unit_px"), "tokens.spacing.unit_px", 1, 128)
    section(tokens, "color", "tokens")

    motion = section(brief, "motion", "brief")
    number(motion.get("tempo_bpm"), "brief.motion.tempo_bpm", 30, 240)
    number(motion.get("energy"), "brief.motion.energy", 0, 1)
    number(motion.get("stiffness"), "brief.motion.stiffness", 1, 2000)
    number(motion.get("damping"), "brief.motion.damping", 0.1, 500)
    number(motion.get("mass"), "brief.motion.mass", 0.01, 20)
    number(motion.get("overshoot"), "brief.motion.overshoot", 0, 0.65)
    if motion.get("stagger_direction", "reading-order") not in {
        "reading-order", "reverse", "center-out"
    }:
        raise CompilerError("brief.motion.stagger_direction has an unsupported value")

    camera = section(brief, "camera", "brief")
    choice(camera, "rig", CAMERA_RIGS, "brief.camera")
    number(camera.get("intensity"), "brief.camera.intensity", 0, 1)
    number(camera.get("parallax"), "brief.camera.parallax", 0, 1)
    number(camera.get("snap_pan_degrees"), "brief.camera.snap_pan_degrees", 0, 90)

    grammar = section(brief, "grammar", "brief")
    choice(grammar, "enter", ENTER_RULES, "brief.grammar")
    choice(grammar, "exit", EXIT_RULES, "brief.grammar")
    choice(grammar, "panel", PANEL_RULES, "brief.grammar")
    choice(grammar, "reduced_motion", REDUCED_MOTION_RULES, "brief.grammar")


def spring_position(
    seconds: float, stiffness: float, damping: float, mass: float
) -> float:
    """Analytical unit-step response: position 0 moves toward position 1.

    Supports underdamped, critically damped, and overdamped systems. This keeps
    generated spring metadata truthful even when a brief is unusually weighted.
    """
    omega = math.sqrt(stiffness / mass)
    zeta = damping / (2 * math.sqrt(stiffness * mass))
    if zeta < 0.999999:
        damped = omega * math.sqrt(1 - zeta * zeta)
        envelope = math.exp(-zeta * omega * seconds)
        return 1 - envelope * (
            math.cos(damped * seconds)
            + (zeta * omega / damped) * math.sin(damped * seconds)
        )
    if zeta <= 1.000001:
        return 1 - math.exp(-omega * seconds) * (1 + omega * seconds)
    root = math.sqrt(zeta * zeta - 1)
    slow = omega * (zeta - root)
    fast = omega * (zeta + root)
    return 1 + (slow * math.exp(-fast * seconds) - fast * math.exp(-slow * seconds)) / (
        fast - slow
    )


def measure_spring(stiffness: float, damping: float, mass: float) -> dict[str, Any]:
    """Measure settling and overshoot from the real response at 240 Hz."""
    omega = math.sqrt(stiffness / mass)
    critical = 2 * math.sqrt(stiffness * mass)
    zeta = damping / critical
    step = 1 / 240
    max_seconds = 8.0
    values = [spring_position(i * step, stiffness, damping, mass) for i in range(int(max_seconds / step) + 1)]
    peak = max(values)
    last_outside = 0
    for index, value in enumerate(values):
        if abs(value - 1) > 0.001:
            last_outside = index
    settle_ms = round(min(max_seconds, (last_outside + 1) * step) * 1000)
    preview_ms = max(400, min(2400, settle_ms + 120))
    samples = []
    for index in range(33):
        at = preview_ms / 32 / 1000 * index
        samples.append({"t": round(at * 1000, 1), "value": round(spring_position(at, stiffness, damping, mass), 5)})
    regime = "underdamped" if zeta < 0.999999 else "critically-damped" if zeta <= 1.000001 else "overdamped"
    return {
        "stiffness": round(stiffness, 4),
        "damping": round(damping, 4),
        "mass": round(mass, 4),
        "damping_ratio": round(zeta, 5),
        "critical_damping": round(critical, 5),
        "natural_frequency_rad_s": round(omega, 5),
        "regime": regime,
        "settle_ms": settle_ms,
        "measured_overshoot": round(max(0, peak - 1), 5),
        "rest_delta": 0.001,
        "response": samples,
    }


def fingerprint(value: Mapping[str, Any]) -> str:
    canonical = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    return "sha256:" + hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def compile_spec(tokens: Mapping[str, Any], brief: Mapping[str, Any]) -> dict[str, Any]:
    """Pure compilation function; useful for tests and other build tools."""
    validate_inputs(tokens, brief)
    brand = tokens["brand"]
    typography = tokens["typography"]
    hierarchy = typography["hierarchy"]
    motion = brief["motion"]
    camera = brief["camera"]
    grammar = brief["grammar"]

    tempo = float(motion["tempo_bpm"])
    energy = float(motion["energy"])
    overshoot = float(motion["overshoot"])
    beat_ms = 60000 / tempo
    micro = round(clamp(beat_ms * 0.18 / (0.85 + energy * 0.3), 60, 160))
    standard = round(clamp(beat_ms * (0.75 - energy * 0.15), 220, 700))
    durations = {
        "micro": micro,
        "exit": round(standard * 0.68),
        "standard": standard,
        "expressive": round(standard * 1.65),
        "camera": round(clamp(beat_ms * 1.5, 500, 1400)),
        "beat": round(beat_ms),
    }

    x1 = clamp(0.18 + 0.14 * (1 - energy), 0.05, 0.95)
    y1 = clamp(0.72 + 0.18 * energy, 0, 1.2)
    x2 = clamp(0.22 + 0.12 * (1 - energy), 0.05, 0.95)
    primary = [round(x1, 4), round(y1, 4), round(x2, 4), round(1 + overshoot, 4)]
    curves = {
        "primary": primary,
        "exit": [round(clamp(0.55 + energy * 0.2, 0, 0.95), 4), 0.0, round(clamp(0.9 - energy * 0.12, 0.05, 0.95), 4), round(0.18 + energy * 0.12, 4)],
        "linear": [0.0, 0.0, 1.0, 1.0],
    }

    ratio = float(typography["scale_ratio"])
    base_size = float(typography["base_size_px"])
    base_stagger = round(clamp(beat_ms * 0.055 * ((ratio - 1) / 0.25), 8, 80))
    stagger_levels: dict[str, int] = {}
    ordered_levels = sorted(hierarchy, key=lambda name: float(hierarchy[name]), reverse=True)
    for name in ordered_levels:
        exponent = math.log(float(hierarchy[name]) / base_size, ratio)
        weight = clamp(1 + 0.18 * exponent, 0.65, 1.9)
        stagger_levels[name] = round(base_stagger * weight)
    stagger = {
        "base": base_stagger,
        "direction": motion.get("stagger_direction", "reading-order"),
        "typography_levels": stagger_levels,
        "order": ordered_levels,
        "formula": "base * clamp(1 + 0.18 * log(level_px / base_px, scale_ratio), 0.65, 1.9)",
    }

    spring = measure_spring(float(motion["stiffness"]), float(motion["damping"]), float(motion["mass"]))
    intensity = float(camera["intensity"])
    parallax = float(camera["parallax"])
    rig = camera["rig"]
    scale_from, scale_to = 1.0, 1.0
    if rig == "dolly-zoom":
        scale_from = 1 + intensity * 0.08
        scale_to = 1 - intensity * 0.035
        translate = intensity * parallax * 8
    elif rig == "snap-pan":
        translate = min(18.0, float(camera["snap_pan_degrees"]) * 0.35 * intensity)
    elif rig == "locked-off":
        translate = 0.0
    elif rig == "orbital":
        scale_from = 1 + intensity * 0.02
        translate = intensity * parallax * 6
    else:  # crane-rise
        scale_from = 1 + intensity * 0.02
        translate = intensity * parallax * 5
    camera_spec = {
        "rig": rig,
        "intensity": intensity,
        "parallax": parallax,
        "snap_pan_degrees": float(camera["snap_pan_degrees"]),
        "duration_ms": durations["camera"],
        "easing": "primary",
        "scale_from": round(scale_from, 4),
        "scale_to": round(scale_to, 4),
        "translate_percent": round(translate, 4),
        "rules": [
            "Use one camera move per narrative beat; never stack rigs.",
            "Preserve the subject focal point while depth or framing changes.",
            "Disable spatial camera movement when reduced motion is requested.",
        ],
    }

    transition_rules = [
        {"id": "content-enter", "when": "new content enters the reading flow", "use": grammar["enter"], "duration_ms": durations["standard"], "easing": "primary", "stagger": "typography_levels"},
        {"id": "content-exit", "when": "content leaves before the next state", "use": grammar["exit"], "duration_ms": durations["exit"], "easing": "exit", "stagger": "none"},
        {"id": "panel-change", "when": "a panel or route changes context", "use": grammar["panel"], "duration_ms": durations["expressive"], "easing": "primary", "stagger": "none"},
        {"id": "physical-object", "when": "an object responds to drag or direct manipulation", "use": "brand-spring", "spring": {"stiffness": spring["stiffness"], "damping": spring["damping"], "mass": spring["mass"]}},
        {"id": "reduced-motion", "when": "prefers-reduced-motion is reduce", "use": grammar["reduced_motion"], "duration_ms": 1 if grammar["reduced_motion"] == "instant" else durations["micro"], "stagger": "none"},
    ]

    return {
        "schema_version": SCHEMA_VERSION,
        "package": {
            "name": f"{slugify(str(brand['id']))}-motion-language",
            "compiler_version": VERSION,
            "brand": brand["name"],
            "locked": True,
            "license": "MIT",
        },
        "sources": {"tokens": fingerprint(tokens), "reference_brief": fingerprint(brief)},
        "tempo": {"bpm": tempo, "beat_ms": round(beat_ms, 3), "energy": energy},
        "durations_ms": durations,
        "easing": {
            name: {"points": points, "css": "cubic-bezier(" + ", ".join(f"{point:g}" for point in points) + ")"}
            for name, points in curves.items()
        },
        "spring": spring,
        "stagger_ms": stagger,
        "camera": camera_spec,
        "grammar": {
            "rules": transition_rules,
            "banned": [
                "generic ease or ease-in-out",
                "unmodified default spring parameters",
                "sliding panels from screen edges",
                "uniform delay for every typography level",
                "infinite decorative motion",
                "stacking multiple camera rigs",
            ],
        },
        "typography": {"base_size_px": base_size, "scale_ratio": ratio, "hierarchy": hierarchy},
        "reduced_motion": {"strategy": grammar["reduced_motion"], "allow_transform": False, "allow_camera": False, "allow_stagger": False},
    }


def css_font_stack(value: Any) -> str:
    """Serialize a comma-separated font stack without quoting generic families."""
    families: list[str] = []
    generics = {"serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-serif", "ui-sans-serif", "ui-monospace"}
    for raw_family in str(value).replace("\n", " ").split(","):
        family = raw_family.strip()
        if not family:
            continue
        if family.lower() in generics or re.fullmatch(r"[a-zA-Z0-9_-]+", family):
            families.append(family)
        else:
            escaped = family.replace("\\", "\\\\").replace('"', '\\"')
            families.append(f'"{escaped}"')
    return ", ".join(families) if families else "sans-serif"


def grammar_use(spec: Mapping[str, Any], rule_id: str) -> str:
    return next(str(rule["use"]) for rule in spec["grammar"]["rules"] if rule["id"] == rule_id)


def variant_states(spec: Mapping[str, Any]) -> dict[str, dict[str, Any]]:
    """Resolve grammar names into real CSS/Framer Motion state properties."""
    enter = grammar_use(spec, "content-enter")
    leave = grammar_use(spec, "content-exit")
    panel = grammar_use(spec, "panel-change")
    if enter == "scale-in":
        enter_hidden, enter_visible = {"opacity": 0, "scale": 0.96}, {"opacity": 1, "scale": 1}
    elif enter == "opacity-only":
        enter_hidden, enter_visible = {"opacity": 0}, {"opacity": 1}
    else:
        enter_hidden = {"opacity": 0, "y": "0.35em", "clipPath": "inset(0 0 100% 0)"}
        enter_visible = {"opacity": 1, "y": 0, "clipPath": "inset(0 0 0% 0)"}
    if leave == "opacity-only":
        exit_state = {"opacity": 0}
    elif leave == "clip-away":
        exit_state = {"opacity": 0, "clipPath": "inset(0 0 100% 0)"}
    else:
        exit_state = {"opacity": 0, "scale": 0.985, "clipPath": "inset(0 0 100% 0)"}
    if panel == "crossfade":
        panel_hidden, panel_visible = {"opacity": 0}, {"opacity": 1}
    elif panel == "scale-clip":
        panel_hidden = {"opacity": 0, "scale": 0.96, "clipPath": "inset(8% 8% 8% 8%)"}
        panel_visible = {"opacity": 1, "scale": 1, "clipPath": "inset(0% 0% 0% 0%)"}
    else:
        panel_hidden = {"opacity": 0, "scale": 0.985, "clipPath": "inset(0 100% 0 0)"}
        panel_visible = {"opacity": 1, "scale": 1, "clipPath": "inset(0 0% 0 0)"}
    return {
        "enter_hidden": enter_hidden, "enter_visible": enter_visible, "exit": exit_state,
        "panel_hidden": panel_hidden, "panel_visible": panel_visible,
    }


def css_declarations(state: Mapping[str, Any]) -> str:
    declarations: list[str] = []
    if "opacity" in state:
        declarations.append(f"opacity: {state['opacity']}")
    if "clipPath" in state:
        declarations.append(f"clip-path: {state['clipPath']}")
    transforms: list[str] = []
    if "y" in state:
        value = "0" if state["y"] == 0 else str(state["y"])
        transforms.append(f"translateY({value})")
    if "scale" in state:
        transforms.append(f"scale({state['scale']})")
    if transforms:
        declarations.append("transform: " + " ".join(transforms))
    return "; ".join(declarations)


def render_css(spec: Mapping[str, Any], tokens: Mapping[str, Any]) -> str:
    durations = spec["durations_ms"]
    easing = spec["easing"]
    spring = spec["spring"]
    stagger = spec["stagger_ms"]
    states = variant_states(spec)
    reduced_duration = next(rule["duration_ms"] for rule in spec["grammar"]["rules"] if rule["id"] == "reduced-motion")
    lines = [
        "/* Generated by brand-motion-compiler. Do not hand-edit; recompile instead. */",
        ":root {",
        "  /* Locked brand easing */",
    ]
    for name, curve in easing.items():
        lines.append(f"  --ease-brand-{name}: {curve['css']};")
    lines.append("  /* Tempo-derived durations */")
    for name, value in durations.items():
        lines.append(f"  --duration-{name}: {value}ms;")
    lines.extend([
        "  /* Physical response */",
        f"  --spring-stiffness: {spring['stiffness']:g};",
        f"  --spring-damping: {spring['damping']:g};",
        f"  --spring-mass: {spring['mass']:g};",
        f"  --spring-settle: {spring['settle_ms']}ms;",
        f"  --stagger-base: {stagger['base']}ms;",
    ])
    for name, value in stagger["typography_levels"].items():
        lines.append(f"  --stagger-{name}: {value}ms;")
    lines.append("  /* Source design tokens */")
    for name, value in tokens["color"].items():
        safe_name = re.sub(r"[^a-zA-Z0-9-]", "-", name)
        lines.append(f"  --color-{safe_name}: {str(value).strip()};")
    for name, value in tokens["typography"]["hierarchy"].items():
        lines.append(f"  --type-{name}: {value}px;")
    for name, value in tokens["typography"].get("families", {}).items():
        lines.append(f"  --font-{name}: {css_font_stack(value)};")
    lines.extend([
        f"  --camera-rig-scale-from: {spec['camera']['scale_from']:g};",
        f"  --camera-rig-scale-to: {spec['camera']['scale_to']:g};",
        f"  --camera-rig-translate: {spec['camera']['translate_percent']:g}%;",
        "}",
        "",
        ".brand-motion-enter {",
        "  animation: brand-content-enter var(--duration-standard) var(--ease-brand-primary) both;",
        "}",
        "",
        ".brand-motion-stagger > * {",
        "  animation-delay: calc(var(--stagger-base) * var(--motion-index, 0));",
        "}",
        "",
        ".brand-motion-panel {",
        "  animation: brand-panel-change var(--duration-expressive) var(--ease-brand-primary) both;",
        "}",
        "",
        "@keyframes brand-content-enter {",
        f"  from {{ {css_declarations(states['enter_hidden'])}; }}",
        f"  to {{ {css_declarations(states['enter_visible'])}; }}",
        "}",
        "",
        "@keyframes brand-panel-change {",
        f"  from {{ {css_declarations(states['panel_hidden'])}; }}",
        f"  to {{ {css_declarations(states['panel_visible'])}; }}",
        "}",
        "",
        "@media (prefers-reduced-motion: reduce) {",
        "  .brand-motion-enter, .brand-motion-panel {",
        "    animation-name: brand-reduced-fade;",
        f"    animation-duration: {reduced_duration}ms;",
        "    animation-timing-function: linear;",
        "  }",
        "  .brand-motion-stagger > * { animation-delay: 0ms; }",
        "}",
        "",
        "@keyframes brand-reduced-fade {",
        "  from { opacity: 0; }",
        "  to { opacity: 1; }",
        "}",
        "",
    ])
    return "\n".join(lines)


def js_value(value: Any) -> str:
    return json.dumps(value, indent=2, ensure_ascii=False)


def render_js(spec: Mapping[str, Any]) -> str:
    points = spec["easing"]["primary"]["points"]
    exit_points = spec["easing"]["exit"]["points"]
    spring = spec["spring"]
    durations = spec["durations_ms"]
    staggers = spec["stagger_ms"]["typography_levels"]
    camera = spec["camera"]
    states = variant_states(spec)
    reduced_duration = next(rule["duration_ms"] for rule in spec["grammar"]["rules"] if rule["id"] == "reduced-motion")
    default_level = "body" if "body" in staggers else next(iter(staggers))
    return f"""// Generated by brand-motion-compiler. Do not hand-edit; recompile instead.
// Framer Motion-compatible ESM presets; no runtime dependency in this file.
export const motionSpec = {js_value(spec)};

export const brandEase = {js_value(points)};
export const exitEase = {js_value(exit_points)};
export const brandSpring = {{ type: 'spring', stiffness: {spring['stiffness']:g}, damping: {spring['damping']:g}, mass: {spring['mass']:g}, restDelta: {spring['rest_delta']:g} }};
export const durations = {js_value(durations)};
export const typographyStagger = {js_value(staggers)};

export const revealVariants = {{
  hidden: {js_value(states['enter_hidden'])},
  visible: {{ ...{js_value(states['enter_visible'])},
    transition: {{ duration: {durations['standard'] / 1000:g}, ease: brandEase }}
  }},
  exit: {{ ...{js_value(states['exit'])},
    transition: {{ duration: {durations['exit'] / 1000:g}, ease: exitEase }}
  }}
}};

export const panelVariants = {{
  hidden: {js_value(states['panel_hidden'])},
  visible: {{ ...{js_value(states['panel_visible'])},
    transition: {{ duration: {durations['expressive'] / 1000:g}, ease: brandEase }}
  }},
  exit: {{ opacity: 0, transition: {{ duration: {durations['exit'] / 1000:g}, ease: exitEase }} }}
}};

export const cameraVariants = {{
  initial: {{ scale: {camera['scale_from']:g}, x: '{camera['translate_percent']:g}%' }},
  animate: {{
    scale: {camera['scale_to']:g}, x: '0%',
    transition: {{ duration: {durations['camera'] / 1000:g}, ease: brandEase }}
  }}
}};

export const reducedMotionVariants = {{
  hidden: {{ opacity: 0 }},
  visible: {{ opacity: 1, transition: {{ duration: {reduced_duration / 1000:g}, ease: 'linear' }} }},
  exit: {{ opacity: 0, transition: {{ duration: {reduced_duration / 1000:g}, ease: 'linear' }} }}
}};

/** Use a typography level, not an arbitrary uniform delay. */
export function createStagger(level = '{default_level}', direction = '{spec['stagger_ms']['direction']}') {{
  const delay = (typographyStagger[level] ?? typographyStagger.body ?? {spec['stagger_ms']['base']}) / 1000;
  if (direction === 'center-out') {{
    return {{
      delayChildren: (index, total) => delay + Math.abs(index - (total - 1) / 2) * delay,
      staggerChildren: 0
    }};
  }}
  return {{ delayChildren: delay, staggerChildren: delay, staggerDirection: direction === 'reverse' ? -1 : 1 }};
}}
"""


def render_ts(spec: Mapping[str, Any]) -> str:
    points = spec["easing"]["primary"]["points"]
    exit_points = spec["easing"]["exit"]["points"]
    spring = spec["spring"]
    durations = spec["durations_ms"]
    staggers = spec["stagger_ms"]["typography_levels"]
    states = variant_states(spec)
    camera = spec["camera"]
    reduced_duration = next(rule["duration_ms"] for rule in spec["grammar"]["rules"] if rule["id"] == "reduced-motion")
    default_level = "body" if "body" in staggers else next(iter(staggers))
    return f"""// Generated by brand-motion-compiler. Do not hand-edit; recompile instead.
import type {{ Transition, Variants }} from 'framer-motion';

export const motionSpec = {js_value(spec)} as const;
export const brandEase: [number, number, number, number] = [{', '.join(str(point) for point in points)}];
export const exitEase: [number, number, number, number] = [{', '.join(str(point) for point in exit_points)}];
export const brandSpring: Transition = {{
  type: 'spring', stiffness: {spring['stiffness']:g}, damping: {spring['damping']:g}, mass: {spring['mass']:g}, restDelta: {spring['rest_delta']:g}
}};
export const durations = {js_value(durations)} as const;
export const typographyStagger = {js_value(staggers)} as const;

export const revealVariants = {{
  hidden: {js_value(states['enter_hidden'])},
  visible: {{ ...{js_value(states['enter_visible'])}, transition: {{ duration: {durations['standard'] / 1000:g}, ease: brandEase }} }},
  exit: {{ ...{js_value(states['exit'])}, transition: {{ duration: {durations['exit'] / 1000:g}, ease: exitEase }} }}
}} satisfies Variants;

export const panelVariants = {{
  hidden: {js_value(states['panel_hidden'])},
  visible: {{ ...{js_value(states['panel_visible'])}, transition: {{ duration: {durations['expressive'] / 1000:g}, ease: brandEase }} }},
  exit: {{ opacity: 0, transition: {{ duration: {durations['exit'] / 1000:g}, ease: exitEase }} }}
}} satisfies Variants;

export const cameraVariants = {{
  initial: {{ scale: {camera['scale_from']:g}, x: '{camera['translate_percent']:g}%' }},
  animate: {{ scale: {camera['scale_to']:g}, x: '0%', transition: {{ duration: {durations['camera'] / 1000:g}, ease: brandEase }} }}
}} satisfies Variants;

export const reducedMotionVariants = {{
  hidden: {{ opacity: 0 }},
  visible: {{ opacity: 1, transition: {{ duration: {reduced_duration / 1000:g}, ease: 'linear' }} }},
  exit: {{ opacity: 0, transition: {reduced_duration / 1000:g} }}
}} satisfies Variants;

export function createStagger(
  level: keyof typeof typographyStagger = '{default_level}',
  direction: 'reading-order' | 'reverse' | 'center-out' = '{spec['stagger_ms']['direction']}'
) {{
  const delay = (typographyStagger[level] ?? {spec['stagger_ms']['base']}) / 1000;
  if (direction === 'center-out') {{
    return {{
      delayChildren: (index: number, total: number) => delay + Math.abs(index - (total - 1) / 2) * delay,
      staggerChildren: 0
    }};
  }}
  return {{ delayChildren: delay, staggerChildren: delay, staggerDirection: direction === 'reverse' ? -1 : 1 }};
}}
"""


def render_skill(spec: Mapping[str, Any]) -> str:
    package = spec["package"]
    ease = spec["easing"]
    durations = spec["durations_ms"]
    spring = spec["spring"]
    camera = spec["camera"]
    stagger = spec["stagger_ms"]
    lines = [
        f"# Claude Skill — {package['brand']} Locked Motion Language",
        "",
        "Use this file as a project skill or paste it into the system/project instructions.",
        "It is a binding implementation contract, not a mood board.",
        "",
        "## Non-negotiable directive",
        "",
        f"For every UI, prototype, or video edit in **{package['brand']}**, use ONLY the motion tokens below. Import the generated presets rather than retyping values. Treat this package as locked: if a requested behavior cannot be expressed with it, explain the conflict and request a recompile instead of inventing a new easing or spring.",
        "",
        "**Banned:** generic `ease`, `ease-in-out`, default/unmodified springs, sliding panels from screen edges, uniform stagger delays, perpetual floating decoration, and stacked camera rigs. A masked reveal may use its specified local transform; that is not permission to slide an entire panel.",
        "",
        "## Locked easing curves",
        "",
    ]
    for name, curve in ease.items():
        lines.append(f"- `{name}`: `{curve['css']}` — CSS `--ease-brand-{name}`; JS `brandEase` for primary.")
    lines.extend(["", "## Locked durations", ""])
    for name, value in durations.items():
        lines.append(f"- `{name}`: **{value} ms** (`--duration-{name}`).")
    lines.extend([
        "",
        "## Locked physical response",
        "",
        f"Use `type: 'spring', stiffness: {spring['stiffness']:g}, damping: {spring['damping']:g}, mass: {spring['mass']:g}, restDelta: {spring['rest_delta']:g}` for direct manipulation only. The measured {spring['regime']} response settles in {spring['settle_ms']} ms with {spring['measured_overshoot']:.3f} overshoot. Do not substitute Framer Motion defaults.",
        "",
        "## Typography-derived stagger",
        "",
        f"Base: **{stagger['base']} ms**, direction: **{stagger['direction']}**. Use `createStagger(level)` where possible. Level delays:",
        "",
    ])
    for name, value in stagger["typography_levels"].items():
        lines.append(f"- `{name}`: {value} ms")
    lines.extend([
        "",
        "Never replace these with one delay copied across every level.",
        "",
        "## Transition grammar",
        "",
        "| Situation | Required behavior | Timing |",
        "|---|---|---|",
    ])
    for rule in spec["grammar"]["rules"]:
        timing = f"{rule['duration_ms']} ms / {rule.get('easing', 'linear')}" if "duration_ms" in rule else "locked brand spring"
        lines.append(f"| {rule['when']} | `{rule['use']}` | {timing} |")
    lines.extend([
        "",
        "## Camera rig",
        "",
        f"Use **one `{camera['rig']}`** per narrative beat. Intensity `{camera['intensity']:g}`, parallax `{camera['parallax']:g}`, snap-pan limit `{camera['snap_pan_degrees']:g}°`, duration `{camera['duration_ms']} ms`, easing `primary`. Rig scale runs from `{camera['scale_from']:g}` to `{camera['scale_to']:g}` with maximum translation `{camera['translate_percent']:g}%`. Preserve the subject focal point. Never combine this with another rig.",
        "",
        "## Accessibility and delivery",
        "",
        f"When reduced motion is requested, use `{spec['reduced_motion']['strategy']}` only: no transforms, camera movement, parallax, or stagger. Preserve immediate state comprehension and focus order. Use `useReducedMotion()` in Framer Motion and the generated CSS media query elsewhere.",
        "",
        "Before delivering code, verify: (1) every duration/easing resolves to a generated token, (2) panels clip rather than slide from screen edges, (3) typography stagger uses its level, (4) direct manipulation uses the exact spring, (5) reduced motion is implemented, and (6) no default `transition: true` or unnamed animation values remain.",
        "",
        f"Source fingerprints: tokens `{spec['sources']['tokens']}`; brief `{spec['sources']['reference_brief']}`. Re-run the compiler when either source changes.",
        "",
    ])
    return "\n".join(lines)


def compile_package(
    tokens: Mapping[str, Any], brief: Mapping[str, Any], out_dir: Union[str, Path] = "dist"
) -> tuple[dict[str, Any], list[Path]]:
    """Compile and write all canonical and compatibility artifact names."""
    spec = compile_spec(tokens, brief)
    css = render_css(spec, tokens)
    skill = render_skill(spec)
    outputs = {
        "motion-spec.json": json.dumps(spec, indent=2, ensure_ascii=False) + "\n",
        "motion.css": css,
        "framer-motion-presets.ts": render_ts(spec),
        "SKILL.md": skill,
        "motion-tokens.css": css,
        "motion-presets.js": render_js(spec),
        "CLAUDE_SKILL.md": skill,
    }
    destination = Path(out_dir)
    destination.mkdir(parents=True, exist_ok=True)
    written: list[Path] = []
    for filename, content in outputs.items():
        path = destination / filename
        temporary = destination / (filename + ".tmp")
        with temporary.open("w", encoding="utf-8", newline="\n") as handle:
            handle.write(content)
        temporary.replace(path)
        written.append(path)
    return spec, written


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="brand-motion-compiler",
        description="Compile design tokens and reference motion metadata into a locked, reusable motion language.",
    )
    parser.add_argument("--tokens", required=True, help="path to a design tokens JSON file")
    parser.add_argument("--brief", required=True, help="path to reference motion brief JSON")
    parser.add_argument("--out", default="dist", help="output directory (default: dist)")
    parser.add_argument("--quiet", action="store_true", help="only print errors")
    parser.add_argument("--version", action="version", version=f"%(prog)s {VERSION}")
    return parser


def main(argv: Optional[Sequence[str]] = None) -> int:
    args = build_parser().parse_args(argv)
    try:
        tokens = load_json(args.tokens)
        brief = load_json(args.brief)
        spec, paths = compile_package(tokens, brief, args.out)
    except (CompilerError, OSError) as exc:
        print(f"brand-motion-compiler: error: {exc}", file=sys.stderr)
        return 2
    if not args.quiet:
        print(f"Compiled locked motion language for {spec['package']['brand']}")
        for path in paths:
            print(f"  {path}")
        print(f"Primary easing: {spec['easing']['primary']['css']}")
        print(f"Spring: {spec['spring']['regime']}, settles in {spec['spring']['settle_ms']} ms")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
