const test = require('node:test');
const assert = require('node:assert/strict');
const loadPlugin = require('./load-plugin.cjs');

const OLD = 'Pensamientos/2026/11/2026-11-01-18-10-00.md';
const LATEST = 'Pensamientos/2026/12/2026-12-08-09-15-30.md';

function setup(mobile = false) {
  class TFile { constructor(path) { this.path = path; } }
  class MarkdownView {
    constructor(file, leaf, mode) { this.file = file; this.leaf = leaf; this.mode = mode; this.containerEl = { ownerDocument: document }; }
    getMode() { return this.mode; }
    getViewType() { return 'markdown'; }
  }
  const classes = new Set(), notices = [];
  const document = { querySelectorAll: () => [], body: { classList: { add: c => classes.add(c), remove: c => classes.delete(c) } } };
  const Mneme = loadPlugin({ document, console,
    window: { innerWidth: mobile ? 390 : 1200, setTimeout: () => 0, clearTimeout() {}, setInterval: () => 0 },
    require: () => ({ Plugin: class {}, ItemView: class {}, Modal: class {}, MarkdownView, TFile,
      Notice: class { constructor(message) { notices.push(message); } }, Platform: { isMobile: mobile, isMobileApp: mobile, isMacOS: false, isIosApp: false } })
  });
  const { MnemeArchive, MnemeBlank, parseNote } = Mneme.__test;
  const leaves = [], files = new Map(), calls = { expanded: 0, collapsed: 0, opens: [], reveals: [], loads: [], created: 0 };
  const mainRoot = {}, leftRoot = {}, popoutRoot = {};
  const makeView = leaf => {
    if (leaf.deferred) return { getViewType: () => 'deferred', containerEl: { ownerDocument: document } };
    if (leaf.type === 'markdown') return new MarkdownView(files.get(leaf.path), leaf, leaf.mode);
    const proto = leaf.type === 'mneme-archive' ? MnemeArchive.prototype : leaf.type === 'mneme-blank' ? MnemeBlank.prototype : {};
    return Object.assign(Object.create(proto), { getViewType: () => leaf.type, containerEl: { ownerDocument: document } });
  };
  const workspace = {
    rootSplit: mainRoot, containerEl: { ownerDocument: document }, activeLeaf: null, recentLeaf: null,
    leftSplit: { collapsed: false, expand() { this.collapsed = false; calls.expanded++; }, collapse() { this.collapsed = true; calls.collapsed++; } },
    iterateAllLeaves(callback) { for (const leaf of [...leaves]) callback(leaf); },
    getLeavesOfType: type => leaves.filter(leaf => leaf.type === type && !leaf.deferred),
    getActiveViewOfType(Type) { return this.activeLeaf?.view instanceof Type ? this.activeLeaf.view : null; },
    getMostRecentLeaf(root) { return this.recentLeaf && (!root || this.recentLeaf.getRoot() === root) ? this.recentLeaf : leaves.find(leaf => leaf.side === 'main') || null; },
    getLeftLeaf(split) { return (!split && leaves.find(leaf => leaf.side === 'left')) || make('empty', { side: 'left' }); },
    getLeaf(type) { return type === 'tab' ? make('empty') : this.getMostRecentLeaf(mainRoot) || make('empty'); },
    setActiveLeaf(leaf) { this.activeLeaf = leaf; if (leaf.side === 'main') this.recentLeaf = leaf; },
    async revealLeaf(leaf) { calls.reveals.push(leaf); await leaf.loadIfDeferred(); this.setActiveLeaf(leaf); },
  };
  function make(type, { side = 'main', path = '', mode = 'source', deferred = false } = {}) {
    calls.created++;
    const leaf = { type, side, path, mode, deferred,
      getRoot: () => side === 'main' ? mainRoot : side === 'left' ? leftRoot : popoutRoot,
      getViewState() { return { type: this.type, state: this.path ? { file: this.path, mode: this.mode } : {} }; },
      async loadIfDeferred() { calls.loads.push(this); if (this.deferred) { this.deferred = false; this.view = makeView(this); } },
      async setViewState(state) { this.type = state.type; this.path = state.state?.file || this.path; this.mode = state.state?.mode || this.mode; this.deferred = false; this.view = makeView(this); },
      async openFile(file, options) { calls.opens.push({ path: file.path, mode: options.state.mode, leaf: this }); this.type = 'markdown'; this.path = file.path; this.mode = options.state.mode; this.deferred = false; this.view = makeView(this); },
      detach() { leaves.splice(leaves.indexOf(this), 1); }
    };
    leaf.view = makeView(leaf); leaves.push(leaf); return leaf;
  }
  const plugin = new Mneme();
  plugin.app = { workspace, vault: { getAbstractFileByPath: path => files.get(path) || null } };
  plugin.decorateEditors = () => {};
  const note = (path, text = '# Thought') => { const file = new TFile(path); files.set(path, file); plugin.notes.set(path, parseNote(path, text)); return file; };
  return { plugin, workspace, leaves, files, calls, notices, make, note };
}

