const assert = require('node:assert/strict');
const test = require('node:test');
const loadPlugin = require('./load-plugin.cjs');

const FIRST = '2026-12-05-16-36-30.md';
const UNTITLED = '2026-12-04-10-00-00.md';
const OTHER = '2025-10-03-09-00-00.md';
const deferred = () => { let resolve; const promise = new Promise(done => { resolve = done; }); return { promise, resolve }; };
async function settle() { for (let index = 0; index < 12; index++) await Promise.resolve(); }

class Element {
  constructor(tag, ownerDocument) {
    this.tag = tag; this.tagName = tag.toUpperCase(); this.ownerDocument = ownerDocument;
    this.children = []; this.parentNode = null; this.attrs = {}; this.dataset = {}; this.listeners = {}; this.className = '';
    this.value = ''; this.scrollTop = 0; this.selectionStart = 0; this.selectionEnd = 0; this.selectionDirection = 'none'; this._text = '';
    this.classList = {
      add: (...names) => { this.className = [...new Set([...this.className.split(/\s+/).filter(Boolean), ...names])].join(' '); },
      remove: (...names) => { this.className = this.className.split(/\s+/).filter(name => !names.includes(name)).join(' '); },
      contains: name => this.className.split(/\s+/).includes(name),
      toggle: (name, active) => { if (active ?? !this.classList.contains(name)) this.classList.add(name); else this.classList.remove(name); }
    };
  }
  get textContent() { return this._text + this.children.map(child => child.textContent).join(''); }
  set textContent(value) { this._text = String(value); this.children.forEach(child => { child.parentNode = null; }); this.children = []; }
  append(...children) { for (const child of children) { child.remove(); child.parentNode = this; this.children.push(child); } }
  replaceChildren(...children) { this.children.forEach(child => { child.parentNode = null; }); this.children = []; this._text = ''; this.append(...children); }
  empty() { this.replaceChildren(); }
  remove() { if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(child => child !== this); this.parentNode = null; }
  setAttribute(name, value) {
    this.attrs[name] = String(value);
    if (name.startsWith('data-')) this.dataset[name.slice(5).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())] = String(value);
  }
  getAttribute(name) { return this.attrs[name] ?? null; }
  addEventListener(name, callback) { (this.listeners[name] ??= []).push(callback); }
  focus() { this.ownerDocument.activeElement = this; }
  setSelectionRange(start, end, direction = 'none') { this.selectionStart = start; this.selectionEnd = end; this.selectionDirection = direction; }
  contains(node) { return this === node || this.children.some(child => child.contains(node)); }
  matches(selector) {
    const attribute = selector.match(/\[([^=\]]+)(?:="([^"]*)")?\]/);
    const base = selector.replace(/\[[^\]]+\]/g, '');
    if (base.startsWith('.') && !this.classList.contains(base.slice(1))) return false;
    if (base && !base.startsWith('.') && base !== this.tag) return false;
    if (!attribute) return true;
    const name = attribute[1];
    const value = name.startsWith('data-') ? this.dataset[name.slice(5).replace(/-([a-z])/g, (_match, letter) => letter.toUpperCase())] : this.attrs[name];
    return attribute[2] === undefined ? value !== undefined : value === attribute[2];
  }
  querySelectorAll(selector) {
    const direct = selector.startsWith(':scope > '); if (direct) selector = selector.slice(9);
    const descendants = this.children.flatMap(child => [child, ...(direct ? [] : child.querySelectorAll('*'))]);
    if (selector === '*') return descendants;
    return descendants.filter(child => child.matches(selector));
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

function setup(primary = 'en-GB') {
  const doc = { activeElement: null, createElement: tag => new Element(tag, doc) };
  doc.body = new Element('body', doc);
  doc.querySelector = selector => doc.body.querySelector(selector);
  doc.querySelectorAll = selector => doc.body.querySelectorAll(selector);
  const system = { language: primary, languages: primary ? [primary] : [] };
  class Plugin {}
  class ItemView {
    constructor(leaf) { this.leaf = leaf; this.app = leaf.app; this.containerEl = doc.createElement('div'); this.contentEl = doc.createElement('div'); this.containerEl.append(this.contentEl); }
  }
  class MarkdownView extends ItemView {
    constructor(leaf, file) {
      super(leaf); this.file = file; this.mode = 'source';
      this.editor = { value: file.content, selection: { anchor: { line: 1, ch: 2 }, head: { line: 2, ch: 3 } }, getValue() { return this.value; }, focus() { throw new Error('Language switching must not focus the native editor'); } };
      this.editorNode = doc.createElement('div'); this.editorNode.className = 'cm-content'; this.contentEl.append(this.editorNode);
    }
    getMode() { return this.mode; }
    getViewType() { return 'markdown'; }
  }
  class Modal {
    constructor(app) { this.app = app; this.modalEl = doc.createElement('div'); this.contentEl = doc.createElement('div'); this.modalEl.append(this.contentEl); }
    setTitle(value) { this.title = value; }
    close() { this.onClose?.(); }
  }
  class TFile { constructor(path, content) { this.path = path; this.content = content; } }
  class Setting {
    constructor(container) { this.element = doc.createElement('div'); container.append(this.element); }
    setName(value) { this.name = doc.createElement('div'); this.name.textContent = value; this.element.append(this.name); return this; }
    setDesc(value) { this.description = doc.createElement('div'); this.description.textContent = value; this.element.append(this.description); return this; }
    addDropdown(build) {
      const select = doc.createElement('select'); this.element.append(select);
      const dropdown = {
        addOption(value, text) { const option = doc.createElement('option'); option.value = value; option.textContent = text; select.append(option); return this; },
        setValue(value) { select.value = value; return this; },
        onChange(callback) { select.onChange = callback; return this; }
      };
      build(dropdown); return this;
    }
  }
  class PluginSettingTab {
    constructor(app) { this.app = app; this.containerEl = doc.createElement('div'); this.settingItems = []; this.searchLabels = []; }
    getSettingDefinitions() { return []; }
    // Mirror the native 1.13+ cache: opening renders stored definitions, not a
    // new getSettingDefinitions() call or the imperative display() fallback.
    update() {
      this.settingItems = this.getSettingDefinitions();
      this.searchLabels = this.settingItems.map(item => item.name);
      if (this.app.setting?.activeTab === this) this.renderTab();
    }
    renderTab() {
      if (!this.settingItems.length) { this.display(); return; }
      this.containerEl.empty();
      for (const definition of this.settingItems) new Setting(this.containerEl)
        .setName(definition.name).setDesc(definition.desc)
        .addDropdown(dropdown => {
          for (const [value, text] of Object.entries(definition.control.options)) dropdown.addOption(value, text);
          dropdown.setValue(this.getControlValue(definition.control.key))
            .onChange(value => this.setControlValue(definition.control.key, value));
        });
    }
  }
  const errors = [], notices = [];
  const context = {
    document: doc, navigator: system, console: { ...console, error: (...args) => { errors.push(args); } },
    require(name) { assert.equal(name, 'obsidian'); return { Plugin, ItemView, MarkdownView, Modal, TFile, PluginSettingTab, Setting, setIcon: (node, icon) => { node.icon = icon; }, Notice: class { constructor(message) { notices.push(message); } } }; }
  };
  const Mneme = loadPlugin(context); const helpers = Mneme.__test;
  const files = new Map([
    [FIRST, new TFile(FIRST, '# An idea\n\nSome words #ideas')],
    [UNTITLED, new TFile(UNTITLED, '')],
    [OTHER, new TFile(OTHER, '# Another year\n\nA memory.')]
  ]);
  const leaves = []; let stateCalls = 0, editorDecorations = 0;
  const workspace = {
    containerEl: doc.createElement('div'), activeLeaf: null,
    iterateAllLeaves(callback) { for (const leaf of [...leaves]) if (callback(leaf)) break; },
    getActiveViewOfType(Type) { return this.activeLeaf?.view instanceof Type ? this.activeLeaf.view : null; }
  };
  const app = {
    workspace,
    vault: { getAbstractFileByPath: path => files.get(path) || null, getResourcePath: file => `app://vault/${file.path}` },
    metadataCache: { getFirstLinkpathDest: target => files.get(target) || null }
  };
  const leaf = { app, async setViewState() { stateCalls++; throw new Error('Language switching must not navigate or change mode'); }, getViewState() { return { type: 'markdown', state: { file: FIRST, mode: this.view.mode } }; } };
  const nativeView = new MarkdownView(leaf, files.get(FIRST)); leaf.view = nativeView; leaves.push(leaf); workspace.activeLeaf = leaf;
  const plugin = new Mneme(); plugin.app = app; plugin.manifest = { id: 'mneme', name: 'Mneme' };
  plugin.notes = new Map([...files].map(([path, file]) => [path, helpers.parseNote(path, file.content)]));
  plugin.activePath = FIRST; plugin.lastPath = FIRST;
  plugin.decorateEditors = () => { editorDecorations++; };
  const writes = [], registered = [];
  plugin.saveData = async data => { writes.push(JSON.parse(JSON.stringify(data))); };
  plugin.addCommand = command => { const registeredCommand = { ...command, name: `Mneme: ${command.name}` }; registered.push(registeredCommand); return registeredCommand; };
  plugin.syncPlugin = () => undefined;
  function archive() {
    const archiveLeaf = { app, view: null, updateHeader() {} };
    const view = new helpers.MnemeArchive(archiveLeaf, plugin); archiveLeaf.view = view; leaves.push(archiveLeaf); doc.body.append(view.containerEl);
    view.build(); view.refresh(); return view;
  }
  function blank() {
    const blankLeaf = { app, view: null, updateHeader() {} };
    const view = new helpers.MnemeBlank(blankLeaf, plugin); blankLeaf.view = view; leaves.push(blankLeaf); doc.body.append(view.containerEl);
    void view.onOpen(); return view;
  }
  return { Mneme, helpers, plugin, doc, system, files, nativeView, leaf, writes, registered, archive, blank, errors, notices, stateCalls: () => stateCalls, editorDecorations: () => editorDecorations };
}

test('automatic language follows the primary system language and defaults to English', () => {
  const { detectSystemLanguage } = setup().helpers;
  for (const [system, expected] of [
    [{ language: 'es-AR' }, 'es'], [{ language: 'en-GB' }, 'en'], [{ language: 'fr-FR' }, 'en'], [{}, 'en'],
    [{ languages: ['es-ES', 'en-US'] }, 'es'], [{ language: 'fr-FR', languages: ['es-AR', 'en-GB'] }, 'en']
  ]) assert.equal(detectSystemLanguage(system), expected);
});

test('manual preferences override system language and reset to Automatic resolves it again', () => {
  const { I18n, resolveLanguage } = setup().helpers;
  const system = { language: 'es-AR' }; const i18n = new I18n('auto', () => system);
  assert.equal(i18n.language, 'es'); i18n.setPreference('en'); assert.equal(i18n.language, 'en');
  system.language = 'en-GB'; i18n.setPreference('es'); assert.equal(i18n.language, 'es');
  i18n.setPreference('auto'); assert.equal(i18n.language, 'en'); assert.equal(resolveLanguage('es', { language: 'fr-FR' }), 'es');
});

test('old lastPath-only data and invalid preferences retain a safe Automatic default', () => {
  const { readStoredState } = setup().helpers;
  for (const data of [undefined, null, 'invalid', { lastPath: FIRST }, { lastPath: FIRST, languagePreference: 'fr' }]) {
    const state = readStoredState(data); assert.equal(state.languagePreference, 'auto');
    assert.equal(state.lastPath, data?.lastPath || '');
  }
});

test('a manual choice survives restart and resetting Automatic persists both preference and lastPath', async () => {
  const s = setup('en-GB'); s.plugin.localization.initialize({ lastPath: FIRST });
  await s.plugin.setLanguagePreference('es'); assert.equal(s.plugin.i18n.language, 'es');
  const restarted = setup('en-GB'); restarted.plugin.localization.initialize(s.writes.at(-1));
  assert.equal(restarted.plugin.i18n.language, 'es'); assert.equal(restarted.plugin.lastPath, FIRST);
  restarted.system.language = 'es-AR'; await restarted.plugin.setLanguagePreference('en'); assert.equal(restarted.plugin.i18n.language, 'en');
  await restarted.plugin.setLanguagePreference('auto'); assert.equal(restarted.plugin.i18n.language, 'es');
  assert.equal(restarted.writes.at(-1).languagePreference, 'auto'); assert.equal(restarted.writes.at(-1).lastPath, FIRST);
});

test('serialized writes cannot let a delayed lastPath save erase a newer language preference', async () => {
  const s = setup(); const gate = deferred(), writes = []; let attempts = 0;
  s.plugin.saveData = async data => { attempts++; if (attempts === 1) await gate.promise; writes.push({ ...data }); };
  s.plugin.lastPath = FIRST; const initial = s.plugin.persistState(); await settle();
  s.plugin.lastPath = OTHER; const delayedPath = s.plugin.persistState(); const language = s.plugin.setLanguagePreference('es');
  assert.equal(s.plugin.i18n.language, 'es'); await settle(); assert.equal(attempts, 1);
  gate.resolve(); await Promise.all([initial, delayedPath, language]);
  assert.equal(writes.length, 3); assert.equal(writes[1].languagePreference, 'es'); assert.equal(writes[1].lastPath, OTHER);
  assert.equal(writes.at(-1).languagePreference, 'es'); assert.equal(writes.at(-1).lastPath, OTHER);
});

test('registered commands change labels immediately without registering duplicates', async () => {
  const s = setup('en-GB');
  s.plugin.localization.registerCommand({ id: 'new-thought', callback() {} }, 'commandNewThought');
  s.plugin.localization.registerCommand({ id: 'search-thoughts', callback() {} }, 'commandSearchThoughts');
  const first = s.registered[0]; assert.equal(first.name, 'Mneme: New thought');
  await s.plugin.setLanguagePreference('es'); assert.equal(first.name, 'Mneme: Nuevo pensamiento');
  await s.plugin.setLanguagePreference('en'); assert.equal(first.name, 'Mneme: New thought');
  assert.equal(s.registered.length, 2); assert.equal(s.registered[0], first);
});

test('localized date and plural formatting use English or Spanish civil dates', () => {
  const { I18n, parseFilename } = setup().helpers; const i18n = new I18n('en', () => ({})); const date = parseFilename(FIRST);
  assert.match(i18n.longDate(date), /December/); assert.match(i18n.dateLabel('2026-12'), /December/); assert.equal(i18n.countLabel(1, false), '1 thought');
  assert.match(i18n.countLabel(2, true), /^2 thoughts/); assert.equal(i18n.weekdayLetters()[0], 'M');
  i18n.setPreference('es'); assert.match(i18n.longDate(date), /diciembre/); assert.match(i18n.dateLabel('2026-12-05'), /diciembre/);
  assert.equal(i18n.countLabel(1, false), '1 pensamiento'); assert.equal(i18n.countLabel(2, false), '2 pensamientos'); assert.equal(i18n.weekdayLetters()[0], 'L');
});

test('real archive rerender translates labels, dates, aria text and untitled cards', async () => {
  const s = setup('en-GB'); const archive = s.archive(); archive.year = 2026; archive.month = 11; archive.refresh();
  assert.equal(archive.getDisplayText(), 'Mneme · thoughts'); assert.equal(archive.searchInput.placeholder, 'Search words or #tags');
  assert.match(archive.calendarEl.querySelector('.mneme-period').textContent, /December/); assert.match(archive.listEl.textContent, /Untitled/);
  await s.plugin.setLanguagePreference('es');
  assert.equal(archive.getDisplayText(), 'Mneme · pensamientos'); assert.equal(archive.searchInput.placeholder, 'Buscar palabras o #tags');
  assert.equal(archive.searchInput.attrs['aria-label'], 'Buscar en pensamientos por texto o etiquetas'); assert.match(archive.listEl.textContent, /Sin título/);
  assert.match(archive.calendarEl.querySelector('.mneme-period').textContent, /diciembre/); assert.equal(s.plugin.notes.get(UNTITLED).title, '');
  assert.equal(archive.contentEl.querySelector('.mneme-toolbar').attrs['aria-label'], 'Controles de pensamientos');
  assert.equal(archive.contentEl.querySelector('[data-action="new"]').attrs['aria-label'], 'Nuevo pensamiento · Ctrl + N');
});

test('changing language preserves archive state, search selection and native editor contents in normal mode', async () => {
  const s = setup('en-GB'); const archive = s.archive();
  archive.focusSearch();
  archive.query = 'ideas'; archive.filter = '2026-12'; archive.year = 2026; archive.month = 11; archive.mode = 'month'; archive.refresh();
  archive.searchInput.value = 'ideas'; archive.searchInput.focus(); archive.searchInput.setSelectionRange(1, 4, 'forward'); archive.listEl.scrollTop = 47;
  s.plugin.shellEnabled = false;
  const native = s.nativeView, editor = native.editor, selection = editor.selection, editorNode = native.editorNode;
  const bytes = [...s.files].map(([path, file]) => [path, file.content]);
  await s.plugin.setLanguagePreference('es');
  assert.equal(archive.query, 'ideas'); assert.equal(archive.filter, '2026-12'); assert.equal(archive.year, 2026); assert.equal(archive.month, 11); assert.equal(archive.mode, 'month');
  assert.equal(archive.searchInput.value, 'ideas'); assert.equal(archive.listEl.scrollTop, 47); assert.equal(s.doc.activeElement, archive.searchInput);
  assert.equal(archive.searchInput.selectionStart, 1); assert.equal(archive.searchInput.selectionEnd, 4); assert.equal(archive.searchInput.selectionDirection, 'forward');
  assert.equal(archive.activePanel, 'search'); assert.equal(archive.contentEl.querySelector('.mneme-search-panel').hidden, false); assert.equal(archive.calendarEl.hidden, true);
  assert.equal(s.leaf.view, native); assert.equal(native.editor, editor); assert.equal(editor.selection, selection); assert.ok(native.contentEl.contains(editorNode));
  assert.deepEqual([...s.files].map(([path, file]) => [path, file.content]), bytes); assert.equal(native.mode, 'source'); assert.equal(s.stateCalls(), 0); assert.equal(s.plugin.shellEnabled, false);
});

test('calendar markers remain binary and focus survives a language refresh', async () => {
  const s = setup(); const archive = s.archive(); archive.year = 2026; archive.month = 11; archive.mode = 'month'; archive.refresh();
  for (const click of archive.contentEl.querySelector('[data-action="calendar"]').listeners.click) click({});
  const december = archive.calendarEl.querySelector('[data-calendar-key="2026-12"]'); december.focus();
  assert.ok(december.classList.contains('has-notes')); assert.equal(/\d/.test(december.textContent), false);
  await s.plugin.setLanguagePreference('es');
  const translated = archive.calendarEl.querySelector('[data-calendar-key="2026-12"]');
  assert.ok(translated.classList.contains('has-notes')); assert.equal(s.doc.activeElement, translated); assert.match(translated.attrs['aria-label'], /diciembre/); assert.equal(/\d/.test(translated.textContent), false);
  assert.equal(archive.activePanel, 'calendar'); assert.equal(archive.calendarEl.hidden, false);
});

test('the empty view and nondecorative logo update in place', async () => {
  const s = setup(); const blank = s.blank(); const originalLeaf = blank.leaf;
  assert.match(blank.contentEl.textContent, /What's on/); assert.match(blank.contentEl.querySelector('img').alt, /brain/);
  await s.plugin.setLanguagePreference('es');
  assert.equal(blank.leaf, originalLeaf); assert.match(blank.contentEl.textContent, /Lo que pasa/); assert.match(blank.contentEl.querySelector('img').alt, /cerebro/); assert.equal(s.stateCalls(), 0);
});

test('an open confirmation keeps the same file, step and pending promise while labels change', async () => {
  const s = setup(); const note = { path: UNTITLED, title: '' };
  const modal = new s.helpers.MnemeDeleteModal(s.plugin.app, note, 2, s.plugin.i18n); modal.onOpen();
  const promise = modal.result; s.plugin.deletionFlow = { modal };
  assert.equal(modal.title, 'Confirm deletion'); assert.match(modal.contentEl.textContent, /Untitled/);
  await s.plugin.setLanguagePreference('es');
  assert.equal(modal.title, 'Confirmar eliminación'); assert.equal(modal.note, note); assert.equal(modal.note.path, UNTITLED); assert.equal(modal.step, 2); assert.equal(modal.result, promise);
  assert.match(modal.contentEl.textContent, /Sin título/); assert.equal(modal.settled, false); modal.cancel(); assert.equal(await promise, false);
});

function activate(element, event = {}) { for (const listener of element.listeners.click || []) listener(event); }

test('archive offers four accessible icon controls in the footer without duplicate controls or native titles', () => {
  const s = setup(); const archive = s.archive(); let created = 0;
  s.plugin.newNote = async () => { created++; };
  const toolbar = archive.contentEl.querySelector('.mneme-toolbar');
  assert.equal(toolbar.parentNode, archive.contentEl.querySelector('.mneme-footer'));
  assert.deepEqual(toolbar.children.map(button => button.dataset.action), ['search', 'calendar', 'settings', 'new']);
  assert.deepEqual(toolbar.children.map(button => button.icon), ['search', 'calendar-days', 'settings-2', 'plus']);
  for (const button of toolbar.children) {
    assert.ok(button.attrs['aria-label']); assert.equal(button.attrs.title, undefined); assert.equal(button.attrs['data-tooltip-position'], 'top'); assert.equal(button.textContent, '');
  }
  assert.equal(archive.contentEl.querySelector('.mneme-new'), null); assert.equal(archive.contentEl.querySelector('.mneme-sync'), null);
  assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').hidden, true); assert.equal(archive.calendarEl.hidden, true);
  assert.equal(archive.listHeading.hidden, true); assert.equal(archive.listHeading.textContent, '');
  activate(toolbar.children[3]); assert.equal(created, 1);
});

test('search and calendar toggle exclusively and closing search removes its hidden text filter', () => {
  const s = setup(); const archive = s.archive();
  const search = archive.contentEl.querySelector('[data-action="search"]'), calendar = archive.contentEl.querySelector('[data-action="calendar"]');
  activate(search); assert.equal(archive.activePanel, 'search'); assert.equal(s.doc.activeElement, archive.searchInput);
  assert.equal(search.attrs['aria-expanded'], 'true'); assert.equal(search.classList.contains('is-active'), true); assert.equal(archive.calendarEl.hidden, true);
  archive.setFilter('2026-12'); archive.searchInput.value = '#ideas';
  for (const listener of archive.searchInput.listeners.input) listener({});
  assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 1);
  activate(calendar);
  assert.equal(archive.activePanel, 'calendar'); assert.equal(archive.query, ''); assert.equal(archive.searchInput.value, ''); assert.equal(archive.filter, '2026-12');
  assert.equal(archive.contentEl.querySelector('.mneme-search-panel').hidden, true); assert.equal(archive.calendarEl.hidden, false);
  assert.equal(search.attrs['aria-pressed'], 'false'); assert.equal(calendar.attrs['aria-pressed'], 'true'); assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 2);
  activate(calendar); assert.equal(archive.activePanel, null); assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').hidden, true);
  assert.equal(archive.listHeading.hidden, false); assert.match(archive.listHeading.textContent, /December/); activate(archive.listHeading.querySelector('button')); assert.equal(archive.filter, ''); assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 3); assert.equal(archive.listHeading.hidden, true);
});

