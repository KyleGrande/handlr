// Mod modules are sandboxed to their own directory. Keep this small controller
// in its owners rather than adding a shared native mod API for a visual preset.
import { copyFile } from 'node:fs/promises';
for (const owner of ['tabs', 'sheet-tabs']) for (const name of ['glass.js', 'glass-state.js']) {
  await copyFile(new URL(`../../mods/frame/settings/${name}`, import.meta.url),
    new URL(`../../mods/${owner}/${name}`, import.meta.url));
}
