import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

export interface PromptTemplate {
  id: string;
  version: number;
  /** First 12 hex chars of the file's sha256, logged with every call. */
  hash: string;
  system: string;
  user: string;
}

/** Reads a prompt file: frontmatter (id, version), then "## system" and "## user". */
export function loadTemplate(path: string): PromptTemplate {
  const raw = readFileSync(path, 'utf8');
  const file = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(raw);
  if (!file) throw new Error(`${path}: thiếu frontmatter`);
  const meta = new Map(
    file[1].split('\n').map((line) => {
      const [key, ...rest] = line.split(':');
      return [key.trim(), rest.join(':').trim()] as const;
    }),
  );
  const sections = /^## system\n([\s\S]*?)\n## user\n([\s\S]*)$/.exec(
    file[2].trim(),
  );
  const id = meta.get('id');
  const version = Number(meta.get('version'));
  if (!id || !Number.isInteger(version) || !sections) {
    throw new Error(`${path}: cần id, version, "## system" và "## user"`);
  }
  return {
    id,
    version,
    hash: createHash('sha256').update(raw).digest('hex').slice(0, 12),
    system: sections[1].trim(),
    user: sections[2].trim(),
  };
}

/** User text goes inside XML tags, so it must not be able to open or close one. */
export function escapeXml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');
}

/**
 * Fills {{name}} placeholders. Strict on purpose: a missing or unused variable
 * throws instead of sending a half-filled prompt to the model.
 */
export function render(text: string, vars: Record<string, string>): string {
  const used = new Set<string>();
  const output = text.replace(/\{\{(\w+)\}\}/g, (_, name: string) => {
    if (!Object.hasOwn(vars, name)) {
      throw new Error(`Template thiếu biến "${name}"`);
    }
    used.add(name);
    return escapeXml(vars[name]);
  });
  const unused = Object.keys(vars).filter((name) => !used.has(name));
  if (unused.length > 0) {
    throw new Error(`Template không dùng biến: ${unused.join(', ')}`);
  }
  return output;
}
