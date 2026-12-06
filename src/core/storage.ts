import { MarkdownView, Notice, TFile, TFolder, type TAbstractFile } from 'obsidian';
import { NOTES_FOLDER, organizedPath, parseFilename } from '../domain/notes';
import { nativeView, workspaceLeaves } from '../runtime/obsidian-adapter';
import type { MnemeController } from './controller';

/** Native vault operations keep both incoming and relative outgoing links valid. */
export class StorageController {
  private migration: Promise<void> | null = null;
  constructor(readonly host: MnemeController) {}

  thoughtFiles(): TFile[] {
    const found: TFile[] = [];
    const stack = this.host.app.vault.getRoot().children.filter(file => file instanceof TFile || file.path === NOTES_FOLDER);
    while (stack.length) {
      const file: TAbstractFile | undefined = stack.pop();
      if (!file) continue;
      if (file instanceof TFile) { if (parseFilename(file.path)) found.push(file); }
      else if (file instanceof TFolder) stack.push(...file.children);
    }
    return found;
  }

  async ensureParent(path: string): Promise<void> {
    const segments = path.split('/').slice(0, -1);
    for (let length = 1; length <= segments.length; length++) {
      if (this.host.stopped) throw new Error('Mneme was unloaded.');
      const directory = segments.slice(0, length).join('/');
      const current = this.host.app.vault.getAbstractFileByPath(directory);
      if (current instanceof TFile) throw new Error(`A file blocks the note folder: ${directory}`);
      if (current) continue;
      try { await this.host.app.vault.createFolder(directory); }
      catch (error) {
        // Another device or another creation may have made the same directory.
        if ((await this.host.app.vault.adapter.stat(directory))?.type !== 'folder') throw error;
      }
    }
  }

  async migrateLegacy(): Promise<void> {
    if (this.migration) return this.migration;
    this.migration = this.migrateRoot();
    try { await this.migration; } finally { this.migration = null; }
  }

  private async safeToMove(file: TFile): Promise<boolean> {
    if (this.host.stopped || this.host.deletionFlow?.file === file) return false;
    const content = await this.host.app.vault.read(file);
    for (const leaf of workspaceLeaves(this.host.app.workspace)) {
      const view = leaf.view;
      if (!(view instanceof MarkdownView) || view.file !== file) continue;
      if (this.host.saveOperations.has(view) || this.host.modeTransitions.has(leaf)) return false;
      if (nativeView(view).savePromise) return false;
      if (view.getMode() === 'source' && view.editor.getValue().replace(/\r\n/g, '\n') !== content.replace(/\r\n/g, '\n')) return false;
    }
    return !this.host.stopped;
  }

  private async migrateRoot(): Promise<void> {
    const vault = this.host.app.vault;
    const legacy = vault.getRoot().children.filter((file): file is TFile => file instanceof TFile && !file.path.includes('/') && parseFilename(file.path) !== null);
    let skipped = false, changed = false;
    for (const file of legacy) {
      if (this.host.stopped) return;
      const original = file.path, target = organizedPath(original);
      if (!target || file.path !== original || vault.getAbstractFileByPath(original) !== file) continue;
      try {
        if (await vault.adapter.exists(target) || !await this.safeToMove(file)) { skipped = true; continue; }
        await this.ensureParent(target);
        if (this.host.stopped) return;
        // Recheck after asynchronous folder creation; never replace another file.
        if (file.path !== original || vault.getAbstractFileByPath(original) !== file || await vault.adapter.exists(target) || !await this.safeToMove(file)) { skipped = true; continue; }
        // The asynchronous checks may have allowed a user move or plugin unload.
        if (this.host.stopped) return;
        if (file.path !== original || vault.getAbstractFileByPath(original) !== file) { skipped = true; continue; }
        await this.host.app.fileManager.renameFile(file, target);
        if (file.path === target && vault.getAbstractFileByPath(target) === file && !await vault.adapter.exists(original)) {
          this.remapPaths(original, target);
          changed = true;
        } else skipped = true;
      } catch (error) { skipped = true; console.error('[Mneme]', 'Could not organize a legacy thought.', original, error); }
    }
    if (changed && !this.host.stopped) await this.host.persistState();
    if (skipped && !this.host.stopped) new Notice(this.host.i18n.strings.migrationDeferred);
  }

  /** Folder operations may emit one event for the folder, rather than each child. */
  remapPaths(oldPath: string, newPath = ''): boolean {
    const previousLast = this.host.lastPath;
    const within = (path: string): boolean => path === oldPath || path.startsWith(`${oldPath}/`);
    const moved = (path: string): string => newPath ? newPath + path.slice(oldPath.length) : '';
    for (const path of this.host.notes.keys()) if (within(path)) this.host.notes.delete(path);
    for (const path of new Set([...this.host.fileVersions.keys(), oldPath])) {
      if (within(path)) this.host.fileVersions.set(path, (this.host.fileVersions.get(path) || 0) + 1);
    }
    if (within(this.host.lastPath)) this.host.lastPath = moved(this.host.lastPath);
    if (within(this.host.activePath)) this.host.activePath = moved(this.host.activePath);
    for (const leaf of workspaceLeaves(this.host.app.workspace)) {
      const previous = this.host.openedPaths.get(leaf);
      if (previous && within(previous)) this.host.openedPaths.set(leaf, moved(previous));
    }
    return previousLast !== this.host.lastPath;
  }

  isArchiveFolder(path: string): boolean { return path === NOTES_FOLDER || path.startsWith(`${NOTES_FOLDER}/`); }
}
