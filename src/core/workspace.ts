import { MarkdownView,Notice,Platform,TFile,type WorkspaceLeaf } from 'obsidian';
import { EMPTY,NAV,notePath,parseFilename,thoughtFilename } from '../domain/notes';
import type { NoteMode } from '../domain/types';
import { setShell } from '../runtime/documents';
import { leafFilePath,leafType,workspaceLeaves } from '../runtime/obsidian-adapter';
import { MnemeArchive } from '../ui/archive-view';
import { MnemeBlank } from '../ui/blank-view';
import type { MnemeController } from './controller';

interface ShellOptions { startup?: boolean; }

export class WorkspaceController {
  constructor(readonly host: MnemeController) {}
  async enableShell(options: ShellOptions = {}): Promise<void> {
    if (this.host.stopped) return;
    this.host.shellEnabled = true; setShell(this.host.app.workspace, true);
    // Layout restoration and a command can request activation in the same tick.
    if (this.host.shellActivation) {
      await this.host.shellActivation;
      if (options.startup && !this.host.stopped) await this.openLatestThought();
      return;
    }
    this.host.shellActivation = this.host.restoreShell(options);
    try { await this.host.shellActivation; } finally { this.host.shellActivation = null; }
  }
  async restoreOwnedView(leaf: WorkspaceLeaf, type: string, ViewClass: typeof MnemeArchive | typeof MnemeBlank, reveal = true): Promise<void> {
    const workspace = this.host.app.workspace;
    if (reveal) await workspace.revealLeaf(leaf);
    else await leaf.loadIfDeferred();
    if (this.host.stopped) return;
    if (!(leaf.view instanceof ViewClass)) {
      // A plugin reload can leave an instance belonging to the previous plugin.
      // Reset only our own transient view; never reset a markdown or other document.
      await leaf.setViewState({ type: 'empty', active: false });
      if (this.host.stopped) return;
      await leaf.setViewState({ type, active: false });
      if (this.host.stopped) return;
      if (reveal) await workspace.revealLeaf(leaf);
    }
  }
  ownLeaves(type: string): WorkspaceLeaf[] { return workspaceLeaves(this.host.app.workspace).filter(leaf => leafType(leaf) === type); }
  deduplicateOwnViews(type: string, keep: WorkspaceLeaf): void { for (const leaf of this.host.ownLeaves(type)) if (leaf !== keep) leaf.detach(); }
  async restoreShell({ startup = false }: ShellOptions = {}): Promise<void> {
    const workspace = this.host.app.workspace;
    let archiveLeaf: WorkspaceLeaf | null = this.host.ownLeaves(NAV)[0] ?? null;
    if (!archiveLeaf) {
      archiveLeaf = workspace.getLeftLeaf(false);
      // A user may have moved a document into the sidebar while in normal mode.
      if (archiveLeaf && !['empty', NAV].includes(leafType(archiveLeaf))) archiveLeaf = workspace.getLeftLeaf(true);
      if (archiveLeaf) await archiveLeaf.setViewState({ type: NAV, active: false });
    }
    if (this.host.stopped) return;
    if (archiveLeaf) { await this.host.restoreOwnedView(archiveLeaf, NAV, MnemeArchive, !startup); if (this.host.stopped) return; this.host.deduplicateOwnViews(NAV, archiveLeaf); }
    if (!startup || !Platform.isMobile || !this.host.notes.size) workspace.leftSplit?.expand();
    const blanks = this.host.ownLeaves(EMPTY);
    const blank = blanks[0];
    if (blank) this.host.deduplicateOwnViews(EMPTY, blank);
    const markdown = workspaceLeaves(workspace).find(leaf => leafType(leaf) === 'markdown' && parseFilename(leafFilePath(leaf)));
    if (startup && this.host.notes.size) await this.openLatestThought();
    else if (markdown) {
      await workspace.revealLeaf(markdown); if (this.host.stopped) return;
      const state = markdown.getViewState();
      await markdown.setViewState({ ...state, state: { ...state.state, mode: 'preview' } });
      if (this.host.stopped) return; workspace.setActiveLeaf(markdown, { focus: false });
    }
    else if (this.host.lastPath && this.host.notes.has(this.host.lastPath)) await this.host.openNote(this.host.lastPath, false);
    else if (this.host.notes.size) await this.host.openNote(this.host.entries()[0]!.path, false);
    else {
      let leaf = blank;
      if (!leaf) {
        const main = workspace.getMostRecentLeaf() || workspace.getLeaf(false);
        // Reuse our blank/empty leaf; preserve every unrelated document.
        leaf = ['empty', EMPTY].includes(leafType(main)) ? main : workspace.getLeaf('tab');
        await leaf.setViewState({ type: EMPTY, active: false });
      }
      if (this.host.stopped) return;
      await this.host.restoreOwnedView(leaf, EMPTY, MnemeBlank);
      if (this.host.stopped) return;
      workspace.setActiveLeaf(leaf, { focus: false });
    }
    if (this.host.stopped) return;
    this.host.decorateEditors();
  }
  private async openLatestThought(): Promise<void> {
    if (this.host.stopped) return;
    const latest = this.host.entries()[0];
    if (!latest) return;
    const workspace = this.host.app.workspace;
    // An initial thought belongs in the main area, without replacing another
    // document or revealing a restored sidebar/popout that holds the same file.
    const mainLeaves = workspaceLeaves(workspace).filter(leaf => leaf.getRoot() === workspace.rootSplit);
    const existing = mainLeaves.find(leaf => leafType(leaf) === 'markdown' && leafFilePath(leaf) === latest.path);
    const recent = workspace.getMostRecentLeaf(workspace.rootSplit);
    const reusable = recent && (['empty', EMPTY].includes(leafType(recent)) || (leafType(recent) === 'markdown' && parseFilename(leafFilePath(recent))));
    const leaf = existing || (reusable ? recent : mainLeaves.find(candidate => ['empty', EMPTY].includes(leafType(candidate)))) || workspace.getLeaf('tab');
    await this.host.openNote(latest.path, false, 'preview', leaf);
    if (this.host.stopped) return;
    if (Platform.isMobile && leafFilePath(leaf) === latest.path) workspace.leftSplit?.collapse();
  }
  toggleSidebar(): void { const split = this.host.app.workspace.leftSplit; if (split?.collapsed) split.expand(); else split?.collapse(); }
  async focusSearch(): Promise<void> {
    this.host.app.workspace.leftSplit?.expand();
    if (!this.host.archiveViews.size) await this.host.enableShell();
    const view = [...this.host.archiveViews][0]; await Promise.resolve(view?.focusSearch());
  }
  async newNote(): Promise<void> {
    if (this.host.creating) return;
    this.host.creating = true;
    try {
      let d = new Date(); let name = notePath(d);
      const usedNames = new Set(this.host.storage.thoughtFiles().map(file => thoughtFilename(file.path)));
      // Keep exact YYYY-MM-DD-hh-mm-ss names even if two notes are created in the same second.
      while (usedNames.has(thoughtFilename(name)) || this.host.app.vault.getAbstractFileByPath(name) || await this.host.app.vault.adapter.exists(name)) { d = new Date(d.getTime() + 1000); name = notePath(d); }
      await this.host.storage.ensureParent(name);
      if (this.host.stopped) return;
      const file = await this.host.app.vault.create(name, '# '); await this.host.indexFile(file);
      await this.host.openNote(file.path, true, 'source'); const view = this.host.app.workspace.getActiveViewOfType(MarkdownView); view?.editor?.setCursor({ line: 0, ch: 2 }); view?.editor?.focus();
      if (window.innerWidth < 760) this.host.app.workspace.leftSplit?.collapse();
    } catch (error) { console.error('[Mneme]', error); new Notice(this.host.i18n.strings.errorNewThought); }
    finally { this.host.creating = false; }
  }
  async openNote(path: string, focus = true, mode: NoteMode = 'preview', target?: WorkspaceLeaf): Promise<void> {
    const file = this.host.app.vault.getAbstractFileByPath(path); if (!(file instanceof TFile)) return;
    try {
      const existing = this.host.app.workspace.getLeavesOfType('markdown').find(leaf => leafFilePath(leaf) === path);
      const main = this.host.app.workspace.getMostRecentLeaf();
      const leaf = target || existing || (main && ![NAV].includes(main.view.getViewType()) ? main : this.host.app.workspace.getLeaf(false));
      this.host.explicitOpenModes?.set(leaf, mode);
      try {
        await leaf.openFile(file, { active: true, state: { mode } });
        if (this.host.stopped) return;
        this.host.app.workspace.setActiveLeaf(leaf, { focus }); this.host.onFileOpen(file); this.host.decorateEditors();
      } finally { this.host.explicitOpenModes?.delete(leaf); }
      if (window.innerWidth < 760 && focus) this.host.app.workspace.leftSplit?.collapse();
    } catch (error) { console.error('[Mneme]', error); new Notice(this.host.i18n.strings.errorOpenThought); }
  }
  onFileOpen(file: TFile | null): void {
    if (file && parseFilename(file.path)) {
      const leaf = this.host.app.workspace.getActiveViewOfType(MarkdownView)?.leaf;
      if (leaf?.view instanceof MarkdownView && leaf.view.file?.path === file.path) {
        const previous = this.host.openedPaths?.get(leaf); this.host.openedPaths?.set(leaf, file.path);
        // Opening another thought starts in reading mode; toggling the same
        // document or explicitly creating a new thought preserves editing.
        if (this.host.shellEnabled && previous !== file.path && this.host.explicitOpenModes?.get(leaf) !== 'source' && leaf.view.getMode() !== 'preview') {
          const state = leaf.getViewState();
          void leaf.setViewState({ ...state, state: { ...state.state, mode: 'preview' } })
            .then(() => this.host.decorateEditors()).catch(error => console.error('[Mneme]', error));
        }
      }
      this.host.activePath = file.path; this.host.lastPath = file.path; window.clearTimeout(this.host.saveTimer);
      this.host.saveTimer = window.setTimeout(() => { void this.host.persistState().catch(error => console.error('[Mneme]', error)); }, 400);
    } else this.host.activePath = '';
    this.host.archiveViews.forEach(view => view.selectActive()); this.host.decorateEditors();
  }
}