test('search command reveals the panel idempotently, selects the query and Escape clears then closes it', () => {
  const s = setup(); const archive = s.archive(); const search = archive.contentEl.querySelector('[data-action="search"]');
  archive.focusSearch(); archive.searchInput.value = 'ideas';
  for (const listener of archive.searchInput.listeners.input) listener({});
  archive.focusSearch(); assert.equal(archive.query, 'ideas'); assert.equal(archive.activePanel, 'search');
  assert.equal(archive.searchInput.selectionStart, 0); assert.equal(archive.searchInput.selectionEnd, 5);
  const event = { key: 'Escape', preventDefault() {}, stopPropagation() {} };
  for (const listener of archive.searchInput.listeners.keydown) listener(event);
  assert.equal(archive.query, ''); assert.equal(archive.activePanel, 'search'); assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 3);
  for (const listener of archive.searchInput.listeners.keydown) listener(event);
  assert.equal(archive.activePanel, null); assert.equal(s.doc.activeElement, search); assert.equal(search.attrs['aria-expanded'], 'false');
});

test('settings open inline with ordered groups and remain exclusive with search and calendar', () => {
  const s = setup(); const archive = s.archive(); const settings = archive.contentEl.querySelector('[data-action="settings"]');
  const panel = archive.contentEl.querySelector('.mneme-settings-panel'), search = archive.contentEl.querySelector('[data-action="search"]'), calendar = archive.contentEl.querySelector('[data-action="calendar"]');
  assert.equal(panel.hidden, true); assert.equal(settings.attrs['aria-haspopup'], undefined); assert.equal(settings.attrs['aria-controls'], panel.id);
  activate(settings); assert.equal(archive.activePanel, 'settings'); assert.equal(settings.attrs['aria-expanded'], 'true'); assert.equal(settings.attrs['aria-pressed'], 'true');
  assert.equal(panel.hidden, false); assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').hidden, false); assert.equal(archive.calendarEl.hidden, true);
  assert.deepEqual(panel.children.map(row => row.dataset.settingAction || row.attrs.role), ['sync', 'language', 'separator', 'vault', 'obsidian']);
  assert.deepEqual(panel.querySelectorAll('.mneme-settings-label').map(label => label.textContent), ['GitHub synchronization', 'Language', 'Switch vault', 'Obsidian settings']);
  assert.deepEqual(panel.querySelectorAll('.mneme-settings-icon').map(icon => icon.icon), ['refresh-cw', 'languages', 'vault', 'settings']);
  for (const icon of panel.querySelectorAll('.mneme-settings-icon')) assert.equal(icon.attrs['aria-hidden'], 'true');
  assert.equal(panel.textContent.includes('standard Obsidian interface'), false);
  activate(calendar); assert.equal(panel.hidden, true); assert.equal(archive.calendarEl.hidden, false); assert.equal(settings.attrs['aria-expanded'], 'false');
  activate(search); archive.searchInput.value = '#ideas'; for (const listener of archive.searchInput.listeners.input) listener({});
  assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 1);
  activate(settings); assert.equal(archive.query, ''); assert.equal(archive.listEl.querySelectorAll('.mneme-card').length, 3); assert.equal(archive.contentEl.querySelector('.mneme-search-panel').hidden, true);
  activate(settings); assert.equal(archive.activePanel, null); assert.equal(panel.hidden, true); assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').hidden, true);
});

