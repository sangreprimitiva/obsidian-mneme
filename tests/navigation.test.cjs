const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

function setup(mobile = false) {
  const calls = [], menus = [];
  class TFile { constructor(path) { this.path = path; } }
  class Menu {
    constructor() { this.items = []; menus.push(this); }
    addItem(callback) {
      const item = { setTitle(title) { this.title = title; return this; }, setIcon(icon) { this.icon = icon; return this; }, onClick(action) { this.action = action; return this; } };
      callback(item); this.items.push(item); return this;
    }
    addSeparator() { return this; }
    showAtMouseEvent(event) { this.event = event; }
  }
  const Mneme = loadPlugin({ require: () => ({ Plugin: class {}, ItemView: class {}, Modal: class {}, MarkdownView: class {}, TFile, Menu,
    Platform: { isMobile: mobile, isMobileApp: mobile, isMacOS: false, isIosApp: false } }) });
  const commands = { result: true, executeCommandById(id) { assert.equal(this, commands); calls.push(['command', id]); return this.result; } };
  const settings = { open() { assert.equal(this, settings); calls.push(['settings']); }, openTabById(id) { assert.equal(this, settings); calls.push(['tab', id]); } };
  const plugin = new Mneme(); plugin.app = { commands, setting: settings, plugins: { plugins: {} } };
  plugin.activePath = 'Pensamientos/2026/12/2026-12-08-09-15-30.md'; plugin.lastPath = plugin.activePath;
  return { plugin, calls, commands, settings, menus, TFile };
}

for (const mobile of [false, true]) {
  test(`switch vault opens the native picker without changing the current vault on ${mobile ? 'Android' : 'desktop'}`, () => {
    const s = setup(mobile); const path = s.plugin.activePath;
    assert.equal(s.plugin.openVaultSwitcher(), undefined);
    assert.deepEqual(s.calls, [['command', 'app:switch-vault']]);
    assert.equal(s.plugin.shellEnabled, true); assert.equal(s.plugin.activePath, path); assert.equal(s.plugin.lastPath, path);
  });
}

test('the vault manager is used only if the native switch command cannot run', () => {
  const s = setup(true); s.commands.result = false;
  s.plugin.openVaultSwitcher();
  assert.deepEqual(s.calls, [['command', 'app:switch-vault'], ['command', 'app:open-vault']]);
  assert.equal(s.plugin.shellEnabled, true);
});

test('language opens the Mneme settings tab after the native settings dialog', () => {
  const s = setup(true); s.plugin.openLanguageSettings();
  assert.deepEqual(s.calls, [['settings'], ['tab', 'mneme']]); assert.equal(s.plugin.shellEnabled, true);
});

test('Obsidian settings open directly without redirecting to a plugin tab', () => {
  const s = setup(); s.plugin.openObsidianSettings();
  assert.deepEqual(s.calls, [['settings']]); assert.equal(s.plugin.shellEnabled, true);
});

test('an authenticated sync opens its own status screen without changing vault settings', () => {
  const s = setup();
  const sync = { hasToken: () => true, openStatus() { assert.equal(this, sync); s.calls.push(['sync-status']); } };
  s.plugin.app.plugins.plugins['github-app-sync'] = sync;
  s.plugin.openSync(); assert.deepEqual(s.calls, [['sync-status']]);
});

test('sync setup opens the correct settings tab when authentication or the status screen is unavailable', () => {
  for (const sync of [undefined, { hasToken: () => false, openStatus() { throw Error('Unauthenticated status must not open'); } }, { hasToken: () => true }]) {
    const s = setup(true); if (sync) s.plugin.app.plugins.plugins['github-app-sync'] = sync;
    s.plugin.openSync(); assert.deepEqual(s.calls, [['settings'], ['tab', 'github-app-sync']]);
  }
});

test('the thought menu still exposes its note actions independently of the inline settings panel', () => {
  const s = setup(); const path = s.plugin.activePath; const file = new s.TFile(path); const event = {};
  s.plugin.app.vault = { getAbstractFileByPath: requested => requested === path ? file : null };
  const deleted = []; s.plugin.requestDelete = note => { deleted.push(note); };
  s.plugin.noteMenu({ path, title: 'A thought' }, event);
  assert.equal(s.menus.length, 1); assert.equal(s.menus[0].event, event);
  assert.deepEqual(s.menus[0].items.map(item => item.icon), ['copy', 'file-text', 'trash-2']);
  s.menus[0].items.find(item => item.icon === 'trash-2').action();
  assert.equal(deleted.length, 1); assert.equal(deleted[0].path, path); assert.equal(deleted[0].title, 'A thought');
});