for (const mobile of [false, true]) {
  test(`startup opens the filename-newest thought in reading mode on ${mobile ? 'Android' : 'desktop'}`, async () => {
    const s = setup(mobile); s.note(OLD); s.note(LATEST);
    const old = s.make('markdown', { path: OLD, deferred: true });
    const archive = s.make('mneme-archive', { side: 'left', deferred: true });
    s.workspace.recentLeaf = old; s.plugin.lastPath = OLD;
    await s.plugin.enableShell({ startup: true });
    assert.equal(s.workspace.activeLeaf.path, LATEST); assert.equal(s.workspace.activeLeaf.view.getMode(), 'preview');
    assert.equal(s.plugin.activePath, LATEST); assert.equal(s.plugin.lastPath, LATEST);
    assert.equal(s.calls.opens.length, 1); assert.equal(s.calls.opens[0].mode, 'preview');
    assert.equal(s.leaves.length, 2); assert.ok(s.leaves.includes(archive));
    assert.equal(s.calls.reveals.includes(archive), false, 'loading a sidebar must not reveal its mobile drawer');
    assert.equal(s.workspace.leftSplit.collapsed, mobile); assert.equal(s.calls.expanded, mobile ? 0 : 1);
    assert.equal(s.notices.length, 0);
  });
}

test('startup ignores a newer folder name, stale lastPath and filesystem-independent ordering', async () => {
  const s = setup();
  const misplaced = 'Pensamientos/2000/01/2027-01-01-00-00-00.md';
  s.note(misplaced); s.note(LATEST); s.note(OLD); s.plugin.lastPath = 'missing.md'; s.make('empty');
  await s.plugin.enableShell({ startup: true });
  assert.equal(s.workspace.activeLeaf.path, misplaced); assert.equal(s.calls.opens[0].mode, 'preview');
});

test('a deferred newest main tab is reused while other restored thought tabs remain intact', async () => {
  const s = setup(); s.note(OLD); s.note(LATEST);
  const old = s.make('markdown', { path: OLD }); const latest = s.make('markdown', { path: LATEST, deferred: true });
  s.workspace.recentLeaf = old;
  await s.plugin.enableShell({ startup: true });
  assert.equal(s.workspace.activeLeaf, latest); assert.equal(latest.mode, 'preview'); assert.equal(old.path, OLD);
  assert.equal(s.leaves.filter(leaf => leaf.type === 'markdown').length, 2);
});

test('startup preserves unrelated documents and opens a main note rather than its sidebar or popout copy', async () => {
  const s = setup(true); s.note(LATEST);
  const document = s.make('canvas'); const sidebar = s.make('markdown', { side: 'left', path: LATEST }); const popout = s.make('markdown', { side: 'popout', path: LATEST });
  s.workspace.recentLeaf = document;
  await s.plugin.enableShell({ startup: true });
  assert.equal(document.type, 'canvas'); assert.equal(sidebar.path, LATEST); assert.equal(popout.path, LATEST);
  assert.equal(s.workspace.activeLeaf.side, 'main'); assert.equal(s.workspace.activeLeaf.path, LATEST);
  assert.notEqual(s.workspace.activeLeaf, sidebar); assert.notEqual(s.workspace.activeLeaf, popout);
  assert.equal(s.calls.opens.length, 1); assert.equal(s.workspace.leftSplit.collapsed, true);
});

