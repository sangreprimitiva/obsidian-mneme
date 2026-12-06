import { MarkdownView,Notice,Platform,TFile,type WorkspaceLeaf } from 'obsidian';
import { pad,parseFilename } from '../domain/notes';
import type { NoteMode,SaveOperation } from '../domain/types';
import { composingKey,nativeView } from '../runtime/obsidian-adapter';
import { refreshSidebarVisibility } from '../runtime/documents';
import { waitForLeafIdle } from '../runtime/transitions';
import { el,iconButton } from '../ui/dom';
import type { MnemeController } from './controller';

export class EditorController {
  constructor(readonly host: MnemeController) {}
  decorateEditors(): void {
    refreshSidebarVisibility(this.host.app.workspace, this.host.shellEnabled);
    const views = new Set<MarkdownView>();
    for (const leaf of this.host.app.workspace.getLeavesOfType('markdown')) {
      if (!(leaf.view instanceof MarkdownView)) continue;
      const view = leaf.view; const date = parseFilename(view.file?.path || '');
      let header = view.containerEl.querySelector<HTMLElement>(':scope > .mneme-note-header');
      if (!date || !view.file) { header?.remove(); view.containerEl.classList.remove('mneme-editor-leaf'); continue; }
      views.add(view);
      this.host.bindSaveShortcut(view);
      if (!this.host.modeObservers.has(view)) {
        const observer = new MutationObserver(() => {
          const currentHeader = view.containerEl.querySelector<HTMLElement>(':scope > .mneme-note-header');
          if (currentHeader) this.host.updateModeButton(view, currentHeader);
        });
        observer.observe(view.containerEl, { attributes: true, attributeFilter: ['data-mode'] });
        this.host.modeObservers.set(view, observer);
      }
      view.containerEl.classList.add('mneme-editor-leaf');
      if (header?.dataset.path === view.file.path) { this.host.updateModeButton(view, header); continue; }
      header?.remove(); header = el('header', 'mneme-note-header'); header.dataset.path = view.file.path;
      iconButton(header, 'panel-left', this.host.i18n.strings.sidebarToggle, () => this.host.toggleSidebar(), 'mneme-sidebar-toggle');
      const label = el('div', 'mneme-note-date', undefined, header); el('span', 'mneme-note-date-long', this.host.i18n.longDate(date), label); el('span', 'mneme-note-time', `${pad(date.hour)}:${pad(date.minute)}:${pad(date.second)}`, label);
      const tools = el('div', 'mneme-note-tools', undefined, header);
      const save = el('button', 'mneme-save-button', this.host.i18n.strings.save, tools); save.type = 'button';
      const mac = Platform.isMacOS || Platform.isIosApp;
      save.setAttribute('aria-label', `${this.host.i18n.strings.saveAndRead} · ${mac ? '⌘' : 'Ctrl'}+Enter`); save.setAttribute('aria-keyshortcuts', mac ? 'Meta+Enter' : 'Control+Enter');
      save.addEventListener('click', () => { void this.host.saveAndRead(leaf); });
      const modeSwitch = el('div', 'mneme-mode-switch', undefined, tools);
      modeSwitch.setAttribute('role', 'group'); modeSwitch.setAttribute('aria-label', this.host.i18n.strings.modeLabel);
      for (const [mode, icon, label] of [['preview', 'book-open', this.host.i18n.strings.readNote], ['source', 'pencil', this.host.i18n.strings.editNote]] as const) {
        const button = iconButton(modeSwitch, icon, label, () => this.host.setNoteMode(leaf, mode), 'mneme-mode-option'); button.dataset.mode = mode;
      }
      const notePath = view.file.path;
      iconButton(tools, 'ellipsis', this.host.i18n.strings.noteOptions, event => this.host.noteMenu(this.host.notes.get(notePath) || { path: notePath }, event));
      const content = view.containerEl.querySelector(':scope > .view-content'); view.containerEl.insertBefore(header, content || null);
      this.host.updateModeButton(view, header);
    }
    for (const [view, observer] of this.host.modeObservers) if (!views.has(view)) { observer.disconnect(); this.host.modeObservers.delete(view); }
    for (const [view, entry] of this.host.saveShortcutBindings || []) if (!views.has(view)) { entry.scope.unregister(entry.binding); this.host.saveShortcutBindings.delete(view); }
  }
  updateModeButton(view: MarkdownView, header: HTMLElement): void {
    const mode = view.getMode(); const saving = Boolean(this.host.saveOperations?.has(view)); header.dataset.mode = mode;
    for (const button of header.querySelectorAll<HTMLButtonElement>('.mneme-mode-switch button[data-mode]')) {
      const active = button.dataset.mode === mode;
      button.setAttribute('aria-pressed', String(active)); button.classList.toggle('is-active', active); button.disabled = saving;
    }
    const save = header.querySelector<HTMLButtonElement>('.mneme-save-button');
    if (save) { save.hidden = mode !== 'source'; save.disabled = saving; save.textContent = saving ? this.host.i18n.strings.saving : this.host.i18n.strings.save; save.setAttribute('aria-busy', String(saving)); }
  }
  refreshNoteControls(view: MarkdownView): void {
    const header = view.containerEl?.querySelector<HTMLElement>(':scope > .mneme-note-header'); if (header) this.host.updateModeButton(view, header);
  }
  async setNoteMode(leaf: WorkspaceLeaf, mode: NoteMode): Promise<boolean> {
    const view = leaf.view; if (!(view instanceof MarkdownView)) return false;
    const file = view.file;
    if (this.host.stopped || !(file instanceof TFile) || !parseFilename(file.path) || this.host.saveOperations.has(view)) return false;
    const path = file.path;
    const current = (): boolean => !this.host.stopped && leaf.view === view && view.file === file && file.path === path && this.host.app.vault.getAbstractFileByPath(path) === file;
    const pending = (): boolean => this.host.explicitOpenModes.has(leaf) || this.host.modeTransitions.has(leaf);
    if (mode === 'preview') {
      try {
        if (!await waitForLeafIdle(leaf, current, pending, 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
        if (view.getMode() === mode) { this.host.refreshNoteControls(view); return true; }
        return this.host.saveAndRead(leaf);
      } catch (error) { console.error('[Mneme]', error); if (current()) new Notice(this.host.i18n.strings.errorModeChange); return false; }
    }
    if (mode !== 'source') return false;
    const previous = this.host.modeTransitions.get(leaf);
    let previousDone = !previous;
    if (previous) void previous.then(() => { previousDone = true; }, () => { previousDone = true; });
    let release: () => void = () => {};
    const transition = new Promise<void>(resolve => { release = resolve; });
    this.host.modeTransitions.set(leaf, transition);
    try {
      if (!await waitForLeafIdle(leaf, current, () => !previousDone || this.host.explicitOpenModes.has(leaf), 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
      if (view.getMode() === mode) { this.host.refreshNoteControls(view); return true; }
      const state = leaf.getViewState(); await leaf.setViewState({ ...state, state: { ...state.state, mode: 'source' } });
      if (!await waitForLeafIdle(leaf, current, () => this.host.explicitOpenModes.has(leaf), 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
      if (view.getMode() !== 'source') throw new Error(this.host.i18n.strings.errorEditMode);
      this.host.refreshNoteControls(view); view.editor.focus(); return true;
    } catch (error) { console.error('[Mneme]', error); if (current()) new Notice(this.host.i18n.strings.errorModeChange); return false; }
    finally { if (this.host.modeTransitions.get(leaf) === transition) this.host.modeTransitions.delete(leaf); release(); }
  }
  saveOperationValid(operation: SaveOperation): boolean {
    const { leaf, view, file, path } = operation;
    return !this.host.stopped && !operation.cancelled && leaf.view === view && view.file === file && file.path === path &&
      this.host.app.vault.getAbstractFileByPath(path) === file && this.host.app.workspace.getActiveViewOfType(MarkdownView)?.leaf === leaf;
  }
  async saveAndRead(leaf: WorkspaceLeaf): Promise<boolean> {
    const view = leaf.view; if (!(view instanceof MarkdownView)) return false;
    const file = view.file;
    if (this.host.stopped || !(view instanceof MarkdownView) || !(file instanceof TFile) || !parseFilename(file.path) || view.getMode() !== 'source') return false;
    const operations = this.host.saveOperations || (this.host.saveOperations = new Map()); if (operations.has(view)) return false;
    const operation = { leaf, view, file, path: file.path, cancelled: false }; operations.set(view, operation); this.host.refreshNoteControls(view);
    const current = (): boolean => this.host.saveOperationValid(operation);
    const pending = (): boolean => this.host.modeTransitions.has(leaf) || this.host.explicitOpenModes.has(leaf);
    try {
      if (!await waitForLeafIdle(leaf, current, pending, 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
      if (!this.host.saveOperationValid(operation)) return false;
      // MarkdownView inherits TextFileView.save(unload). It awaits native writes;
      // requestSave is only a debounce wrapper and offers no flush in Obsidian 1.15.
      // Drain an existing write first, then recheck the document before invoking save.
      while (nativeView(view).savePromise) {
        const pending = nativeView(view).savePromise; await pending;
        if (!this.host.saveOperationValid(operation) || view.getMode() !== 'source') return false;
        if (nativeView(view).savePromise === pending) throw new Error(this.host.i18n.strings.errorPreviousSave);
      }
      if (!this.host.saveOperationValid(operation) || view.getMode() !== 'source') return false;
      if (typeof view.save !== 'function') throw new Error(this.host.i18n.strings.errorNativeSaveMissing);
      const before = typeof view.getViewData === 'function' ? view.getViewData() : view.editor.getValue();
      await view.save(false);
      if (!await waitForLeafIdle(leaf, current, pending, 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
      if (!this.host.saveOperationValid(operation) || view.getMode() !== 'source') return false;
      const after = typeof view.getViewData === 'function' ? view.getViewData() : view.editor.getValue();
      if (before !== after) { new Notice(this.host.i18n.strings.errorNewChanges); return false; }
      const state = leaf.getViewState(); await leaf.setViewState({ ...state, state: { ...state.state, mode: 'preview' } });
      if (!await waitForLeafIdle(leaf, current, pending, 5000, this.host.i18n.strings.errorTransitionTimeout)) return false;
      if (!this.host.saveOperationValid(operation)) return false;
      if (view.getMode() !== 'preview') throw new Error(this.host.i18n.strings.errorReadingMode);
      this.host.refreshNoteControls(view); return true;
    } catch (error) {
      console.error('[Mneme]', this.host.i18n.strings.errorSaveFailed, error);
      if (this.host.saveOperationValid(operation)) {
        if (view.getMode() !== 'source') {
          try { if (await waitForLeafIdle(leaf, current, pending, 5000, this.host.i18n.strings.errorTransitionTimeout)) { const state = leaf.getViewState(); await leaf.setViewState({ ...state, state: { ...state.state, mode: 'source' } }); } } catch (restoreError) { console.error('[Mneme]', restoreError); }
        }
        new Notice(this.host.i18n.strings.errorSaveFailed);
      }
      return false;
    } finally {
      if (operations.get(view) === operation) operations.delete(view);
      if (!this.host.stopped) this.host.refreshNoteControls(view);
    }
  }
  bindSaveShortcut(view: MarkdownView): void {
    const scope = nativeView(view).initialScope || view.scope;
    if (!scope?.register || !scope?.unregister) return;
    const bindings = this.host.saveShortcutBindings || (this.host.saveShortcutBindings = new Map());
    const previous = bindings.get(view); if (previous?.scope === scope) return;
    if (previous) previous.scope.unregister(previous.binding);
    // Obsidian resolves a view's scope before global hotkeys in window capture.
    // A wildcard must return undefined outside our editor to preserve delegation.
    const binding = scope.register(null, null, event => this.host.handleSaveShortcut(event) ? false : undefined);
    bindings.set(view, { scope, binding });
  }
  handleSaveShortcut(event: KeyboardEvent): boolean {
    if (!this.host.shellEnabled || this.host.stopped || event.defaultPrevented || composingKey(event) || event.repeat || event.shiftKey || event.altKey || !(event.ctrlKey || event.metaKey) || event.key !== 'Enter') return false;
    const leaf = this.host.app.workspace.getActiveViewOfType(MarkdownView)?.leaf; const view = leaf?.view;
    if (!leaf || !(view instanceof MarkdownView) || !parseFilename(view.file?.path || '') || view.getMode() !== 'source') return false;
    const node = event.target as Node | null;
    const target = node?.nodeType === 3 ? node.parentElement : node?.nodeType === 1 ? node as Element : null;
    if (!target?.closest || target.closest('input, textarea, select, button, .mneme-search, .document-search-container, .modal-container, .prompt, [role="dialog"]')) return false;
    const doc = target.ownerDocument || view.containerEl.ownerDocument || activeDocument;
    if (doc.querySelector('.modal-container, .prompt, [role="dialog"]')) return false;
    const content = target.closest('.cm-content');
    const editorContent = nativeView(view).editMode?.cm?.contentDOM || view.containerEl.querySelector('.markdown-source-view .cm-content');
    if (!content || content !== editorContent || !view.containerEl.contains(content)) return false;
    event.preventDefault(); event.stopImmediatePropagation(); void this.host.saveAndRead(leaf); return true;
  }
}

