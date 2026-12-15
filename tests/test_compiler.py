"""Standard-library tests for brand-motion-compiler.

Run from the repository root:
    python3 -m unittest discover -s tests -v
"""

from __future__ import annotations

import copy
import json
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "src"))

import compiler  # noqa: E402


class CompilerTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tokens = compiler.load_json(ROOT / "examples/sample-brand/tokens.json")
        cls.brief = compiler.load_json(ROOT / "examples/sample-brand/reference-brief.json")

    def test_generates_complete_package_and_valid_json(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            spec, paths = compiler.compile_package(self.tokens, self.brief, directory)
            expected = {
                "motion-spec.json", "motion.css", "framer-motion-presets.ts", "SKILL.md",
                "motion-tokens.css", "motion-presets.js", "CLAUDE_SKILL.md",
            }
            self.assertEqual({path.name for path in paths}, expected)
            loaded = json.loads((Path(directory) / "motion-spec.json").read_text(encoding="utf-8"))
            self.assertEqual(loaded, spec)
            self.assertTrue(loaded["package"]["locked"])
            self.assertEqual(loaded["camera"]["rig"], "dolly-zoom")
            self.assertTrue(loaded["sources"]["tokens"].startswith("sha256:"))
            self.assertEqual(len(loaded["spring"]["response"]), 33)

    def test_css_has_locked_variables_and_balanced_blocks(self) -> None:
        spec = compiler.compile_spec(self.tokens, self.brief)
        css = compiler.render_css(spec, self.tokens)
        self.assertIn("--ease-brand-primary: cubic-bezier(", css)
        self.assertRegex(css, r"--duration-micro: \d+ms;")
        self.assertRegex(css, r"--spring-stiffness: [\d.]+;")
        self.assertIn("@media (prefers-reduced-motion: reduce)", css)
        self.assertIn("@keyframes brand-content-enter", css)
        self.assertIn('--font-display: "Arial Narrow", sans-serif;', css)
        self.assertEqual(css.count("{"), css.count("}"))
        curve = re.search(r"--ease-brand-primary: cubic-bezier\(([^)]+)\)", css)
        self.assertIsNotNone(curve)
        points = [float(value.strip()) for value in curve.group(1).split(",")]
        self.assertEqual(len(points), 4)
        self.assertTrue(all(0 <= points[index] <= 1 for index in (0, 2)))

    def test_javascript_and_typescript_exports_are_complete(self) -> None:
        spec = compiler.compile_spec(self.tokens, self.brief)
        javascript = compiler.render_js(spec)
        typescript = compiler.render_ts(spec)
        for export in ("brandEase", "brandSpring", "revealVariants", "panelVariants", "createStagger"):
            self.assertIn(f"export const {export}", javascript) if export != "createStagger" else self.assertIn("export function createStagger", javascript)
            self.assertIn(export, typescript)
        json.loads(javascript.split("export const motionSpec = ", 1)[1].split(";\n\nexport const brandEase", 1)[0])
        self.assertIn("import type { Transition, Variants } from 'framer-motion'", typescript)
        self.assertIn("type: 'spring'", javascript)
        self.assertNotIn("TODO", javascript + typescript)

    def test_tempo_changes_derived_duration_deterministically(self) -> None:
        fast = copy.deepcopy(self.brief)
        fast["motion"]["tempo_bpm"] = 180
        slow_spec = compiler.compile_spec(self.tokens, self.brief)
        fast_spec = compiler.compile_spec(self.tokens, fast)
        self.assertLess(fast_spec["durations_ms"]["beat"], slow_spec["durations_ms"]["beat"])
        self.assertNotEqual(fast_spec["durations_ms"]["standard"], slow_spec["durations_ms"]["standard"])
        self.assertEqual(slow_spec, compiler.compile_spec(self.tokens, self.brief))

    def test_typography_scale_changes_stagger(self) -> None:
        changed = copy.deepcopy(self.tokens)
        changed["typography"]["scale_ratio"] = 1.5
        original_spec = compiler.compile_spec(self.tokens, self.brief)
        changed_spec = compiler.compile_spec(changed, self.brief)
        self.assertNotEqual(
            original_spec["stagger_ms"]["typography_levels"],
            changed_spec["stagger_ms"]["typography_levels"],
        )

    def test_spring_handles_underdamped_and_overdamped_regimes(self) -> None:
        under = compiler.measure_spring(210, 12, 0.9)
        over = compiler.measure_spring(210, 60, 0.9)
        self.assertEqual(under["regime"], "underdamped")
        self.assertGreater(under["measured_overshoot"], 0)
        self.assertEqual(over["regime"], "overdamped")
        self.assertAlmostEqual(compiler.spring_position(0, 210, 24, 0.9), 0, places=5)
        self.assertAlmostEqual(compiler.spring_position(8, 210, 24, 0.9), 1, places=3)

    def test_grammar_changes_real_variants_and_css(self) -> None:
        changed = copy.deepcopy(self.brief)
        changed["grammar"].update({"enter": "scale-in", "exit": "opacity-only", "panel": "crossfade", "reduced_motion": "instant"})
        spec = compiler.compile_spec(self.tokens, changed)
        css = compiler.render_css(spec, self.tokens)
        javascript = compiler.render_js(spec)
        typescript = compiler.render_ts(spec)
        self.assertIn("scale(0.96)", css)
        self.assertNotIn("translateY(0.35em)", css)
        self.assertIn("animation-duration: 1ms", css)
        self.assertIn('"scale": 0.96', javascript)
        self.assertIn("cameraVariants", typescript)

    def test_locked_camera_and_center_out_stagger_are_explicit(self) -> None:
        changed = copy.deepcopy(self.brief)
        changed["camera"]["rig"] = "locked-off"
        changed["motion"]["stagger_direction"] = "center-out"
        spec = compiler.compile_spec(self.tokens, changed)
        self.assertEqual(spec["camera"]["scale_from"], 1)
        self.assertEqual(spec["camera"]["scale_to"], 1)
        self.assertEqual(spec["camera"]["translate_percent"], 0)
        self.assertIn("Math.abs(index - (total - 1) / 2)", compiler.render_ts(spec))

    def test_invalid_input_fails_with_field_path(self) -> None:
        invalid = copy.deepcopy(self.brief)
        invalid["motion"]["tempo_bpm"] = 0
        with self.assertRaisesRegex(compiler.CompilerError, "brief.motion.tempo_bpm"):
            compiler.compile_spec(self.tokens, invalid)
        invalid_camera = copy.deepcopy(self.brief)
        invalid_camera["camera"]["rig"] = "random-handheld"
        with self.assertRaisesRegex(compiler.CompilerError, "brief.camera.rig"):
            compiler.compile_spec(self.tokens, invalid_camera)

    def test_documented_cli_command_runs_cleanly(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            result = subprocess.run(
                [
                    sys.executable, str(ROOT / "src/compiler.py"),
                    "--tokens", str(ROOT / "examples/sample-brand/tokens.json"),
                    "--brief", str(ROOT / "examples/sample-brand/reference-brief.json"),
                    "--out", directory,
                ],
                cwd=ROOT,
                text=True,
                capture_output=True,
                check=False,
            )
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertIn("Compiled locked motion language", result.stdout)
            self.assertTrue((Path(directory) / "CLAUDE_SKILL.md").is_file())


if __name__ == "__main__":
    unittest.main()
