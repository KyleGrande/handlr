import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { firstRunFiles, releaseVersion, validateDefaults, verifyBuild } from '../scripts/release-config.mjs';
import { bundledModNames } from '../scripts/mod-sources.mjs';
const repo = fileURLToPath(new URL('../../', import.meta.url));
const policy = JSON.parse(readFileSync(new URL('../release-defaults.json', import.meta.url), 'utf8'));
test('fresh installs enable the requested workspace panels and no optional tools', () => {
  const seed = firstRunFiles(repo), doc = JSON.parse(seed['workspaces/Handlr.json']);
  assert.deepEqual(Object.values(doc.panels).map(panel => panel.content.name).sort(), ['agents', 'changes', 'files', 'layouts', 'machines', 'spaces']);
  assert.deepEqual(JSON.parse(seed['settings.json']), { core_session: 'own' });
  assert.deepEqual(JSON.parse(seed['seen.json']), bundledModNames(repo));
  assert.ok(doc.groups.every(group => group.views.some(view => view.id === group.active_view_id)));
  assert.equal(JSON.parse(seed['layouts/Handlr.json']).workspace, 'Handlr');
  assert.equal(JSON.stringify(seed).includes('workspace-prototype'), false);
});
test('default policy rejects an unbundled panel or an optional tool silently included', () => {
  const doc = JSON.parse(firstRunFiles(repo)['workspaces/Handlr.json']);
  assert.throws(() => validateDefaults(policy, doc, []), /not bundled/);
  assert.throws(() => validateDefaults(policy, doc, [...bundledModNames(repo), 'context']), /Optional tool/);
  const bad = structuredClone(doc); delete bad.panels[Object.keys(bad.panels)[0]];
  assert.throws(() => validateDefaults(policy, bad, bundledModNames(repo)), /exactly/);
});
test('release version comes from the app package rather than another workspace package', () => {
  assert.equal(releaseVersion('[workspace.package]\nversion = "9.9.9"\n[package]\nname="herdr-app"\nversion="0.1.15"\n[dependencies]\n'), '0.1.15');
  assert.throws(() => releaseVersion('[package]\nversion="invalid"'), /release version/);
});
test('packaging rejects stale version, source or binary identity', () => {
  const expected = { version: '0.1.15', source_fingerprint: 'sources', binary_id: 'binary' };
  verifyBuild(expected, expected);
  for (const key of Object.keys(expected)) assert.throws(() => verifyBuild({ ...expected, [key]: 'stale' }, expected), /mismatch/);
});
