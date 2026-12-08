import { LanguageSettingsTab } from '../settings/language-tab';
import { TFile } from 'obsidian';
import { EMPTY,NAV,parseFilename } from '../domain/notes';
import { setShell,workspaceDocuments } from '../runtime/documents';
import { MnemeArchive } from '../ui/archive-view';
import { MnemeBlank } from '../ui/blank-view';
import type { MnemeController } from './controller';

export async function initialize(plugin: MnemeController): Promise<void> {    const saved: unknown = await plugin.loadData(); plugin.localization.initialize(saved);
    plugin.languageSettingsTab = new LanguageSettingsTab(plugin.app, plugin);
    plugin.addSettingTab(plugin.languageSettingsTab);
    plugin.registerView(NAV, leaf => new MnemeArchive(leaf, plugin)); plugin.registerView(EMPTY, leaf => new MnemeBlank(leaf, plugin));
    // Explicit Mneme 1.2.2 keyboard contract; consumers can reassign these commands.
    plugin.localization.registerCommand({ id: 'new-thought', hotkeys: [{ modifiers: ['Mod'], key: 'n' }], callback: () => plugin.newNote() }, 'commandNewThought');
    plugin.localization.registerCommand({ id: 'search-thoughts', hotkeys: [{ modifiers: ['Mod', 'Shift'], key: 'f' }], callback: () => plugin.focusSearch() }, 'commandSearchThoughts');
    plugin.localization.registerCommand({ id: 'open-archive', callback: () => plugin.enableShell() }, 'commandOpenArchive');
    plugin.localization.registerCommand({ id: 'toggle-quiet-mode', callback: () => { plugin.shellEnabled = !plugin.shellEnabled; setShell(plugin.app.workspace, plugin.shellEnabled); } }, 'commandToggleInterface');
    const indexChangedFile = (file: import('obsidian').TAbstractFile): void => { if (file instanceof TFile && parseFilename(file.path)) void plugin.indexFile(file); };
    plugin.registerEvent(plugin.app.vault.on('create', indexChangedFile));
    plugin.registerEvent(plugin.app.vault.on('modify', indexChangedFile));
    const saveRemappedState = (): void => {
      window.clearTimeout(plugin.saveTimer);
      plugin.saveTimer = window.setTimeout(() => { void plugin.persistState().catch(error => console.error('[Mneme]', error)); }, 400);
    };
    plugin.registerEvent(plugin.app.vault.on('delete', file => { if (plugin.storage.remapPaths(file.path)) saveRemappedState(); plugin.scheduleRefresh(); }));
    plugin.registerEvent(plugin.app.vault.on('rename', (file, oldPath) => {
      const stateChanged = plugin.storage.remapPaths(oldPath, file.path);
      if (file instanceof TFile && parseFilename(file.path)) void plugin.indexFile(file);
      else if (!(file instanceof TFile) && (plugin.storage.isArchiveFolder(file.path) || plugin.storage.isArchiveFolder(oldPath))) void plugin.indexAll();
      else plugin.scheduleRefresh();
      if (stateChanged) saveRemappedState();
      plugin.decorateEditors();
    }));
    plugin.registerEvent(plugin.app.metadataCache.on('changed', file => { if (parseFilename(file.path)) void plugin.indexFile(file); }));
    plugin.registerEvent(plugin.app.workspace.on('file-open', file => plugin.onFileOpen(file)));
    plugin.registerEvent(plugin.app.workspace.on('active-leaf-change', () => plugin.decorateEditors()));
    plugin.registerEvent(plugin.app.workspace.on('layout-change', () => plugin.decorateEditors()));
    plugin.registerInterval(window.setInterval(() => plugin.archiveViews.forEach(view => view.refreshStatus()), 2500));
    const keyboardDocuments = new WeakSet<Document>();
    const registerKeyboard = (doc: Document): void => {
    if (keyboardDocuments.has(doc)) return; keyboardDocuments.add(doc);
    plugin.registerDomEvent(doc, 'keydown', event => {
      if (!plugin.shellEnabled || !(event.ctrlKey || event.metaKey) || event.altKey) return;
      if (event.key.toLowerCase() === 'n' && !event.shiftKey) { event.preventDefault(); event.stopImmediatePropagation(); void plugin.newNote(); }
    }, true);
    };
    workspaceDocuments(plugin.app.workspace).forEach(registerKeyboard);
    plugin.registerEvent(plugin.app.workspace.on('window-open', (_workspaceWindow, win) => {
      registerKeyboard(win.document); setShell(plugin.app.workspace, plugin.shellEnabled, win.document);
    }));
    plugin.app.workspace.onLayoutReady(async () => {
      await plugin.storage.migrateLegacy(); if (plugin.stopped) return;
      await plugin.indexAll(); if (plugin.stopped) return;
      await plugin.enableShell({ startup: true });
    });
  
}
export function shutdown(plugin: MnemeController): void {
    plugin.stopped = true; window.clearTimeout(plugin.refreshTimer); window.clearTimeout(plugin.saveTimer);
    plugin.modeObservers?.forEach(observer => observer.disconnect()); plugin.modeObservers?.clear();
    plugin.saveOperations?.forEach(operation => { operation.cancelled = true; });
    plugin.modeTransitions.clear();
    plugin.saveShortcutBindings?.forEach(({ scope, binding }) => scope.unregister(binding)); plugin.saveShortcutBindings?.clear();
    plugin.cancelDelete();
    setShell(plugin.app.workspace, false);
    for (const doc of workspaceDocuments(plugin.app.workspace)) {
      doc.querySelectorAll('.mneme-note-header').forEach(header => header.remove());
      doc.querySelectorAll('.mneme-editor-leaf').forEach(view => view.classList.remove('mneme-editor-leaf'));
    }
    // Obsidian unregisters our views; do not detach a user's markdown leaves.
  
}
