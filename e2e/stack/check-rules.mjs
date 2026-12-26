// The rules in AGENTS.md that a machine can check. Exits 1 and says where.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { API_MUTANTS, WEB_MUTANTS } from './mutants.mjs';

const HERE = resolve(import.meta.dirname, '..');
const problems = [];
const files = (dir, extension) =>
  readdirSync(join(HERE, dir), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(extension))
    .map((entry) => join(entry.parentPath, entry.name));
const report = (file, line, message) =>
  problems.push(`${relative(HERE, file).replaceAll('\\', '/')}:${line} ${message}`);

const FORBIDDEN = [
  [/\.only\(/, 'remove .only'],
  [/\.(skip|fixme)\(/, 'do not skip tests: fix them or ask'],
  [/waitForTimeout|networkidle/, 'wait for a visible result, not for time'],
  [/page\.route\(/, 'the browser never calls the API: use the network fixture'],
  [/@ts-(ignore|nocheck|expect-error)/, 'fix the type error'],
  [/retries:\s*[1-9]/, 'no retries: a flaky test is a bug'],
  [/workers\.dev|supabase\.co\b/, 'never point tests at a hosted service'],
];
for (const file of [...files('tests', '.ts'), join(HERE, 'playwright.config.ts')]) {
  readFileSync(file, 'utf8').split('\n').forEach((text, index) => {
    for (const [pattern, message] of FORBIDDEN) if (pattern.test(text)) report(file, index + 1, message);
    if (/test\.fail\(/.test(text) && !file.endsWith('known-bugs.spec.ts')) {
      report(file, index + 1, 'test.fail() belongs in known-bugs.spec.ts, with a person\'s agreement');
    }
  });
}

// Selectors are a contract with the frontend.
const contract = readFileSync(join(HERE, '../frontend/README.md'), 'utf8');
for (const file of files('tests/bdd/steps', '.ts')) {
  readFileSync(file, 'utf8').split('\n').forEach((text, index) => {
    for (const [, id] of text.matchAll(/getByTestId\('([^']+)'\)/g)) {
      if (!contract.includes(`\`${id}\``)) report(file, index + 1, `data-testid "${id}" is not listed in frontend/README.md`);
    }
    if (/\.locator\(/.test(text)) report(file, index + 1, 'select by data-testid or role, not by CSS or XPath');
  });
}

// Scenarios: one unique id each, English, no technical detail.
const ids = new Map();
for (const file of files('tests/bdd/features', '.feature')) {
  let tags = [];
  readFileSync(file, 'utf8').split(/\r?\n/).forEach((raw, index) => {
    const text = raw.trim();
    const line = index + 1;
    if (text.startsWith('@')) {
      // playwright-bdd acts on these.
      if (/@(skip|fixme|only|fail|slow|retries|timeout)\b/.test(text)) report(file, line, 'no special tags: a scenario runs and passes, or it is fixed');
      return tags.push(...text.split(/\s+/));
    }
    // Every Gherkin spelling of a scenario.
    if (/^(Scenario|Example)( (Outline|Template))?:/.test(text)) {
      const own = tags.filter((tag) => /^@[A-Z]+-\d{2}$/.test(tag));
      if (own.length !== 1) report(file, line, 'give the scenario exactly one id tag, such as @BOOK-06');
      for (const id of own) {
        if (ids.has(id)) report(file, line, `${id} is already used in ${ids.get(id)}`);
        ids.set(id, `${relative(HERE, file)}:${line}`);
      }
    }
    if (text) tags = [];
    const words = text.startsWith('|') ? '' : text.replace(/"[^"]*"/g, '');
    if (/[^\x00-\x7F]/.test(words)) report(file, line, 'write steps in English; only quoted UI text is Vietnamese');
    if (/data-testid|https?:|\/api\b|\b(GET|POST|HTTP)\b/.test(words)) report(file, line, 'describe what the guest does, not how');
  });
}

// Every scenario is proven able to fail, by at least one frontend mutant.
const tagged = new Set(WEB_MUTANTS.flatMap(({ tag }) => tag ?? []));
for (const [id, where] of ids) if (!tagged.has(id)) problems.push(`${where} ${id} has no mutant in stack/mutants.mjs`);
for (const id of tagged) if (!ids.has(id)) problems.push(`stack/mutants.mjs names ${id}, which no scenario has`);

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} rule violation(s). See e2e/AGENTS.md.`);
  process.exitCode = 1;
} else {
  console.log(`Rules OK: ${ids.size} scenario ids, ${WEB_MUTANTS.length - 1} web and ${API_MUTANTS.length - 1} API mutants.`);
}
