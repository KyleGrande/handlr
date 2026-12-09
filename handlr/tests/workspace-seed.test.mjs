import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('native layout uses the shipped terminal center and a matching workspace document', async () => {
  const load = async path => JSON.parse(await readFile(new URL(path, import.meta.url)));
  const native = await load('../workspace/layouts/panel-workspace-native.json');
  const main = await load('../../defaults/layouts/main.json');
  const document = await load(`../workspace/workspaces/${native.workspace}.json`);
  assert.equal(document.version, 1);
  const find = (node, id) => node.id === id ? node : (node.children ?? []).map(child => find(child, id)).find(Boolean);
  const expectedTabs = structuredClone(find(main, 'tabs'));
  expectedTabs.id = '@workspace/tabs'; expectedTabs.content = { mod: 'tabs' };
  const expectedBody = structuredClone(find(main, 'sheet'));
  expectedBody.id = '@workspace/terminal-body';
  expectedBody.children = [structuredClone(find(main, 'main'))];
  expectedBody.children[0].id = '@workspace/active-tab';
  assert.deepEqual(native.children, [expectedTabs, expectedBody]);
  assert.deepEqual(native.terminal_padding, main.terminal_padding);
  const preview = await readFile(new URL(`../workspace/${native.preview}`, import.meta.url), 'utf8');
  assert.match(preview, /<svg\b/);
});
