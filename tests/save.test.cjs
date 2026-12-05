/* Explicit mode controls and saving, with native-view mocks and an in-memory disk only. */
const assert = require('node:assert/strict');
const nodeTest = require('node:test');
const loadPlugin = require('./load-plugin.cjs');
const notices = [], errors = [];
const FILE = '2026-12-05-16-36-30.md';
const OTHER = '2026-12-05-18-00-00.md';
const defer = () => { let resolve, reject; const promise = new Promise((yes, no) => { resolve = yes; reject = no; }); return { promise, resolve, reject }; };
class TFile { constructor(filePath) { this.path = filePath; } }
class TextFileView {
  async save(unload) {
    this.saveCalls++; this.saveArgs.push(unload); this.events.push('native-save');
    const file = this.file, content = this.getViewData();
    const pending = (async () => { await this.beforeWrite?.(); this.disk.set(file.path, content); this.events.push('disk-write'); })();
    this.savePromise = pending;
    try { await pending; } finally { if (this.savePromise === pending) this.savePromise = null; }
  }
}
class MarkdownView extends TextFileView {
  constructor(file, disk) {
    super(); this.file = file; this.disk = disk; this.data = '# Título\n\nTexto nuevo.'; this.mode = 'source'; this.saveCalls = 0; this.saveArgs = []; this.events = []; this.savePromise = null;
    this.editor = { getValue: () => this.data, focus: () => { this.focused = true; } };
  }
  getMode() { return this.mode; }
  getViewData() { return this.data; }
}
class Scope {
  constructor(parent) { this.parent = parent; this.keys = []; }
  register(modifiers, key, callback) { const binding = { modifiers, key, callback }; this.keys.push(binding); return binding; }
  unregister(binding) { this.keys = this.keys.filter(item => item !== binding); }
  handleKey(event) {
    for (const binding of this.keys) {
      const result = binding.callback(event);
      if (result !== undefined || binding.key !== null || binding.modifiers !== null) return result;
    }
    return this.parent?.handleKey(event);
  }
}
const documentMock = { body: { classList: { remove() {} } }, querySelectorAll: () => [], querySelector: () => null };
const context = {
  module: { exports: {} }, console: { ...console, error: (...args) => errors.push(args) }, Date, Map, Set, WeakMap, Intl, clearTimeout, document: documentMock,
  require(name) { assert.equal(name, 'obsidian'); return { Plugin: class {}, ItemView: class {}, Modal: class {}, TFile, MarkdownView, Notice: class { constructor(text) { notices.push(text); } } }; }
};
loadPlugin(context);
const Mneme = context.module.exports;
function control(mode) {
  const classes = new Set();
  return { dataset: mode ? { mode } : {}, attrs: {}, classList: { toggle(name, active) { if (active) classes.add(name); else classes.delete(name); } }, setAttribute(name, value) { this.attrs[name] = value; }, classes };
}
function setup() {
  notices.length = 0; errors.length = 0;
  const file = new TFile(FILE), other = new TFile(OTHER); const disk = new Map([[FILE, '# Viejo'], [OTHER, '# Otra nota']]);
  const files = new Map([[FILE, file], [OTHER, other]]); const view = new MarkdownView(file, disk);
  const read = control('preview'), edit = control('source'), save = control();
  const header = { dataset: {}, querySelectorAll: () => [read, edit], querySelector: selector => selector === '.mneme-save-button' ? save : null };
  const doc = { modal: false, body: { classList: { add() {}, remove() {} } }, querySelectorAll: () => [], querySelector() { return this.modal ? {} : null; } };
  const content = { ownerDocument: doc };
  view.editMode = { cm: { contentDOM: content } };
  view.containerEl = { ownerDocument: doc, querySelector: selector => selector.includes('mneme-note-header') ? header : content, contains: node => node === content };
  const leaf = {
    view, state: { type: 'markdown', state: { file: FILE, mode: 'source' } }, modeCalls: [], working: false, dropped: 0,
    getViewState() { return this.state; },
    async setViewState(state) {
      if (this.working) { this.dropped++; return; }
      this.working = true;
      try { this.state = state; this.modeCalls.push(state.state.mode); this.view.mode = state.state.mode; view.events.push(`mode:${state.state.mode}`); await this.beforeMode?.(state); }
      finally { this.working = false; }
    }
  };
  let manualWrites = 0;
  view.leaf = leaf;
  const workspace = { activeLeaf: leaf, iterateAllLeaves(callback) { callback(leaf); }, getActiveViewOfType(Type) { return this.activeLeaf?.view instanceof Type ? this.activeLeaf.view : null; } };
  const plugin = new Mneme(); plugin.app = { workspace, vault: { getAbstractFileByPath: filePath => files.get(filePath), modify() { manualWrites++; throw new Error('manual writes are forbidden'); } } };
  plugin.stopped = false; plugin.shellEnabled = true; plugin.saveOperations = new Map(); plugin.modeObservers = new Map();
  const event = options => {
    const input = { nodeType: 1, ownerDocument: doc, closest: selector => selector === '.cm-content' ? content : null };
    return { key: 'Enter', ctrlKey: true, target: input, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; }, ...options };
  };
  return { plugin, leaf, view, file, other, files, disk, read, edit, save, header, doc, content, workspace, event, manualWrites: () => manualWrites };
}
async function settle() { for (let i = 0; i < 10; i++) await Promise.resolve(); }
async function test(name, run) { await nodeTest(name, run); }
(async () => {
  await test('both mode options stay explicit and expose the current mode with aria-pressed', async () => {
    const s = setup(); s.plugin.updateModeButton(s.view, s.header);
    assert.equal(s.read.attrs['aria-pressed'], 'false'); assert.equal(s.edit.attrs['aria-pressed'], 'true'); assert.equal(s.save.hidden, false);
    s.view.mode = 'preview'; s.plugin.updateModeButton(s.view, s.header);
    assert.equal(s.read.attrs['aria-pressed'], 'true'); assert.equal(s.edit.attrs['aria-pressed'], 'false'); assert.equal(s.save.hidden, true);
    assert.equal(s.read.hidden, undefined); assert.equal(s.edit.hidden, undefined);
  });
  await test('inherited native save(false) reaches disk before switching to preview', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise;
    assert.equal(Object.hasOwn(s.view, 'save'), false);
    const result = s.plugin.saveAndRead(s.leaf); await settle();
    assert.equal(s.view.saveCalls, 1); assert.equal(s.view.mode, 'source'); assert.equal(s.save.disabled, true); assert.equal(s.read.disabled, true); assert.equal(s.save.textContent, 'Guardando…');
    gate.resolve(); assert.equal(await result, true);
    assert.equal(s.disk.get(FILE), s.view.data); assert.equal(s.view.saveArgs.join(','), 'false'); assert.equal(s.view.events.join(','), 'native-save,disk-write,mode:preview');
    assert.equal(s.save.disabled, false); assert.equal(s.save.hidden, true); assert.equal(s.manualWrites(), 0);
  });
  await test('failed native saving leaves the note editable and re-enables controls', async () => {
    const s = setup(); s.view.beforeWrite = async () => { throw new Error('permission denied'); };
    assert.equal(await s.plugin.saveAndRead(s.leaf), false); assert.equal(s.view.mode, 'source'); assert.equal(s.disk.get(FILE), '# Viejo'); assert.equal(s.save.disabled, false); assert.equal(s.save.hidden, false); assert.match(notices.at(-1), /sigue en edición/);
  });
  await test('repeated save requests share no concurrent native writes', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise;
    const first = s.plugin.saveAndRead(s.leaf); await settle(); assert.equal(await s.plugin.saveAndRead(s.leaf), false); assert.equal(s.view.saveCalls, 1);
    gate.resolve(); assert.equal(await first, true); assert.equal(s.plugin.saveOperations.size, 0);
  });
  await test('switching the document while a previous native write is pending saves no other file', async () => {
    const s = setup(); const gate = defer(); s.view.savePromise = gate.promise;
    const result = s.plugin.saveAndRead(s.leaf); await settle(); assert.equal(s.view.saveCalls, 0);
    s.view.file = s.other; gate.resolve(); assert.equal(await result, false); assert.equal(s.view.saveCalls, 0); assert.equal(s.leaf.modeCalls.length, 0); assert.equal(s.disk.get(OTHER), '# Otra nota');
  });
  await test('replacing or renaming the original TFile while waiting cancels saving', async () => {
    for (const action of ['replace', 'rename']) {
      const s = setup(); const gate = defer(); s.view.savePromise = gate.promise; const result = s.plugin.saveAndRead(s.leaf); await settle();
      if (action === 'replace') s.files.set(FILE, new TFile(FILE)); else s.file.path = OTHER;
      gate.resolve(); assert.equal(await result, false); assert.equal(s.view.saveCalls, 0); assert.equal(s.leaf.modeCalls.length, 0);
    }
  });
  await test('the original view can finish its write without switching a newly opened file to preview', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise; const result = s.plugin.saveAndRead(s.leaf); await settle();
    s.view.file = s.other; gate.resolve(); assert.equal(await result, false); assert.equal(s.view.saveCalls, 1); assert.equal(s.disk.get(OTHER), '# Otra nota'); assert.equal(s.leaf.modeCalls.length, 0);
  });
  await test('typing during the save keeps the newer text in editing mode', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise; const savedText = s.view.data;
    const result = s.plugin.saveAndRead(s.leaf); await settle(); s.view.data += '\nUn cambio más.'; gate.resolve();
    assert.equal(await result, false); assert.equal(s.disk.get(FILE), savedText); assert.match(s.view.data, /Un cambio más/); assert.equal(s.view.mode, 'source'); assert.match(notices.at(-1), /cambios nuevos/); assert.equal(s.save.disabled, false);
  });
  await test('navigating to another leaf during save prevents mode changes in either leaf', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise; const result = s.plugin.saveAndRead(s.leaf); await settle();
    s.workspace.activeLeaf = { view: new MarkdownView(s.other, s.disk) }; gate.resolve();
    assert.equal(await result, false); assert.equal(s.leaf.modeCalls.length, 0); assert.equal(s.workspace.activeLeaf.view.saveCalls, 0);
  });
  await test('unloading the plugin cancels transition after the native write', async () => {
    const s = setup(); const gate = defer(); s.view.beforeWrite = () => gate.promise; const result = s.plugin.saveAndRead(s.leaf); await settle();
    s.plugin.onunload(); gate.resolve(); assert.equal(await result, false); assert.equal(s.leaf.modeCalls.length, 0);
  });
  await test('reading mode uses saveAndRead while choosing editing is direct and explicit', async () => {
    const s = setup(); let saves = 0; s.plugin.saveAndRead = async leaf => { assert.equal(leaf, s.leaf); saves++; return true; };
    assert.equal(await s.plugin.setNoteMode(s.leaf, 'preview'), true); assert.equal(saves, 1);
    s.view.mode = 'preview'; assert.equal(await s.plugin.setNoteMode(s.leaf, 'source'), true); assert.equal(s.view.mode, 'source'); assert.equal(saves, 1); assert.equal(s.view.focused, true);
    assert.equal(await s.plugin.setNoteMode(s.leaf, 'source'), true); assert.equal(s.leaf.modeCalls.length, 1);
  });
  await test('Ctrl+Enter and Cmd+Enter use exactly the same save path inside the editor', async () => {
    for (const modifier of [{ ctrlKey: true, metaKey: false }, { ctrlKey: false, metaKey: true }]) {
      const s = setup(); let saves = 0; s.plugin.saveAndRead = async leaf => { assert.equal(leaf, s.leaf); saves++; };
      const event = s.event(modifier); assert.equal(s.plugin.handleSaveShortcut(event), true); assert.equal(saves, 1); assert.equal(event.prevented, true); assert.equal(event.stopped, true);
    }
  });
  await test('native view scope handles save before the global hotkey and delegates unrelated events', async () => {
    const s = setup(); let nativeCalls = 0, saves = 0;
    const parent = { handleKey() { nativeCalls++; return 'native'; } }; s.view.initialScope = new Scope(parent); s.view.scope = s.view.initialScope;
    s.plugin.saveAndRead = async () => { saves++; };
    s.plugin.bindSaveShortcut(s.view); s.plugin.bindSaveShortcut(s.view); assert.equal(s.view.scope.keys.length, 1);
    assert.equal(s.view.scope.handleKey(s.event()), false); assert.equal(saves, 1); assert.equal(nativeCalls, 0);
    assert.equal(s.view.scope.handleKey(s.event({ target: { closest: () => null } })), 'native'); assert.equal(saves, 1); assert.equal(nativeCalls, 1);
    assert.equal(s.view.scope.handleKey(s.event({ key: 'a', ctrlKey: false })), 'native'); assert.equal(nativeCalls, 2);
    s.plugin.onunload(); assert.equal(s.view.scope.keys.length, 0); assert.equal(s.plugin.saveShortcutBindings.size, 0);
  });
  await test('replacing a native scope unregisters only the plugin binding from its previous scope', async () => {
    const s = setup(); const original = new Scope(); original.register(null, null, () => undefined); s.view.initialScope = original;
    s.plugin.bindSaveShortcut(s.view); assert.equal(original.keys.length, 2);
    const replacement = new Scope(); s.view.initialScope = replacement; s.plugin.bindSaveShortcut(s.view);
    assert.equal(original.keys.length, 1); assert.equal(replacement.keys.length, 1);
  });
  await test('shortcut ignores search fields, dialogs, IME, modifiers, repeats and unrelated keys', async () => {
    const cases = [
      { shiftKey: true }, { altKey: true }, { isComposing: true }, { keyCode: 229 }, { repeat: true }, { key: 'n' }, { ctrlKey: false, metaKey: false }, { defaultPrevented: true },
      { target: { closest: () => ({}) } }, { target: { closest: () => null } }
    ];
    for (const options of cases) {
      const s = setup(); let saves = 0; s.plugin.saveAndRead = async () => { saves++; }; const event = s.event(options);
      assert.equal(s.plugin.handleSaveShortcut(event), false); assert.equal(saves, 0); assert.equal(event.prevented, undefined);
    }
    const s = setup(); s.doc.modal = true; let saves = 0; s.plugin.saveAndRead = async () => { saves++; };
    assert.equal(s.plugin.handleSaveShortcut(s.event()), false); assert.equal(saves, 0);
  });
  await test('shortcut never saves reading mode, non-note files or inactive/embedded editor content', async () => {
    for (const change of [s => { s.view.mode = 'preview'; }, s => { s.view.file = new TFile('README.md'); }, s => { s.view.editMode.cm.contentDOM = {}; }, s => { s.plugin.shellEnabled = false; }]) {
      const s = setup(); change(s); let saves = 0; s.plugin.saveAndRead = async () => { saves++; };
      assert.equal(s.plugin.handleSaveShortcut(s.event()), false); assert.equal(saves, 0);
    }
  });
  await test('missing native save fails safely rather than writing the editor string manually', async () => {
    const s = setup(); s.view.save = undefined; assert.equal(await s.plugin.saveAndRead(s.leaf), false); assert.equal(s.view.mode, 'source'); assert.equal(s.manualWrites(), 0); assert.equal(s.disk.get(FILE), '# Viejo');
  });
  await test('an error changing preview restores editing after successful persistence', async () => {
    const s = setup(); s.leaf.beforeMode = async state => { if (state.state.mode === 'preview') throw new Error('preview failed'); };
    assert.equal(await s.plugin.saveAndRead(s.leaf), false); assert.equal(s.view.mode, 'source'); assert.equal(s.disk.get(FILE), s.view.data); assert.equal(s.leaf.modeCalls.join(','), 'preview,source');
  });
  await test('draining an older write rechecks identity and saves the latest stable editor content', async () => {
    const s = setup(); const gate = defer(); s.view.savePromise = gate.promise.then(() => { s.view.savePromise = null; });
    const result = s.plugin.saveAndRead(s.leaf); await settle(); s.view.data += '\nÚltimo cambio antes del guardado.'; gate.resolve();
    assert.equal(await result, true); assert.equal(s.view.saveCalls, 1); assert.equal(s.disk.get(FILE), s.view.data); assert.equal(s.view.mode, 'preview');
  });

  await test('Guardar waits for a pending source transition instead of silently dropping preview', async () => {
    const s = setup(); const gate = defer(); s.view.mode = 'preview';
    s.leaf.beforeMode = state => state.state.mode === 'source' ? gate.promise : undefined;
    const editing = s.plugin.setNoteMode(s.leaf, 'source'); await settle();
    assert.equal(s.leaf.working, true); assert.equal(s.view.mode, 'source');
    const saving = s.plugin.saveAndRead(s.leaf); await settle(); assert.equal(s.view.saveCalls, 0);
    gate.resolve(); assert.equal(await editing, true); assert.equal(await saving, true);
    assert.equal(s.view.mode, 'preview'); assert.equal(s.disk.get(FILE), s.view.data); assert.equal(s.leaf.dropped, 0);
  });
  await test('Guardar waits for an opening leaf to become idle before writing', async () => {
    const s = setup(); s.leaf.working = true; s.plugin.explicitOpenModes.set(s.leaf, 'source');
    const saving = s.plugin.saveAndRead(s.leaf); await settle(); assert.equal(s.view.saveCalls, 0);
    s.plugin.explicitOpenModes.delete(s.leaf); s.leaf.working = false;
    assert.equal(await saving, true); assert.equal(s.view.mode, 'preview'); assert.equal(s.leaf.dropped, 0);
  });
  await test('changing the document while waiting for leaf idle cancels without a write', async () => {
    const s = setup(); s.leaf.working = true; const saving = s.plugin.saveAndRead(s.leaf); await settle();
    s.view.file = s.other; assert.equal(await saving, false); assert.equal(s.view.saveCalls, 0); assert.equal(s.disk.get(OTHER), '# Otra nota');
  });
  await test('a silently ignored preview transition never reports successful saving and reading', async () => {
    const s = setup(); s.leaf.setViewState = async () => {};
    assert.equal(await s.plugin.saveAndRead(s.leaf), false); assert.equal(s.view.mode, 'source'); assert.equal(s.save.disabled, false);
  });
  await test('waiting for a stuck native leaf has a bounded timeout and honors cancellation', async () => {
    const s = setup(); s.leaf.working = true;
    await assert.rejects(Mneme.__test.waitForLeafIdle(s.leaf, () => true, () => false, 0), /did not finish in time/);
    assert.equal(await Mneme.__test.waitForLeafIdle(s.leaf, () => false, () => false, 0), false);
  });
})().catch(error => { console.error(error); process.exitCode = 1; });
