/* Archive domain and restoration tests against the actual TypeScript bundle. */
const assert = require('node:assert/strict');
const nodeTest = require('node:test');
const loadPlugin = require('./load-plugin.cjs');
const context = { module: { exports: {} }, require: name => {
  assert.equal(name, 'obsidian'); return { Plugin: class {}, ItemView: class {}, MarkdownView: class {}, TFile: class {}, Modal: class {} };
}, console, Date, Set, Map, Intl };
loadPlugin(context);
const { parseFilename, filename, dayKey, plainText, parseNote, queryTokens, matchesNote, calendarCells } = context.module.exports.__test;
function test(name, run) { return nodeTest(name, run); }

test('filenames preserve all six local civil date fields', () => {
  const d = new Date(2026, 11, 1, 8, 4, 9);
  assert.equal(filename(d), '2026-12-01-08-04-09.md');
  assert.equal(dayKey(d), '2026-12-01');
  const date = parseFilename(filename(d));
  assert.equal(date.key, '2026-12-01'); assert.equal(date.hour, 8); assert.equal(date.minute, 4); assert.equal(date.second, 9);
});
test('only valid timestamps in legacy root or the thought tree enter the archive', () => {
  for (const name of ['README.md', '2026-12-01.md', 'notas/2026-12-01-00-00-00.md', '2026-2-01-00-00-00.md', '2026-02-30-00-00-00.md', '2025-02-29-00-00-00.md', '2026-13-01-00-00-00.md', '2026-12-00-00-00-00.md', '2026-12-01-24-00-00.md', '2026-12-01-12-60-00.md', '2026-12-01-12-00-60.md']) assert.equal(parseFilename(name), null, name);
  assert.ok(parseFilename('2024-02-29-23-59-59.md'));
});

test('nested note dates come from the basename even when a note was placed in another month', () => {
  for (const folder of ['Pensamientos/2026/12', 'Pensamientos/2020/01', 'Pensamientos/imported/older']) {
    const path = `${folder}/2024-02-29-23-59-59.md`;
    const date = parseFilename(path);
    assert.equal(date.key, '2024-02-29'); assert.equal(date.monthKey, '2024-02'); assert.equal(date.yearKey, '2024'); assert.equal(date.sort, '2024-02-29-23-59-59');
    const note = parseNote(path, '# Café\n\nUna idea de diseño. #ideas/luz\n![](../../../Adjuntos/foto.png)');
    assert.equal(note.path, path); assert.equal(note.image, '../../../Adjuntos/foto.png');
    assert.ok(matchesNote(note, 'cafe #ideas', '2024-02')); assert.equal(matchesNote(note, '', '2020'), false);
  }
  for (const path of ['/Pensamientos/2024/02/2024-02-29-23-59-59.md', 'Pensamientos/../2024-02-29-23-59-59.md', 'Pensamientos//2024-02-29-23-59-59.md', 'Other/Pensamientos/2024-02-29-23-59-59.md']) assert.equal(parseFilename(path), null);
});
test('civil dates are not changed by daylight-saving gaps', () => {
  assert.equal(parseFilename('2026-03-08-02-30-00.md').hour, 2);
});
test('a title, excerpt, tags and wiki image come from one markdown note', () => {
  const note = parseNote('2026-12-01-08-04-09.md', '---\ntags: [ideas]\n---\n# Una **observación**\n\nUna mesa, una sombra. #diseño #ideas/luz\n\n![[Adjuntos/mesa.png|200]]', ['#ideas']);
  assert.equal(note.title, 'Una observación'); assert.match(note.snippet, /Una mesa, una sombra/);
  assert.equal(note.image, 'Adjuntos/mesa.png'); assert.ok(note.tags.includes('#diseño')); assert.ok(note.tags.includes('#ideas'));
});
test('an untitled or image-only thought remains visible', () => {
  assert.equal(parseNote('2026-12-01-00-00-00.md', '').title, '');
  assert.equal(parseNote('2026-12-01-00-00-00.md', '![[foto.png]]').title, '');
  assert.equal(parseNote('2026-12-01-00-00-00.md', 'Una frase sin encabezado\n\nLo que sigue.').title, 'Una frase sin encabezado');
});
test('all Markdown heading levels can provide a title', () => {
  for (let level = 1; level <= 6; level++) {
    const note = parseNote('2026-12-01-00-00-00.md', `${'#'.repeat(level)} Mi pensamiento\n\nUna idea suelta.`);
    assert.equal(note.title, 'Mi pensamiento'); assert.equal(note.snippet, 'Una idea suelta.');
  }
});
test('tags inside code do not become note tags', () => {
  const note = parseNote('2026-12-01-00-00-00.md', '# Idea\n\n```js\n#falso\n```\n\n`#tampoco` y #verdadero');
  assert.equal(note.tags.includes('#falso'), false); assert.equal(note.tags.includes('#tampoco'), false); assert.ok(note.tags.includes('#verdadero'));
});
test('the first actual image wins and non-image wikilinks do not become thumbnails', () => {
  const note = parseNote('2026-12-01-00-00-00.md', '# Idea\n![[documento.pdf]]\n![imagen](<Adjuntos/una foto.jpg>)\n![[otra.png]]');
  assert.equal(note.image, 'Adjuntos/una foto.jpg');
});
test('markup becomes readable preview text without losing link labels', () => {
  assert.equal(plainText('# **Una** [idea](https://example.org) y [[nota|otra cosa]]'), 'Una idea y otra cosa');
});
test('search is case- and accent-insensitive, and combines terms', () => {
  const note = parseNote('2026-12-01-00-00-00.md', '# Diseño cotidiano\nUna lámpara en el café. #ideas/luz');
  assert.ok(matchesNote(note, 'DISENO cafe', '')); assert.ok(matchesNote(note, '"lampara en el"', ''));
  assert.equal(matchesNote(note, 'diseño bosque', ''), false);
});
test('tag search matches an exact tag or its children, never an unrelated prefix', () => {
  const note = parseNote('2026-12-01-00-00-00.md', '# Idea\n#ideas/luz #diseño');
  assert.ok(matchesNote(note, '#ideas', '')); assert.ok(matchesNote(note, '#IDEAS/LUZ', ''));
  assert.equal(matchesNote(note, '#idea', ''), false); assert.equal(matchesNote(note, '#diseno #bosque', ''), false);
});
test('year, month and day filters use the filename date, regardless of filesystem dates', () => {
  const note = parseNote('2024-02-29-23-59-59.md', '# Un recuerdo');
  for (const filter of ['2024', '2024-02', '2024-02-29']) assert.ok(matchesNote(note, '', filter));
  for (const filter of ['2026', '2024-03', '2024-02-28']) assert.equal(matchesNote(note, '', filter), false);
});
test('calendar starts on Monday and includes leap days', () => {
  const february = calendarCells(2024, 1); assert.equal(february.filter(Boolean).length, 29); assert.equal(february[0], null); assert.equal(february[3], 1);
  const december = calendarCells(2026, 11); assert.equal(december[0], null); assert.equal(december[1], 1); assert.equal(december.at(-1), 31);
});
test('search tokens support multiword quoted phrases', () => {
  assert.equal(queryTokens('"una idea" #diseño luz').join('|'), 'una idea|#diseño|luz');
});

