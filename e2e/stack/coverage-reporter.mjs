// Compares what the API tests exercised with what the OpenAPI contract
// documents: every operation, status and error code. tests/support/api.ts
// records both as annotations. E2E_COVERAGE=enforce makes a gap fail the run.
import { writeFileSync } from 'node:fs';

export default class CoverageReporter {
  documented = new Set();
  covered = new Set();
  counts = { passed: 0, knownBugs: 0, failed: 0, skipped: 0 };

  onBegin(_config, suite) {
    this.suite = suite;
  }

  onEnd(result) {
    for (const test of this.suite.allTests()) {
      const outcome = test.outcome();
      if (outcome === 'skipped') this.counts.skipped++;
      else if (outcome !== 'expected') this.counts.failed++;
      else if (test.expectedStatus === 'failed') this.counts.knownBugs++;
      else this.counts.passed++;
      // Only a test that passed proves anything, and BDD is not API coverage.
      if (outcome !== 'expected' || test.expectedStatus !== 'passed' || test.parent.project()?.name !== 'api') continue;
      for (const { type, description } of test.results.flatMap(({ annotations }) => annotations)) {
        if (type === 'documents') this.documented.add(description);
        if (type === 'covers') this.covered.add(description);
      }
    }
    const missing = [...this.documented].filter((item) => !this.covered.has(item)).sort();
    const covered = this.documented.size - missing.length;
    const enforce = process.env.E2E_COVERAGE === 'enforce';
    if (process.env.E2E_SUMMARY) {
      writeFileSync(
        process.env.E2E_SUMMARY,
        JSON.stringify({ tests: this.counts, contract: { documented: this.documented.size, covered, missing } }, null, 2),
      );
    }
    if (!enforce) return;
    console.log(`\nContract coverage: ${covered}/${this.documented.size}`);
    for (const item of missing) console.log(`  not covered: ${item}`);
    // Nothing documented means the recording broke, not that all is covered.
    if (result.status === 'passed' && (missing.length || !this.documented.size || this.counts.failed || this.counts.skipped)) return { status: 'failed' };
  }
}
