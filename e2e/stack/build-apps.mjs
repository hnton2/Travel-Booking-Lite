// Builds both apps, side by side. The suite tests builds, not dev servers.
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const build = (app) =>
  new Promise((done) => {
    const cwd = resolve(import.meta.dirname, '../..', app);
    spawn('npm run build', { cwd, shell: true, stdio: 'inherit' }).on('exit', (code) => {
      if (code !== 0) console.error(`Build ${app} failed`);
      done(code ?? 1);
    });
  });

const codes = await Promise.all(['backend', 'frontend'].map(build));
process.exitCode = Math.max(...codes);