test('each settings action closes the panel and restores toolbar focus before opening its native destination', () => {
  const s = setup(); const archive = s.archive(); const settings = archive.contentEl.querySelector('[data-action="settings"]'); const calls = [];
  for (const [action, method] of [['sync', 'openSync'], ['language', 'openLanguageSettings'], ['vault', 'openVaultSwitcher'], ['obsidian', 'openObsidianSettings']]) {
    s.plugin[method] = () => { assert.equal(archive.activePanel, null); assert.equal(s.doc.activeElement, settings); calls.push(action); };
    activate(settings); const row = archive.contentEl.querySelector(`[data-setting-action="${action}"]`); row.focus(); activate(row);
    assert.equal(settings.attrs['aria-expanded'], 'false'); assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').hidden, true);
  }
  assert.deepEqual(calls, ['sync', 'language', 'vault', 'obsidian']); assert.equal(s.stateCalls(), 0);
});

test('language refresh preserves the inline settings panel and focused action, and Escape closes it', async () => {
  const s = setup(); const archive = s.archive(); let settings = archive.contentEl.querySelector('[data-action="settings"]');
  activate(settings); archive.contentEl.querySelector('[data-setting-action="vault"]').focus(); archive.contentEl.querySelector('.mneme-archive-panels').scrollTop = 17;
  await s.plugin.setLanguagePreference('es'); settings = archive.contentEl.querySelector('[data-action="settings"]');
  const panel = archive.contentEl.querySelector('.mneme-settings-panel');
  assert.equal(archive.activePanel, 'settings'); assert.equal(panel.hidden, false); assert.equal(settings.attrs['aria-expanded'], 'true');
  assert.deepEqual(panel.querySelectorAll('.mneme-settings-label').map(label => label.textContent), ['Sincronización con GitHub', 'Idioma', 'Cambiar de vault', 'Ajustes de Obsidian']);
  assert.equal(s.doc.activeElement, panel.querySelector('[data-setting-action="vault"]')); assert.equal(archive.contentEl.querySelector('.mneme-archive-panels').scrollTop, 17);
  let prevented = 0, stopped = 0;
  for (const listener of panel.listeners.keydown) listener({ key: 'Escape', preventDefault() { prevented++; }, stopPropagation() { stopped++; } });
  assert.equal(archive.activePanel, null); assert.equal(s.doc.activeElement, settings); assert.equal(panel.hidden, true); assert.equal(settings.attrs['aria-expanded'], 'false'); assert.equal(prevented, 1); assert.equal(stopped, 1);
});

