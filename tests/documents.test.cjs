const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

function documentModel(containers = []) {
  const classes = new Set();
  return { classes, querySelectorAll: () => containers, body: { classList: { add: value => classes.add(value), remove: value => classes.delete(value) } } };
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