test('an empty mobile vault keeps its archive accessible and does not create a thought', async () => {
  const s = setup(true); s.plugin.lastPath = LATEST; s.make('empty');
  await s.plugin.enableShell({ startup: true });
  assert.equal(s.workspace.activeLeaf.type, 'mneme-blank'); assert.equal(s.workspace.leftSplit.collapsed, false);
  assert.equal(s.calls.opens.length, 0); assert.equal(s.files.size, 0); assert.equal(s.plugin.notes.size, 0);
  assert.equal(s.leaves.filter(leaf => leaf.type === 'mneme-archive').length, 1);
});

test('returning to Mneme outside startup preserves the thought already open', async () => {
  const s = setup(); s.note(OLD); s.note(LATEST);
  const old = s.make('markdown', { path: OLD }); s.workspace.recentLeaf = old;
  await s.plugin.enableShell();
  assert.equal(s.workspace.activeLeaf, old); assert.equal(old.path, OLD); assert.equal(old.mode, 'preview'); assert.equal(s.calls.opens.length, 0);
});

test('startup is honored when a command requested activation in the same tick', async () => {
  const s = setup(true); s.note(OLD); s.note(LATEST);
  const old = s.make('markdown', { path: OLD }); s.workspace.recentLeaf = old;
  await Promise.all([s.plugin.enableShell(), s.plugin.enableShell({ startup: true })]);
  assert.equal(s.workspace.activeLeaf.path, LATEST); assert.equal(s.calls.opens.length, 1);
  assert.equal(s.leaves.filter(leaf => leaf.type === 'mneme-archive').length, 1); assert.equal(s.workspace.leftSplit.collapsed, true);
});

test('unloading during archive loading cancels the startup note activation', async () => {
  const s = setup(true); s.note(LATEST); const blank = s.make('empty'); const archive = s.make('mneme-archive', { side: 'left', deferred: true });
  archive.loadIfDeferred = async () => { s.plugin.stopped = true; };
  await s.plugin.enableShell({ startup: true });
  assert.equal(s.calls.opens.length, 0); assert.equal(blank.type, 'empty'); assert.equal(s.workspace.activeLeaf, null);
});

test('the search command waits for the archive search panel to open and focus', async () => {
  const s = setup(true); let release, complete = false;
  s.plugin.archiveViews.add({ focusSearch: () => new Promise(resolve => { release = resolve; }) });
  const search = s.plugin.focusSearch().then(() => { complete = true; });
  assert.equal(s.workspace.leftSplit.collapsed, false); assert.equal(complete, false);
  release(); await search; assert.equal(complete, true);
});

test('layout-ready waits for migration and indexing before requesting startup activation', async () => {
  const s = setup(); const order = []; let ready, finishMigration;
  s.plugin.loadData = async () => ({ lastPath: OLD });
  s.plugin.addSettingTab = () => {}; s.plugin.registerView = () => {}; s.plugin.addCommand = command => command;
  s.plugin.registerEvent = () => {}; s.plugin.registerInterval = () => {}; s.plugin.registerDomEvent = () => {};
  s.plugin.app.vault.on = () => ({}); s.plugin.app.metadataCache = { on: () => ({}) }; s.workspace.on = () => ({});
  s.workspace.onLayoutReady = callback => { ready = callback; };
  s.plugin.storage.migrateLegacy = async () => { order.push('migration'); await new Promise(resolve => { finishMigration = resolve; }); };
  s.plugin.indexAll = async () => { order.push('index'); };
  s.plugin.enableShell = async options => { assert.equal(options.startup, true); order.push('startup'); };
  await s.plugin.onload(); const activation = ready(); assert.deepEqual(order, ['migration']);
  finishMigration(); await activation; assert.deepEqual(order, ['migration', 'index', 'startup']);
});
