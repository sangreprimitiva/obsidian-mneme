import type { Workspace } from 'obsidian';
import { workspaceLeaves } from './obsidian-adapter';

/** Apply and undo the shell in every workspace window, including popouts. */
export function workspaceDocuments(workspace: Workspace): Document[] {
  const documents = new Set<Document>();
  const main = workspace.containerEl?.ownerDocument;
  if (main) documents.add(main);
  for (const leaf of workspaceLeaves(workspace)) {
    const owner = leaf.view.containerEl?.ownerDocument;
    if (owner) documents.add(owner);
  }
  if (!documents.size) documents.add(activeDocument);
  return [...documents];
}

export function setShell(workspace: Workspace, enabled: boolean, openingDocument?: Document): void {
  const documents = new Set(workspaceDocuments(workspace));
  if (openingDocument) documents.add(openingDocument);
  for (const doc of documents) {
    if (enabled) doc.body?.classList.add('mneme-shell');
    else doc.body?.classList.remove('mneme-shell');
    updateSidebarVisibility(doc, enabled);
  }
}

/** Mark only the sidebar containers that don't contain Mneme's archive.
 * Updating on layout changes avoids broad CSS relational selectors and keeps
 * native views intact when quiet mode is turned off or the plugin unloads.
 */
export function updateSidebarVisibility(doc: Document, enabled: boolean): void {
  // Mobile vault switching has a separate header. Only mark the panel picker
  // when its list has no alternative to the archive, and undo stale markers.
  const leftOptions = new Set(enabled ? doc.querySelectorAll<HTMLElement>('.workspace-drawer.mod-left .workspace-drawer-tab-options') : []);
  const markedOptions = doc.querySelectorAll<HTMLElement>('.mneme-only-archive-selector');
  for (const options of new Set([...leftOptions, ...markedOptions])) {
    const panels = leftOptions.has(options) ? options.querySelectorAll<HTMLElement>('.workspace-drawer-tab-options-list .workspace-tab-header') : [];
    options.classList.toggle('mneme-only-archive-selector', panels.length === 1 && panels[0]?.dataset.type === 'mneme-archive');
  }
  if (!enabled) {
    // A native leaf may have moved outside the sidebar since it was marked.
    for (const container of doc.querySelectorAll<HTMLElement>('.mneme-native-sidebar')) container.classList.toggle('mneme-native-sidebar', false);
    return;
  }
  const containers = doc.querySelectorAll<HTMLElement>('.workspace-split.mod-left-split .workspace-tabs, .workspace-split.mod-left-split .workspace-leaf');
  for (const container of containers) {
    const native = !container.querySelector('.workspace-leaf-content[data-type="mneme-archive"]');
    container.classList.toggle('mneme-native-sidebar', native);
  }
}

export function refreshSidebarVisibility(workspace: Workspace, enabled: boolean): void {
  for (const doc of workspaceDocuments(workspace)) updateSidebarVisibility(doc, enabled);
}
