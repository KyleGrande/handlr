// Public defaults are authored independently of developer homes and test fixtures.
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { bundledModNames } from './mod-sources.mjs';
export const seedFiles = ['settings.json', 'shared.json', 'seen.json', 'layouts/Handlr.json', 'layouts/panel-workspace-native.svg', 'workspaces/Handlr.json'];
export function releaseVersion(text) {
  const section = text.split(/^\[package\]\s*$/m)[1]?.split(/^\[/m)[0];
  const version = section?.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
  if (!version || !/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) throw new Error('Cargo.toml must provide a release version.');
  return version;
}
export function validateDefaults(policy, document, bundled) {
  const enabled = policy.default_enabled_panels;
  if (!Array.isArray(enabled) || !enabled.length || new Set(enabled).size !== enabled.length) throw new Error('Invalid default-enabled panel list.');
  for (const id of enabled) if (!bundled.includes(id)) throw new Error(`Default panel is not bundled: ${id}`);
  const actual = [...new Set(Object.values(document.panels).map(panel => panel.content.name))].sort();
  if (JSON.stringify(actual) !== JSON.stringify([...enabled].sort())) throw new Error('Starter workspace must contain exactly the default-enabled panels.');
  for (const id of policy.optional_tools) if (enabled.includes(id) || bundled.includes(id)) throw new Error(`Optional tool must not be enabled or bundled by default: ${id}`);
  const groups = new Set(document.groups.map(group => group.id));
  for (const group of document.groups) {
    if (!group.views.some(view => view.id === group.active_view_id)) throw new Error(`Missing active view: ${group.id}`);
    for (const view of group.views) for (const section of view.sections) if (!document.panels[section.panel_id]) throw new Error(`Missing panel: ${section.panel_id}`);
  }
  for (const zone of document.zones) for (const group of zone.groups) if (!groups.has(group.group_id)) throw new Error(`Missing group: ${group.group_id}`);
}
export function firstRunFiles(repo) {
  const json = path => JSON.parse(readFileSync(join(repo, path), 'utf8'));
  const policy = json('handlr/release-defaults.json');
  const document = json('handlr/workspace/workspaces/panel-workspace-native.json');
  const bundled = bundledModNames(repo);
  validateDefaults(policy, document, bundled);
  for (const path of ['mods/workspace-prototype', 'handlr/prototype', 'handlr/scripts/prepare-native-checks.mjs']) {
    if (existsSync(join(repo, path))) throw new Error(`Retired development demo remains: ${path}`);
  }
  const layout = json('handlr/workspace/layouts/panel-workspace-native.json');
  layout.workspace = policy.default_layout;
  const text = value => JSON.stringify(value, null, 2) + '\n';
  return {
    'settings.json': text({ core_session: policy.core_session }),
    'shared.json': text({ layout: policy.default_layout }),
    // Generated app-provided names prevent first-scan auto-placement of helpers.
    'seen.json': text(bundled),
    'layouts/Handlr.json': text(layout),
    'layouts/panel-workspace-native.svg': readFileSync(join(repo, 'handlr/workspace/layouts/panel-workspace-native.svg'), 'utf8'),
    'workspaces/Handlr.json': text(document),
  };
}
export function verifyBuild(record, expected) {
  for (const key of ['version', 'source_fingerprint', 'binary_id']) {
    if (!record[key] || record[key] !== expected[key]) throw new Error(`Binary/source mismatch (${key}). Run npm run release:prepare to rebuild.`);
  }
}
