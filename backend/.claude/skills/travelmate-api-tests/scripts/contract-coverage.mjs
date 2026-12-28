#!/usr/bin/env node
// Lists the error codes docs/api-contract.md names for each endpoint and whether the given
// spec files assert them. Read-only: it reads files and prints a table, nothing else.
//
// Usage (from backend/): node .claude/skills/travelmate-api-tests/scripts/contract-coverage.mjs test/bookings.e2e-spec.ts
// Exit code: 0 when every code is asserted, 1 when some are missing, 2 on bad input.
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';

const CONTRACT = 'docs/api-contract.md';
const specs = process.argv.slice(2);

if (specs.length === 0) {
  console.error('Give one or more spec files, e.g. test/bookings.e2e-spec.ts');
  process.exit(2);
}
for (const path of [CONTRACT, ...specs]) {
  if (!existsSync(path)) {
    console.error(`Not found: ${path}. Run this from backend/.`);
    process.exit(2);
  }
}

// "### GET /hotels/{id}" starts an endpoint; its "Lỗi: `A`, `B`." line lists the codes.
const endpoints = [];
let current;
for (const line of readFileSync(CONTRACT, 'utf8').split('\n')) {
  const heading = line.match(/^###\s+(GET|POST|PUT|PATCH|DELETE)\s+(\/\S+)/);
  if (heading) {
    current = {
      route: `${heading[1]} ${heading[2]}`,
      path: heading[2],
      codes: [],
    };
    endpoints.push(current);
  } else if (/^#{1,3}\s/.test(line)) {
    current = undefined;
  } else if (current && line.startsWith('Lỗi:')) {
    current.codes.push(...[...line.matchAll(/`([A-Z_]+)`/g)].map((m) => m[1]));
  }
}

// test/bookings.e2e-spec.ts covers /bookings...; an unrecognised name covers everything.
const resources = specs.map((spec) => `/${basename(spec).split('.')[0]}`);
const known = new Set(endpoints.map((e) => `/${e.path.split('/')[1]}`));
const wanted = resources.some((r) => known.has(r))
  ? endpoints.filter((e) => resources.some((r) => e.path.startsWith(r)))
  : endpoints;

const source = specs.map((spec) => readFileSync(spec, 'utf8')).join('\n');
const asserted = (code) => new RegExp(`['"\`]${code}['"\`]`).test(source);

let missing = 0;
console.log(`Contract: ${CONTRACT}\nSpecs: ${specs.join(', ')}\n`);
console.log('| Endpoint | Error code | Asserted |\n| --- | --- | --- |');
for (const { route, codes } of wanted) {
  for (const code of codes) {
    const ok = asserted(code);
    if (!ok) missing += 1;
    console.log(`| ${route} | ${code} | ${ok ? 'yes' : 'NO'} |`);
  }
}
console.log(
  missing === 0
    ? '\nEvery error code in the contract is asserted.'
    : `\n${missing} error code(s) not asserted. Add a case, or say in the report why it is skipped.`,
);
process.exit(missing === 0 ? 0 : 1);
