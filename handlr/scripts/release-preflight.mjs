import { fileURLToPath } from 'node:url';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { firstRunFiles, releaseVersion } from './release-config.mjs';
const repo = fileURLToPath(new URL('../../', import.meta.url));
const seed = firstRunFiles(repo);
console.log(JSON.stringify({ version: releaseVersion(readFileSync(join(repo, 'Cargo.toml'), 'utf8')),
  default_enabled_panels: Object.values(JSON.parse(seed['workspaces/Handlr.json']).panels).map(panel => panel.content.name),
  seed_files: Object.keys(seed), publishing: false }, null, 2));
