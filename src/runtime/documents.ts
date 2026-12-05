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
  }
}
