// Pure rules behind commit-guard.mjs and check-commit.mjs, tested in
// commit-rules.test.mjs.

/** Removes text that may mention a commit without running one. */
function commandsOnly(command) {
  return command
    .replace(/@(['"])\r?\n[\s\S]*?\n\1@/g, 'TEXT') // PowerShell here-string
    .replace(/<<-?\s*(['"]?)(\w+)\1([^\n]*)\n[\s\S]*?\n\s*\2(?=\s|$)/g, '$3') // heredoc
    .replace(/^\s*#.*$/gm, '')
    // Not after `bash -c` or `powershell -Command`, whose text is run. A single quote may be an
    // apostrophe, so it never spans lines.
    .replace(/(?<!(?:sh|shell)(?:\.exe)?\s+(?:-\S+\s+)*-(?:c|command)\s+)(?:'[^'\n]*'|"(?:\\.|[^"\\])*")/gi, 'TEXT');
}

const COMMIT = /(?:^|[\s;&|({'"])git(?:\.exe)?(?:\s+-\S+(?:\s+[^-\s]\S*)?)*\s+commit\b/;

/** Prefers a false alarm, such as `echo git commit`, to a missed commit. */
export const runsCommit = (command) => COMMIT.test(commandsOnly(command));

/** The branch that `command` commits to when it starts on `current`. */
export function commitBranch(command, current) {
  const text = commandsOnly(command);
  const before = text.slice(0, text.search(COMMIT));
  let branch = current;
  for (const [, create, name] of before.matchAll(/git(?:\.exe)?\s+(?:switch|checkout)\s+(?:-q\s+)?(-[cCbB]\s+)?([^\s;&|)}]+)/g)) {
    // `git checkout <file>` stays on the branch; a branch here always has a "/".
    if (create || name === 'main' || /^(feature|fix|test|docs|chore)\//.test(name)) branch = name;
  }
  return branch;
}

export const branchProblem = (branch) =>
  /^(feature|fix|test|docs|chore)\/[a-z0-9][a-z0-9-]*$/.test(branch)
    ? null
    : `Branch "${branch}": use feature|fix|test|docs|chore/<kebab-case>, never main.`;

export function messageProblems(message, touchesTests) {
  const problems = [];
  const [subject = '', blank, ...body] = message.split('\n');
  if (subject.length > 72) problems.push(`Subject is ${subject.length} characters long; the limit is 72.`);
  if (subject.endsWith('.')) problems.push('Subject ends with a full stop.');
  if (/^(wip\b|fixup!|squash!)/i.test(subject)) problems.push('Subject marks unfinished work.');
  if (subject.length < 15 || /^(update|fix|sửa|cập nhật|thêm)\s+(tests?|code|bugs?|lỗi)$/i.test(subject)) {
    problems.push('Subject does not say what changed.');
  }
  if (blank) problems.push('Leave line 2 blank.');
  if (!body.some((line) => line.startsWith('- '))) problems.push('Body needs "- " lines that say what changed and why.');
  if (touchesTests) {
    for (const label of ['Test:', 'Kiểm chứng:']) {
      if (!body.some((line) => line.startsWith(label) && line.slice(label.length).trim())) problems.push(`Body needs a "${label} ..." line.`);
    }
  }
  return problems;
}
