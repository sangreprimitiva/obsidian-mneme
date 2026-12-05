const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

function documentModel() {
  const classes = new Set();
  return { classes, body: { classList: { add: value => classes.add(value), remove: value => classes.delete(value) } } };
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
