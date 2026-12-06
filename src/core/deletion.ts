import { MarkdownView,Notice,TFile,type WorkspaceLeaf } from 'obsidian';
import { EMPTY,parseFilename,parseNote } from '../domain/notes';
import type { DeleteFlow,NoteIdentity } from '../domain/types';
import { leafFilePath,leafType,workspaceLeaves } from '../runtime/obsidian-adapter';
import { MnemeDeleteModal } from '../ui/delete-modal';
import type { MnemeController } from './controller';

export class DeletionController {
  constructor(readonly host: MnemeController) {}
  cancelDelete(): void {
    const flow = this.host.deletionFlow; if (!flow) return;
    flow.cancelled = true; flow.modal?.cancel(); flow.modal = null;
  }
  deleteIdentityValid(flow: DeleteFlow): boolean {
    if (this.host.stopped || flow.cancelled || this.host.deletionFlow !== flow) return false;
    if (flow.file.path !== flow.path || this.host.app.vault.getAbstractFileByPath(flow.path) !== flow.file) return false;
    const stat = flow.stat;
    if (stat && (['ctime', 'mtime', 'size'] as const).some(key => stat[key] !== flow.file.stat[key])) return false;
    for (const leaf of workspaceLeaves(this.host.app.workspace)) {
      if (!(leaf.view instanceof MarkdownView) || leaf.view.file !== flow.file || !leaf.view.editor?.getValue) continue;
      const value = leaf.view.editor.getValue();
      const baseline = flow.editors.get(leaf) ?? flow.content;
      // CodeMirror presents CRLF files as LF; keep the raw vault snapshot exact.
      if (value.replace(/\r\n/g, '\n') !== baseline.replace(/\r\n/g, '\n')) return false;
    }
    return true;
  }
  async deleteSnapshotValid(flow: DeleteFlow): Promise<boolean> {
    if (!this.host.deleteIdentityValid(flow)) return false;
    const content = await this.host.app.vault.read(flow.file);
    return this.host.deleteIdentityValid(flow) && content === flow.content;
  }
  async confirmDelete(flow: DeleteFlow, step: number): Promise<boolean> {
    if (!this.host.deleteIdentityValid(flow)) return false;
    const modal = new MnemeDeleteModal(this.host.app, flow.note, step, this.host.i18n); flow.modal = modal;
    modal.open();
    const confirmed = await modal.result;
    if (flow.modal === modal) flow.modal = null;
    return confirmed && !this.host.stopped && !flow.cancelled && this.host.deletionFlow === flow;
  }
  async requestDelete(note: NoteIdentity): Promise<boolean> {
    if (this.host.stopped || this.host.deletionFlow || !parseFilename(note?.path || '')) return false;
    const file = this.host.app.vault.getAbstractFileByPath(note.path); if (!(file instanceof TFile)) return false;
    const flow: DeleteFlow = { file, path: file.path, note: { path: file.path }, content: '', stat: null, editors: new Map(), cancelled: false, modal: null, confirmed: 0, deleting: false };
    this.host.deletionFlow = flow;
    try {
      flow.content = await this.host.app.vault.read(file);
      if (!this.host.deleteIdentityValid(flow)) { if (!this.host.stopped && !flow.cancelled) new Notice(this.host.i18n.strings.errorDeleteChangedOrSaving); return false; }
      flow.stat = file.stat ? { ctime: file.stat.ctime, mtime: file.stat.mtime, size: file.stat.size } : null;
      for (const leaf of workspaceLeaves(this.host.app.workspace)) if (leaf.view instanceof MarkdownView && leaf.view.file === file && leaf.view.editor?.getValue) flow.editors.set(leaf, leaf.view.editor.getValue());
      flow.note = { path: flow.path, title: parseNote(flow.path, flow.content)?.title || note.title };
      if (!await this.host.confirmDelete(flow, 1)) return false;
      flow.confirmed = 1;
      if (!await this.host.deleteSnapshotValid(flow)) { if (!this.host.stopped && !flow.cancelled) new Notice(this.host.i18n.strings.errorDeleteChanged); return false; }
      if (!await this.host.confirmDelete(flow, 2)) return false;
      flow.confirmed = 2;
      return await this.host.deleteNote(flow);
    } catch (error) {
      console.error('[Mneme]', this.host.i18n.strings.errorDeleteFailed, error);
      if (!this.host.stopped && !flow.cancelled) new Notice(this.host.i18n.strings.errorDeleteFailed);
      return false;
    } finally {
      flow.modal?.cancel();
      if (this.host.deletionFlow === flow) this.host.deletionFlow = null;
    }
  }
  async deleteNote(flow: DeleteFlow): Promise<boolean> {
    if (flow !== this.host.deletionFlow || flow.confirmed !== 2 || flow.deleting) return false;
    if (!await this.host.deleteSnapshotValid(flow) || !this.host.deleteIdentityValid(flow)) {
      if (!this.host.stopped && !flow.cancelled) new Notice(this.host.i18n.strings.errorDeleteChanged);
      return false;
    }
    const workspace = this.host.app.workspace;
    const noteLeaves = workspaceLeaves(workspace).filter(leaf => leafType(leaf) === 'markdown' && leafFilePath(leaf) === flow.path);
    const wasActive = this.host.activePath === flow.path || noteLeaves.some(leaf => leaf === workspace.getActiveViewOfType(MarkdownView)?.leaf);
    const originalIndex = this.host.entries().findIndex(note => note.path === flow.path);
    // No await occurs between this identity check and the destructive API call.
    if (!this.host.deleteIdentityValid(flow)) return false;
    flow.deleting = true;
    // Older mobile releases resolve without a return value. Respect an explicit
    // refusal and verify disk state before changing the index or navigating.
    const removed = await this.host.app.fileManager.trashFile(flow.file);
    if (removed === false || await this.host.app.vault.adapter.exists(flow.path)) return false;
    this.host.fileVersions.set(flow.path, (this.host.fileVersions.get(flow.path) || 0) + 1);
    this.host.notes.delete(flow.path); this.host.scheduleRefresh();
    if (this.host.lastPath === flow.path) {
      this.host.lastPath = ''; window.clearTimeout(this.host.saveTimer);
      await this.host.persistState().catch(error => console.error('[Mneme]', this.host.i18n.strings.errorSaveFailed, error));
    }
    if (!this.host.stopped && wasActive) await this.host.showAfterDelete(flow.path, noteLeaves, originalIndex);
    if (!this.host.stopped) new Notice(this.host.i18n.strings.deletedLocally);
    return true;
  }
  async showAfterDelete(path: string, noteLeaves: WorkspaceLeaf[], originalIndex: number): Promise<void> {
    const workspace = this.host.app.workspace; const leaves = workspaceLeaves(workspace);
    const reusable = noteLeaves.find(leaf => leaves.includes(leaf) && (['empty', EMPTY].includes(leafType(leaf)) || leafFilePath(leaf) === path));
    const remaining = this.host.entries().filter(note => this.host.app.vault.getAbstractFileByPath(note.path) instanceof TFile);
    const next = remaining[Math.max(0, Math.min(originalIndex, remaining.length - 1))];
    if (next) {
      const existing = leaves.find(leaf => leafType(leaf) === 'markdown' && leafFilePath(leaf) === next.path);
      const leaf = existing || reusable || this.host.ownLeaves(EMPTY)[0] || workspace.getLeaf('tab');
      workspace.setActiveLeaf(leaf, { focus: false });
      await this.host.openNote(next.path, false);
    } else {
      const leaf = this.host.ownLeaves(EMPTY)[0] || reusable || workspace.getLeaf('tab');
      await leaf.setViewState({ type: EMPTY, active: true });
      if (this.host.stopped) return;
      workspace.setActiveLeaf(leaf, { focus: false }); this.host.activePath = ''; this.host.archiveViews.forEach(view => view.selectActive()); this.host.decorateEditors();
    }
  }
}

