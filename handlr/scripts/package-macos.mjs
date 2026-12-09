// Package an already-built Apple Silicon binary for distribution, without
// copying a developer's app home, sessions, environment or local plist.
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, chmodSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { firstRunFiles, releaseVersion, verifyBuild } from './release-config.mjs';
import { launcher } from './public-launcher.mjs';
import { sourceSnapshot, executableId } from './dev-build-status.mjs';

if (process.platform !== 'darwin' || process.arch !== 'arm64') throw new Error('Package on Apple Silicon macOS.');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(root, '..');
const run = (cmd, args) => {
  const result = spawnSync(cmd, args, { cwd: repo, stdio: 'inherit' });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(`${cmd} exited with ${result.status}`);
};
const binary = join(resolve(process.env.CARGO_TARGET_DIR ?? join(repo, 'target')), 'release/herdr-app');
const version = releaseVersion(readFileSync(join(repo, 'Cargo.toml'), 'utf8'));
const seed = firstRunFiles(repo);
const snapshot = sourceSnapshot(repo);
verifyBuild(JSON.parse(readFileSync(join(dirname(binary), 'handlr-build-info.json'), 'utf8')), {
  version, source_fingerprint: snapshot.fingerprint, binary_id: executableId(binary),
});
const out = join(root, 'dist/public');
const app = join(out, 'Handlr.app');
const resources = join(app, 'Contents/Resources');
rmSync(app, { recursive: true, force: true });
mkdirSync(join(app, 'Contents/MacOS'), { recursive: true });
mkdirSync(join(resources, 'first-run/layouts'), { recursive: true });
mkdirSync(join(resources, 'first-run/workspaces'), { recursive: true });
cpSync(binary, join(app, 'Contents/MacOS/Herdr'));
cpSync(join(root, 'assets/icons/Handlr.icns'), join(resources, 'Handlr.icns'));
for (const name of ['LICENSE', 'THIRD-PARTY-NOTICES']) cpSync(join(repo, name), join(resources, name));
const commit = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' });
if (commit.status !== 0) throw new Error('Cannot identify source commit.');
writeFileSync(join(resources, 'build-info.json'), JSON.stringify({ version, source_commit: commit.stdout.trim(), source_fingerprint: snapshot.fingerprint, platform: 'macos-arm64', signing: 'ad-hoc candidate' }, null, 2));

// Copy generated defaults only; never copy an installed app home.
for (const [name, text] of Object.entries(seed)) {
  const target = join(resources, 'first-run', name);
  mkdirSync(dirname(target), { recursive: true });
  writeFileSync(target, text);
}
writeFileSync(join(app, 'Contents/MacOS/Handlr'), launcher);
chmodSync(join(app, 'Contents/MacOS/Handlr'), 0o755);
const info = { CFBundleExecutable: 'Handlr', CFBundleIdentifier: 'dev.handlr.app', CFBundleName: 'Handlr',
  CFBundleDisplayName: 'Handlr', CFBundleIconFile: 'Handlr', CFBundlePackageType: 'APPL',
  CFBundleShortVersionString: version.split('-')[0], CFBundleVersion: version.split('-')[0], NSPrincipalClass: 'NSApplication', NSHighResolutionCapable: true,
  NSMicrophoneUsageDescription: 'Terminal programs running in Handlr can use the microphone.',
  NSCameraUsageDescription: 'Terminal programs running in Handlr can use the camera.',
  NSAppleEventsUsageDescription: 'Terminal programs running in Handlr can use AppleScript to control other apps.' };
writeFileSync(join(app, 'Contents/Info.plist'), JSON.stringify(info));
run('plutil', ['-convert', 'xml1', join(app, 'Contents/Info.plist')]);
run('codesign', ['--force', '--sign', '-', app]);
run('codesign', ['--verify', '--strict', app]);
const zip = join(out, 'Handlr-macos-arm64.zip');
rmSync(zip, { force: true });
run('ditto', ['-c', '-k', '--sequesterRsrc', '--keepParent', app, zip]);
writeFileSync(join(out, 'SHA256SUMS.txt'), createHash('sha256').update(readFileSync(zip)).digest('hex') + '  Handlr-macos-arm64.zip\n');
writeFileSync(join(out, 'release-readiness.json'), JSON.stringify({ version, release_ready: false, signing: 'ad-hoc candidate', blockers: ['Developer ID signing and notarization have not been performed.'] }, null, 2) + '\n');
console.log(`Packaged local review candidate ${zip}; this is not a signed/notarized public release.`);