test('settings refresh the native cached definitions before reopening and while visible', async () => {
  const s = setup('es-419');
  const tab = new s.helpers.LanguageSettingsTab(s.plugin.app, s.plugin);
  s.plugin.languageSettingsTab = tab;
  // Native registration stores the original language even when settings are closed.
  tab.update(); assert.equal(tab.settingItems[0].name, 'Idioma');
  await s.plugin.setLanguagePreference('en');
  assert.equal(tab.settingItems[0].name, 'Language');
  assert.equal(tab.searchLabels[0], 'Language');
  tab.renderTab();
  assert.match(tab.containerEl.textContent, /^LanguageChoose the interface language/);
  assert.match(tab.containerEl.textContent, /Automatic \(system\)/);
  assert.equal(tab.containerEl.querySelector('select').value, 'en');
  assert.equal(tab.containerEl.textContent.includes('Automático'), false);

  s.plugin.app.setting = { activeTab: tab };
  await tab.containerEl.querySelector('select').onChange('es');
  assert.match(tab.containerEl.textContent, /^IdiomaElegí el idioma/);
  assert.equal(tab.searchLabels[0], 'Idioma');
  await tab.containerEl.querySelector('select').onChange('en');
  assert.match(tab.containerEl.textContent, /^LanguageChoose the interface language/);
  assert.equal(tab.containerEl.querySelector('select').value, 'en');
  assert.equal(s.nativeView.mode, 'source'); assert.equal(s.stateCalls(), 0);
  assert.deepEqual(s.writes.at(-1), { lastPath: FIRST, languagePreference: 'en' });
});