// Regression coverage for deferred Obsidian layouts and plugin reactivation.
const Mneme = context.module.exports;
const { MnemeArchive, MnemeBlank } = Mneme.__test;
const MockMarkdownView = context.require('obsidian').MarkdownView;
context.document = { body: { classList: { add() {} } }, querySelectorAll: () => [] };
function fakeWorkspace() {
  const leaves = [];
  const classes = { 'mneme-archive': MnemeArchive, 'mneme-blank': MnemeBlank };
  const makeView = (type, file) => {
    const view = classes[type] ? Object.create(classes[type].prototype) : type === 'markdown' ? Object.create(MockMarkdownView.prototype) : {};
    if (!classes[type]) view.getViewType = () => type;
    if (file) view.file = { path: file };
    return view;
  };
  const workspace = {
    created: 0, leaves, leftSplit: { expand() {} },
    // Obsidian stops traversal when a callback returns a truthy value.
    iterateAllLeaves: callback => { for (const leaf of [...leaves]) if (callback(leaf)) break; },
    // Deliberately miss deferred views, reproducing the real reload bug.
    getLeavesOfType: () => [],
    getActiveViewOfType(Type) { return this.activeLeaf?.view instanceof Type ? this.activeLeaf.view : null; },
    getMostRecentLeaf: () => leaves.find(leaf => leaf.side === 'main'),
    getLeaf: type => type === 'tab' ? workspace.make('empty') : workspace.getMostRecentLeaf() || workspace.make('empty'),
    getLeftLeaf: split => !split && leaves.find(leaf => leaf.side === 'left') || workspace.make('empty', 'left'),
    setActiveLeaf: leaf => { workspace.activeLeaf = leaf; },
    async revealLeaf(leaf) { if (leaf.deferred) { leaf.view = makeView(leaf.type, leaf.file); leaf.view.leaf = leaf; leaf.deferred = false; } workspace.activeLeaf = leaf; await Promise.resolve(); },
    make(type, side = 'main', deferred = false, file = '') {
      workspace.created++;
      const leaf = { type, side, deferred, file, changes: [], view: deferred ? { getViewType: () => 'deferred' } : makeView(type, file),
        getViewState() { return { type: this.type, state: this.file ? { file: this.file } : {} }; },
        async setViewState(state) { this.type = state.type; this.changes.push(state.type); this.view = makeView(state.type, this.file); this.view.leaf = this; this.deferred = false; },
        detach() { leaves.splice(leaves.indexOf(this), 1); }
      };
      leaf.view.leaf = leaf; leaves.push(leaf); return leaf;
    }
  };
  return workspace;
}
function fakePlugin(workspace) {
  const plugin = new Mneme(); plugin.app = { workspace }; plugin.notes = new Map(); plugin.stopped = false; plugin.decorateEditors = () => {};
  return plugin;
}
async function asyncTest(name, run) { await nodeTest(name, run); }
(async () => {
  await asyncTest('activation reuses deferred archive and blank views across repeated reloads', async () => {
    const workspace = fakeWorkspace(); const archive = workspace.make('mneme-archive', 'left', true); const blank = workspace.make('mneme-blank', 'main', true);
    const plugin = fakePlugin(workspace);
    await plugin.enableShell(); await plugin.enableShell(); await plugin.enableShell();
    assert.equal(workspace.created, 2); assert.equal(workspace.leaves.length, 2);
    assert.equal(workspace.activeLeaf, blank); assert.ok(archive.view instanceof MnemeArchive); assert.ok(blank.view instanceof MnemeBlank);
  });
  await asyncTest('simultaneous activation requests create one archive and one blank', async () => {
    const workspace = fakeWorkspace(); workspace.make('empty'); const plugin = fakePlugin(workspace);
    await Promise.all([plugin.enableShell(), plugin.enableShell(), plugin.enableShell()]);
    assert.equal(workspace.created, 2); assert.equal(workspace.leaves.filter(leaf => leaf.type === 'mneme-archive').length, 1); assert.equal(workspace.leaves.filter(leaf => leaf.type === 'mneme-blank').length, 1);
  });
  await asyncTest('activation preserves user documents in both main area and sidebar', async () => {
    const workspace = fakeWorkspace(); const canvas = workspace.make('canvas'); const sidebarDocument = workspace.make('markdown', 'left', false, 'README.md');
    await fakePlugin(workspace).enableShell();
    assert.ok(workspace.leaves.includes(canvas)); assert.equal(canvas.type, 'canvas');
    assert.ok(workspace.leaves.includes(sidebarDocument)); assert.equal(sidebarDocument.type, 'markdown');
    assert.equal(workspace.leaves.length, 4);
  });
  await asyncTest('deduplication removes only duplicate Mneme views and preserves markdown leaves', async () => {
    const workspace = fakeWorkspace(); const archive = workspace.make('mneme-archive', 'left'); workspace.make('mneme-archive', 'left', true); workspace.make('mneme-archive', 'left');
    const blank = workspace.make('mneme-blank'); workspace.make('mneme-blank', 'main', true);
    const thought = workspace.make('markdown', 'main', true, '2026-12-01-08-04-09.md'); const document = workspace.make('markdown', 'main', false, 'README.md');
    await fakePlugin(workspace).enableShell();
    assert.equal(workspace.leaves.length, 4); assert.ok(workspace.leaves.includes(archive)); assert.ok(workspace.leaves.includes(blank));
    assert.ok(workspace.leaves.includes(thought)); assert.ok(workspace.leaves.includes(document)); assert.equal(workspace.activeLeaf, thought);
  });
  await asyncTest('stale plugin view instances are replaced in the same leaf', async () => {
    const workspace = fakeWorkspace(); const archive = workspace.make('mneme-archive', 'left'); const blank = workspace.make('mneme-blank');
    archive.view = { getViewType: () => 'mneme-archive' }; blank.view = { getViewType: () => 'mneme-blank' };
    await fakePlugin(workspace).enableShell();
    assert.equal(workspace.created, 2); assert.equal(archive.changes.join(','), 'empty,mneme-archive'); assert.equal(blank.changes.join(','), 'empty,mneme-blank');
  });
  await asyncTest('an unloaded plugin stops activation before creating another main view', async () => {
    const workspace = fakeWorkspace(); workspace.make('mneme-archive', 'left'); const main = workspace.make('empty'); const plugin = fakePlugin(workspace);
    workspace.revealLeaf = async () => { plugin.stopped = true; };
    await plugin.enableShell(); assert.equal(main.type, 'empty'); assert.equal(workspace.created, 2);
  });

})().catch(error => { console.error(error); process.exitCode = 1; });
