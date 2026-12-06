/* Mneme deletion tests: an entirely in-memory vault, fake Modal lifecycle, no real files. */
const assert = require('node:assert/strict');
const nodeTest = require('node:test');
const loadPlugin = require('./load-plugin.cjs');

const modals = [], notices = [], errors = [];
let focused;
class Node {
  constructor(tag = 'div') { this.tag = tag; this.children = []; this.attrs = {}; this.listeners = {}; this.classList = { add() {}, remove() {} }; }
  append(...children) { this.children.push(...children); }
  replaceChildren(...children) { this.children = children; }
  setAttribute(name, value) { this.attrs[name] = value; }
  addEventListener(name, callback) { this.listeners[name] = callback; }
  focus() { focused = this; }
  click() { this.listeners.click?.(); }
}
class Modal {
  constructor(app) { this.app = app; this.modalEl = new Node(); this.contentEl = new Node(); }
  setTitle(title) { this.title = title; }
  open() { this.isOpen = true; modals.push(this); this.onOpen?.(); }
  close() { if (!this.isOpen) return; this.isOpen = false; this.onClose?.(); }
}
class TFile {
  constructor(filePath, content) { this.path = filePath; this.content = content; this.stat = { ctime: 1, mtime: 2, size: content.length }; }
}
const context = {
  module: { exports: {} }, console: { ...console, error: (...args) => errors.push(args) }, Date, Set, Map, WeakMap, Intl, setTimeout, clearTimeout,
  document: { createElement: tag => new Node(tag), body: { classList: { remove() {} } }, querySelectorAll: () => [] },
  require(name) { assert.equal(name, 'obsidian'); return { Plugin: class {}, ItemView: class {}, MarkdownView: class {}, TFile, Modal, Notice: class { constructor(text) { notices.push(text); } }, Menu: class {} }; }
};
loadPlugin(context);
const Mneme = context.module.exports;
const MockMarkdownView = context.require('obsidian').MarkdownView;
const CURRENT = '2026-12-05-15-00-00.md';
const OLDER = '2026-12-04-10-00-00.md';
const NEWER = '2026-12-05-16-00-00.md';
const buttons = modal => modal.contentEl.children.flatMap(node => node.children || []).filter(node => node.tag === 'button');
const button = (modal, text) => { const found = buttons(modal).find(node => node.textContent === text); assert.ok(found, `missing button ${text}`); return found; };
async function settle() { for (let i = 0; i < 15; i++) await Promise.resolve(); }

