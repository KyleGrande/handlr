// Build and package a portable Handlr download on a Windows x64 runner.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { firstRunFiles } from './release-config.mjs';

if (process.platform !== 'win32' || process.arch !== 'x64') throw new Error('Package on Windows x64.');

const repo = fileURLToPath(new URL('../../', import.meta.url));
const env = { ...process.env, CARGO_TARGET_DIR: resolve(process.env.CARGO_TARGET_DIR ?? join(repo, 'target')) };
delete env.HERDR_APP_RELEASE;
const run = (command, args) => {
  const result = spawnSync(command, args, { cwd: repo, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${command} exited with ${result.status}`);
};

run(process.execPath, ['handlr/scripts/build.mjs']);
const seed = firstRunFiles(repo);
run('cargo', ['build', '--release', '--locked']);

const stage = mkdtempSync(join(tmpdir(), 'handlr-package-'));
try {
  const app = join(stage, 'Handlr');
  const out = join(repo, 'handlr/dist/public');
  const zip = join(out, 'Handlr-windows-x64.zip');
  mkdirSync(app);
  mkdirSync(out, { recursive: true });
  cpSync(join(env.CARGO_TARGET_DIR, 'release/herdr-app.exe'), join(app, 'herdr-app.exe'));
  for (const name of ['LICENSE', 'THIRD-PARTY-NOTICES']) cpSync(join(repo, name), join(app, name));
  const launcher = readFileSync(new URL('./public-launcher.cmd', import.meta.url), 'utf8');
  writeFileSync(join(app, 'Handlr.cmd'), launcher.replace(/\r?\n/g, '\r\n'));
  for (const [name, contents] of Object.entries(seed)) {
    const path = join(app, 'first-run', name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  run(join(process.env.SystemRoot, 'System32/tar.exe'), ['-a', '-cf', zip, '-C', stage, 'Handlr']);
} finally {
  rmSync(stage, { recursive: true, force: true });
}
