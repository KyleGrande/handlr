// Build and package a local candidate. Does not install, tag or publish anything.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, resolve, dirname } from 'node:path';
import { sourceSnapshot, executableId } from './dev-build-status.mjs';
import { firstRunFiles, releaseVersion } from './release-config.mjs';
const root = fileURLToPath(new URL('../', import.meta.url)), repo = resolve(root, '..');
if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Public candidates currently target Apple Silicon macOS.');
const env = { ...process.env, CARGO_TARGET_DIR: resolve(process.env.CARGO_TARGET_DIR ?? join(repo, 'target')) };
delete env.HERDR_APP_RELEASE;
const run = args => {
  const result = spawnSync(process.execPath, args, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Candidate preparation failed (${result.status}); nothing was installed or published.`);
};
run(['scripts/build.mjs']); firstRunFiles(repo);
const version = releaseVersion(readFileSync(join(repo, 'Cargo.toml'), 'utf8'));
const before = sourceSnapshot(repo);
const cargoArgs = ['build', '--release', '--locked', '--manifest-path', '../Cargo.toml'];
if (process.argv.includes('--system-toolchain')) {
  const result = spawnSync('cargo', cargoArgs, { cwd: root, env, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`Cargo build failed (${result.status}).`);
} else {
  run(['scripts/toolchain.mjs', 'cargo', ...cargoArgs]);
}
if (sourceSnapshot(repo).fingerprint !== before.fingerprint) throw new Error('Sources changed during compilation; rebuild before packaging.');
const binary = join(env.CARGO_TARGET_DIR, 'release/herdr-app');
writeFileSync(join(dirname(binary), 'handlr-build-info.json'), JSON.stringify({ version, source_fingerprint: before.fingerprint, binary_id: executableId(binary) }, null, 2) + '\n');
run(['scripts/package-macos.mjs']);