test('a failed language save refreshes native settings and permits a later successful choice', async () => {
  const s = setup('es-AR');
  const tab = new s.helpers.LanguageSettingsTab(s.plugin.app, s.plugin);
  s.plugin.languageSettingsTab = tab;
  s.plugin.app.setting = { activeTab: tab };
  tab.update(); assert.match(tab.containerEl.textContent, /^Idioma/);
  const save = s.plugin.saveData, failure = new Error('Storage is unavailable');
  s.plugin.saveData = async () => { throw failure; };
  await tab.containerEl.querySelector('select').onChange('en');
  assert.match(tab.containerEl.textContent, /^LanguageChoose the interface language/);
  assert.equal(tab.searchLabels[0], 'Language');
  assert.equal(tab.containerEl.querySelector('select').value, 'en');
  assert.equal(s.errors.at(-1)[1], failure);
  assert.deepEqual(s.notices, [s.plugin.i18n.strings.settingsLanguageSaveError]);
  assert.equal(s.nativeView.mode, 'source'); assert.equal(s.stateCalls(), 0);
  s.plugin.saveData = save;
  await tab.containerEl.querySelector('select').onChange('auto');
  assert.match(tab.containerEl.textContent, /^Idioma/);
  assert.equal(tab.searchLabels[0], 'Idioma');
  assert.equal(tab.containerEl.querySelector('select').value, 'auto');
  assert.deepEqual(s.writes.at(-1), { lastPath: FIRST, languagePreference: 'auto' });
});

test('both typed message catalogs contain the same nonempty messages and interpolation tokens', () => {
  const { messages } = setup().helpers;
  assert.deepEqual(Object.keys(messages.en).sort(), Object.keys(messages.es).sort());
  for (const key of Object.keys(messages.en)) {
    assert.equal(typeof messages.en[key], 'string', key); assert.ok(messages.en[key].length, key); assert.ok(messages.es[key].length, key);
    assert.deepEqual(messages.en[key].match(/\{\w+\}/g) || [], messages.es[key].match(/\{\w+\}/g) || [], key);
  }
});
