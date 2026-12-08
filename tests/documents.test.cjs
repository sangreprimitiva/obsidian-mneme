const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

function documentModel(containers = [], options = []) {
  const classes = new Set();
  return { classes, querySelectorAll(selector) {
    if (selector === '.mneme-only-archive-selector') return options.filter(item => item.classes.has('mneme-only-archive-selector'));
    if (selector === '.workspace-drawer.mod-left .workspace-drawer-tab-options') return options.filter(item => item.side === 'left');
    return containers;
  }, body: { classList: { add: value => classes.add(value), remove: value => classes.delete(value) } } };
}
function helpers(document) {
  return loadPlugin({ document, require: () => ({ Plugin: class {}, ItemView: class {}, Modal: class {}, MarkdownView: class {} }) }).__test;
}

test('quiet mode applies and undoes its body class in every workspace document', () => {
  const main = documentModel(), popout = documentModel();
  const { workspaceDocuments, setShell } = helpers(main);
  const workspace = {
    containerEl: { ownerDocument: main },
    iterateAllLeaves(callback) {
      for (const doc of [main, popout, popout]) callback({ view: { containerEl: { ownerDocument: doc } } });
    }
  };
  assert.equal(workspaceDocuments(workspace).length, 2);
  setShell(workspace, true);
  assert.ok(main.classes.has('mneme-shell')); assert.ok(popout.classes.has('mneme-shell'));
  setShell(workspace, false);
  assert.equal(main.classes.size, 0); assert.equal(popout.classes.size, 0);
});

test('a newly opened window receives the shell before its first leaf is attached', () => {
  const main = documentModel(), opening = documentModel();
  const { setShell } = helpers(main);
  const workspace = { containerEl: { ownerDocument: main }, iterateAllLeaves() {} };
  setShell(workspace, true, opening);
  assert.ok(opening.classes.has('mneme-shell')); assert.ok(main.classes.has('mneme-shell'));
});

test('layout changes keep the archive visible and restore native sidebars outside quiet mode', () => {
  function container(archive = false) {
    const classes = new Set();
    return {
      archive, classes,
      querySelector() { return this.archive ? {} : null; },
      classList: { toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); } }
    };
  }
  const native = container(), archive = container(true), tabs = container(true);
  const main = documentModel([native, archive, tabs]);
  const { setShell } = helpers(main);
  const workspace = { containerEl: { ownerDocument: main }, iterateAllLeaves() {} };
  setShell(workspace, true);
  assert.ok(native.classes.has('mneme-native-sidebar'));
  assert.equal(archive.classes.size, 0); assert.equal(tabs.classes.size, 0);
  // The native view was replaced by a newly created archive after layout ready.
  native.archive = true; archive.archive = false;
  setShell(workspace, true);
  assert.equal(native.classes.size, 0); assert.ok(archive.classes.has('mneme-native-sidebar'));
  setShell(workspace, false);
  for (const item of [native, archive, tabs]) assert.equal(item.classes.size, 0);
});

function panelOptions(types, side = 'left') {
  const classes = new Set();
  return { types, side, classes,
    querySelectorAll(selector) { assert.equal(selector, '.workspace-drawer-tab-options-list .workspace-tab-header'); return this.types.map(type => ({ dataset: { type } })); },
    classList: { toggle(name, enabled) { if (enabled) classes.add(name); else classes.delete(name); } }
  };
}

test('only an archive-only left mobile panel picker is marked, while vault switching stays untouched', () => {
  const sole = panelOptions(['mneme-archive']);
  const multiple = panelOptions(['mneme-archive', 'outline']);
  const native = panelOptions(['file-explorer']); const empty = panelOptions([]);
  const right = panelOptions(['mneme-archive'], 'right');
  const vaultSwitcher = { classes: new Set() };
  const doc = documentModel([], [sole, multiple, native, empty, right]);
  const { setShell } = helpers(doc); const workspace = { containerEl: { ownerDocument: doc }, iterateAllLeaves() {} };
  setShell(workspace, true);
  assert.ok(sole.classes.has('mneme-only-archive-selector'));
  for (const item of [multiple, native, empty, right, vaultSwitcher]) assert.equal(item.classes.size, 0);
});

test('mobile panel picker markers are removed when alternatives appear, the picker moves or quiet mode ends', () => {
  const options = panelOptions(['mneme-archive']); const doc = documentModel([], [options]);
  const { setShell } = helpers(doc); const workspace = { containerEl: { ownerDocument: doc }, iterateAllLeaves() {} };
  setShell(workspace, true); assert.equal(options.classes.size, 1);
  options.types.push('bookmarks'); setShell(workspace, true); assert.equal(options.classes.size, 0);
  options.types.pop(); setShell(workspace, true); assert.equal(options.classes.size, 1);
  options.side = 'right'; setShell(workspace, true); assert.equal(options.classes.size, 0);
  options.side = 'left'; setShell(workspace, true); assert.equal(options.classes.size, 1);
  setShell(workspace, false); assert.equal(options.classes.size, 0);
});
