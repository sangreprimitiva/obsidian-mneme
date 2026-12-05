import { TFile,getAllTags } from 'obsidian';
import { parseFilename,parseNote } from '../domain/notes';
import type { Note } from '../domain/types';
import type { MnemeController } from './controller';

export class IndexController {
  constructor(readonly host: MnemeController) {}
  async indexAll(): Promise<void> {
    await Promise.all(this.host.app.vault.getMarkdownFiles().filter(file => parseFilename(file.path)).map(file => this.host.indexFile(file, false)));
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