function setup(paths = [CURRENT]) {
  modals.length = 0; notices.length = 0; errors.length = 0;
  const files = new Map(paths.map(filePath => [filePath, new TFile(filePath, '# Un pensamiento\n\nTexto de la nota.')]));
  const trash = [], opens = [], saved = [], leaves = [];
  const workspace = {
    iterateAllLeaves(callback) { for (const leaf of [...leaves]) if (callback(leaf)) break; },
    getLeavesOfType: type => leaves.filter(leaf => leaf.state.type === type),
    getActiveViewOfType(Type) { return this.activeLeaf?.view instanceof Type ? this.activeLeaf.view : null; },
    getMostRecentLeaf() { return this.activeLeaf || leaves[0]; },
    getLeaf() { return makeLeaf('empty'); },
    setActiveLeaf(leaf) { this.activeLeaf = leaf; }
  };
  function makeLeaf(type, file) {
    const view = type === 'markdown' ? Object.assign(Object.create(MockMarkdownView.prototype), { file, getViewType: () => type }) : { file, getViewType: () => type };
    const leaf = { state: { type, state: file ? { file: file.path } : {} }, view,
      getViewState() { return this.state; },
      async setViewState(state) { this.state = state; this.view = { getViewType: () => state.type }; }
    };
    leaf.view.leaf = leaf; leaves.push(leaf); return leaf;
  }
  const current = files.get(CURRENT);
  const currentLeaf = makeLeaf('markdown', current); workspace.activeLeaf = currentLeaf;
  const vault = {
    getAbstractFileByPath: filePath => files.get(filePath),
    async read(file) { await vault.beforeRead?.(file); return file.content; },
    adapter: { async exists(path) { return files.has(path); } },
  };
  const fileManager = {
    trashResult: true,
    async trashFile(file) {
      trash.push({ file }); await vault.beforeTrash?.();
      if (fileManager.refuseTrash) return false;
      files.delete(file.path);
      for (const leaf of leaves) if (leaf.view.file === file) await leaf.setViewState({ type: 'empty' });
      vault.afterTrash?.();
      return fileManager.trashResult;
    }
  };
  const plugin = new Mneme(); plugin.app = { vault, workspace, fileManager }; plugin.stopped = false;
  plugin.notes = new Map([...files].map(([filePath, file]) => [filePath, Mneme.__test.parseNote(filePath, file.content)]));
  plugin.fileVersions = new Map(); plugin.archiveViews = new Set(); plugin.activePath = CURRENT; plugin.lastPath = CURRENT;
  plugin.scheduleRefresh = () => {}; plugin.decorateEditors = () => {}; plugin.saveData = async data => { saved.push(data); };
  plugin.openNote = async (filePath, focus, mode = 'preview') => {
    opens.push({ filePath, focus, mode });
    const file = files.get(filePath); const leaf = leaves.find(item => item.view.file === file) || workspace.getMostRecentLeaf();
    leaf.state = { type: 'markdown', state: { file: filePath, mode } }; leaf.view = Object.assign(Object.create(MockMarkdownView.prototype), { file, leaf, getViewType: () => 'markdown' });
    workspace.activeLeaf = leaf; plugin.activePath = filePath; plugin.lastPath = filePath;
  };
  return { plugin, vault, fileManager, files, trash, opens, saved, leaves, workspace, current, currentLeaf, makeLeaf };
}
async function begin(state) { const result = state.plugin.requestDelete({ path: CURRENT }); await settle(); assert.equal(modals.length, 1); return { result, first: modals[0] }; }
async function second(first) { button(first, 'Continuar').click(); await settle(); assert.equal(modals.length, 2); return modals[1]; }
async function test(name, run) { await nodeTest(name, run); }

