import { getAllTags,type TFile } from 'obsidian';
import { parseNote } from '../domain/notes';
import type { Note } from '../domain/types';
import type { MnemeController } from './controller';

export class IndexController {
  constructor(readonly host: MnemeController) {}
  async indexAll(): Promise<void> {
    // Only the dedicated thought tree and legacy root files are in scope.
    const notes = this.host.storage.thoughtFiles();
    const livePaths = new Set(notes.map(file => file.path));
    for (const path of this.host.notes.keys()) if (!livePaths.has(path)) {
      this.host.notes.delete(path); this.host.fileVersions.set(path, (this.host.fileVersions.get(path) || 0) + 1);
    }
    await Promise.all(notes.map(file => this.host.indexFile(file, false)));
    this.host.scheduleRefresh();
  }
  async indexFile(file: TFile, refresh = true): Promise<void> {
    const path = file.path; const version = (this.host.fileVersions.get(path) || 0) + 1; this.host.fileVersions.set(path, version);
    try {
      const raw = await this.host.app.vault.cachedRead(file);
      if (this.host.stopped || this.host.fileVersions.get(path) !== version || file.path !== path || this.host.app.vault.getAbstractFileByPath(path) !== file) return;
      const cache = this.host.app.metadataCache.getFileCache(file);
      const note = parseNote(path, raw, cache ? getAllTags(cache) || [] : []);
      if (note) this.host.notes.set(path, note);
      if (refresh) this.host.scheduleRefresh();
    } catch (error) { console.error('[Mneme]', this.host.i18n.strings.errorOpenThought, path, error); }
  }
  entries(): Note[] { return [...this.host.notes.values()].sort((a, b) => b.date.sort.localeCompare(a.date.sort)); }
  scheduleRefresh(): void { window.clearTimeout(this.host.refreshTimer); this.host.refreshTimer = window.setTimeout(() => this.host.archiveViews.forEach(view => view.refresh()), 180); }
}

