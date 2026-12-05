import type { WorkspaceLeaf } from 'obsidian';
import { nativeLeaf } from './obsidian-adapter';
import { messages } from '../i18n/catalog';

/** Bounded, cancellable waiting; a changed document is never acted upon. */
export async function waitForLeafIdle(
  leaf: WorkspaceLeaf,
  current: () => boolean,
  pending: () => boolean,
  timeout = 5000,
  errorMessage = messages.en.errorTransitionTimeout,
): Promise<boolean> {
  const deadline = Date.now() + timeout;
  while (nativeLeaf(leaf).working || pending()) {
    if (!current()) return false;
    if (Date.now() >= deadline) throw new Error(errorMessage);
    await new Promise<void>(resolve => window.setTimeout(resolve, 16));
  }
  return current();
}