(async () => {
  await test('only timestamp note files can enter the delete flow', async () => {
    const state = setup(); assert.equal(await state.plugin.requestDelete({ path: 'README.md' }), false); assert.equal(modals.length, 0); assert.equal(state.trash.length, 0);
  });
  await test('first modal identifies the exact note and focuses Cancelar', async () => {
    const state = setup(); const { result, first } = await begin(state);
    assert.equal(first.title, 'Eliminar nota'); assert.equal(first.note.path, CURRENT); assert.equal(first.note.title, 'Un pensamiento');
    assert.equal(focused.textContent, 'Cancelar'); assert.equal(first.modalEl.attrs['aria-label'], 'Eliminar nota'); assert.ok(first.modalEl.attrs['aria-describedby']);
    button(first, 'Cancelar').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0); assert.equal(state.files.get(CURRENT), state.current);
  });
  await test('Escape or window close on either modal cancels without deleting', async () => {
    for (const stage of [1, 2]) {
      const state = setup(); const { result, first } = await begin(state); const modal = stage === 2 ? await second(first) : first;
      modal.close(); assert.equal(await result, false); assert.equal(state.trash.length, 0); assert.ok(state.files.has(CURRENT));
    }
  });
  await test('Cancelar on the second confirmation keeps the note intact', async () => {
    const state = setup(); const { result, first } = await begin(state); const final = await second(first);
    assert.equal(final.title, 'Confirmar eliminación'); assert.equal(focused.textContent, 'Cancelar'); assert.match(final.contentEl.children[0].textContent, /preferencia de eliminación de archivos de Obsidian/); assert.match(final.contentEl.children[0].textContent, /GitHub/);
    button(final, 'Cancelar').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0);
  });
  await test('two confirmations delegate the same file once to Obsidian file deletion preferences', async () => {
    const state = setup(); const { result, first } = await begin(state); const final = await second(first);
    assert.equal(state.trash.length, 0); const confirm = button(final, 'Eliminar nota'); confirm.click(); confirm.click();
    assert.equal(await result, true); assert.equal(state.trash.length, 1); assert.equal(state.trash[0].file, state.current); assert.equal(state.files.has(CURRENT), false);
  });
  await test('a declined native deletion preserves the note, index and active view', async () => {
    const state = setup(); state.fileManager.refuseTrash = true;
    const { result, first } = await begin(state); const final = await second(first);
    button(final, 'Eliminar nota').click();
    assert.equal(await result, false); assert.equal(state.trash.length, 1);
    assert.equal(state.files.get(CURRENT), state.current); assert.ok(state.plugin.notes.has(CURRENT));
    assert.equal(state.plugin.lastPath, CURRENT); assert.equal(state.workspace.activeLeaf, state.currentLeaf);
    assert.equal(state.opens.length, 0); assert.equal(state.saved.length, 0); assert.equal(notices.length, 0);
  });
  await test('older mobile trashFile can resolve undefined after removing the confirmed file', async () => {
    const state = setup(); state.fileManager.trashResult = undefined;
    const { result, first } = await begin(state); const final = await second(first);
    button(final, 'Eliminar nota').click();
    assert.equal(await result, true); assert.equal(state.trash.length, 1);
    assert.equal(state.files.has(CURRENT), false); assert.equal(state.plugin.notes.has(CURRENT), false);
    assert.equal(notices.at(-1), 'Nota eliminada.'); assert.equal(state.plugin.lastPath, '');
  });
  await test('native completion never removes a replacement recreated at the confirmed path', async () => {
    for (const nativeResult of [true, undefined]) {
      const state = setup(); state.fileManager.trashResult = nativeResult;
      const replacement = new TFile(CURRENT, '# Una nota recreada');
      state.vault.afterTrash = () => state.files.set(CURRENT, replacement);
      const { result, first } = await begin(state); const final = await second(first);
      button(final, 'Eliminar nota').click();
      assert.equal(await result, false); assert.equal(state.trash.length, 1);
      assert.equal(state.files.get(CURRENT), replacement); assert.ok(state.plugin.notes.has(CURRENT));
      assert.equal(state.opens.length, 0); assert.equal(state.saved.length, 0); assert.equal(notices.length, 0);
    }
  });
  await test('content changed after the first confirmation aborts before final deletion', async () => {
    const state = setup(); const { result, first } = await begin(state); const final = await second(first);
    state.current.content += '\nUna edición nueva.'; state.current.stat.mtime++;
    button(final, 'Eliminar nota').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0); assert.ok(state.files.has(CURRENT)); assert.match(notices.at(-1), /Volvé a iniciar/);
  });
  await test('a replaced file at the same path is never deleted', async () => {
    const state = setup(); const { result, first } = await begin(state); const final = await second(first);
    const replacement = new TFile(CURRENT, '# Otra nota'); state.files.set(CURRENT, replacement);
    button(final, 'Eliminar nota').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0); assert.equal(state.files.get(CURRENT), replacement);
  });
  await test('renaming the confirmed file invalidates its identity', async () => {
    const state = setup(); const { result, first } = await begin(state); const final = await second(first);
    state.files.delete(CURRENT); state.current.path = OLDER; state.files.set(OLDER, state.current);
    button(final, 'Eliminar nota').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0); assert.ok(state.files.has(OLDER));
  });
  await test('unsaved editor changes invalidate the confirmation snapshot', async () => {
    const state = setup(); let editorText = state.current.content; state.currentLeaf.view.editor = { getValue: () => editorText };
    const { result, first } = await begin(state); const final = await second(first); editorText += '\nTodavía no guardado.';
    button(final, 'Eliminar nota').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0);
  });
  await test('a CRLF file and its LF editor representation allow the same confirmed deletion', async () => {
    const state = setup(); state.current.content = '# Un pensamiento\r\n\r\nTexto de la nota.'; state.current.stat.size = state.current.content.length;
    state.currentLeaf.view.editor = { getValue: () => state.current.content.replace(/\r\n/g, '\n') };
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click();
    assert.equal(await result, true); assert.equal(state.trash.length, 1); assert.equal(state.trash[0].file, state.current);
  });
  await test('a raw newline change still invalidates the vault content snapshot', async () => {
    const state = setup(); state.current.content = '# Un pensamiento\r\n\r\nTexto de la nota.'; state.current.stat.size = state.current.content.length;
    const { result, first } = await begin(state); const final = await second(first);
    state.current.content = state.current.content.replace(/\r\n/g, '\n');
    button(final, 'Eliminar nota').click(); assert.equal(await result, false); assert.equal(state.trash.length, 0);
  });
  await test('reentrant requests and repeated clicks cannot start concurrent delete flows', async () => {
    const state = setup(); const { result, first } = await begin(state);
    assert.equal(await state.plugin.requestDelete({ path: CURRENT }), false); assert.equal(modals.length, 1);
    const continueButton = button(first, 'Continuar'); continueButton.click(); continueButton.click(); await settle(); assert.equal(modals.length, 2);
    button(modals[1], 'Eliminar nota').click(); assert.equal(await result, true); assert.equal(state.trash.length, 1);
  });
  await test('plugin unload closes and cancels either pending confirmation', async () => {
    for (const stage of [1, 2]) {
      const state = setup(); const { result, first } = await begin(state); const modal = stage === 2 ? await second(first) : first;
      state.plugin.onunload(); assert.equal(modal.isOpen, false); assert.equal(await result, false); assert.equal(state.trash.length, 0);
    }
  });
  await test('an active deletion opens the next chronological note in reading mode', async () => {
    const state = setup([NEWER, CURRENT, OLDER]); const unrelated = state.makeLeaf('canvas');
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click(); assert.equal(await result, true);
    assert.equal(state.opens.length, 1); assert.equal(state.opens[0].filePath, OLDER); assert.equal(state.opens[0].mode, 'preview'); assert.equal(unrelated.state.type, 'canvas'); assert.ok(state.leaves.includes(unrelated));
  });
  await test('deleting the last active note restores the Mneme blank without closing other documents', async () => {
    const state = setup(); const unrelated = state.makeLeaf('markdown', new TFile('README.md', '# Manual'));
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click(); assert.equal(await result, true);
    assert.equal(state.workspace.activeLeaf.state.type, 'mneme-blank'); assert.equal(unrelated.state.state.file, 'README.md'); assert.equal(state.opens.length, 0);
  });
  await test('a nonactive deletion leaves the current document and selection untouched', async () => {
    const state = setup([CURRENT, OLDER]); state.plugin.activePath = OLDER;
    const older = state.makeLeaf('markdown', state.files.get(OLDER)); state.workspace.activeLeaf = older;
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click(); assert.equal(await result, true);
    assert.equal(state.workspace.activeLeaf, older); assert.equal(state.opens.length, 0);
  });
  await test('if Obsidian reuses the old leaf for another document, fallback preserves it', async () => {
    const state = setup([CURRENT, OLDER]); const unrelated = new TFile('README.md', '# Manual');
    state.vault.afterTrash = () => { state.currentLeaf.state = { type: 'markdown', state: { file: unrelated.path } }; state.currentLeaf.view = { file: unrelated, getViewType: () => 'markdown' }; };
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click(); assert.equal(await result, true);
    assert.equal(state.currentLeaf.view.file, unrelated); assert.equal(state.opens[0].filePath, OLDER); assert.equal(state.leaves.length, 2);
  });
  await test('a failed trash operation preserves the note and clears the pending flow', async () => {
    const state = setup(); state.vault.beforeTrash = async () => { throw new Error('simulated permission failure'); };
    const { result, first } = await begin(state); button(await second(first), 'Eliminar nota').click(); assert.equal(await result, false);
    assert.ok(state.files.has(CURRENT)); assert.equal(state.plugin.deletionFlow, null); assert.equal(state.opens.length, 0);
    assert.equal(errors.length, 1);
  });

})().catch(error => { console.error(error); process.exitCode = 1; });
