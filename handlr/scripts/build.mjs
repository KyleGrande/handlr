// Generate only the production terminal center; panel defaults are authored JSON.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
const main = JSON.parse(await readFile(new URL('../../defaults/layouts/main.json', import.meta.url), 'utf8'));
const find = (node, id) => node.id === id ? node : (node.children ?? []).map(child => find(child, id)).find(Boolean);
const tabs = structuredClone(find(main, 'tabs')); tabs.id = '@workspace/tabs'; tabs.content = { mod: 'tabs' };
const body = structuredClone(find(main, 'sheet')); body.id = '@workspace/terminal-body';
body.children = [structuredClone(find(main, 'main'))]; body.children[0].id = '@workspace/active-tab';
const nativeLayout = {
  id: '@workspace/center', workspace: 'panel-workspace-native', type: 'column', resizable: false,
  preview: 'layouts/panel-workspace-native.svg',
  background: main.background, terminal_padding: main.terminal_padding, children: [tabs, body]
};
await mkdir(new URL('../workspace/layouts/', import.meta.url), { recursive: true });
await writeFile(new URL('../workspace/layouts/panel-workspace-native.json', import.meta.url), JSON.stringify(nativeLayout, null, 2) + '\n');
console.log('Built workspace/layouts/panel-workspace-native.json');
