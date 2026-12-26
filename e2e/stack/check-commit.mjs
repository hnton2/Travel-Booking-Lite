// Checks the branch name and the last commit's message. Run it after each
// commit; one that is not pushed yet can still be amended.
import { branchProblem, messageProblems } from './commit-rules.mjs';
import { git } from './fingerprint.mjs';

const branch = git('branch', '--show-current');
const message = git('log', '-1', '--format=%B');
const touchesTests = git('show', '--name-only', '--format=', 'HEAD').split('\n').some((file) => /^e2e\/(tests|stack)\//.test(file));
const problems = [branchProblem(branch), ...messageProblems(message, touchesTests)].filter(Boolean);

console.log(problems.length ? problems.join('\n') : `Commit OK on ${branch}: ${message.split('\n')[0]}`);
process.exitCode = problems.length ? 1 : 0;
