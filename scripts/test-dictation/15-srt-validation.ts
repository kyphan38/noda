#!/usr/bin/env npx tsx
/**
 * Group 15: SRT Timing Validation - detect subtitle/audio timestamp misalignment.
 *
 * Run standalone:  npx tsx scripts/test-dictation/15-srt-validation.ts
 * Run with suite:  npx tsx scripts/test-dictation/run-all.ts
 */
import type { Page } from "@playwright/test";
import type { ReportEntry } from "./helpers.js";
import { runTimingChecks } from "./srt-validation/timing-checks.js";
import { runDriftAndBoundaryChecks } from "./srt-validation/drift-and-boundaries.js";
import { runEdgeAndOrphanChecks } from "./srt-validation/edge-and-orphans.js";

export async function run(_page: Page | null, report: ReportEntry[]) {
  runTimingChecks(report);
  runDriftAndBoundaryChecks(report);
  runEdgeAndOrphanChecks(report);
}

// ── Standalone runner ────────────────────────────────────────────────────────
if (process.argv[1]?.endsWith('15-srt-validation.ts') || process.argv[1]?.endsWith('15-srt-validation.js')) {
  const report: ReportEntry[] = [];
  run(null, report).then(() => {
    const passed = report.filter((r) => r.passed).length;
    const failed = report.filter((r) => !r.passed).length;
    console.log(`\n═══ SRT validation: ${passed} passed, ${failed} failed ═══\n`);
    process.exit(failed > 0 ? 1 : 0);
  });
}

