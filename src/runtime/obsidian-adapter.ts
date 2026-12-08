import { MarkdownView,type App,type Scope,type View,type Workspace,type WorkspaceLeaf } from 'obsidian';

/** The only private editor members used; absence is handled by public DOM/save APIs. */
export interface NativeMarkdownView extends MarkdownView {
  savePromise?: Promise<void> | null;
  initialScope?: Scope;
  editMode?: { cm?: { contentDOM?: HTMLElement } };
}
export const nativeView = (view: MarkdownView): NativeMarkdownView => view;
/** setViewState silently skips concurrent changes while this native flag is true. */
export interface NativeWorkspaceLeaf extends WorkspaceLeaf { working?: boolean; updateHeader?(): void; }
export const nativeLeaf = (leaf: WorkspaceLeaf): NativeWorkspaceLeaf => leaf;
export const markdownView = (view: View): MarkdownView | null => view instanceof MarkdownView ? view : null;
/** Older IME events may omit isComposing; keyCode is read only as a compatibility signal. */
export function composingKey(event: KeyboardEvent): boolean {
  const legacyCode: unknown = Reflect.get(event, 'keyCode');
  return event.isComposing || legacyCode === 229;
}

interface AppSettings { open(): void; openTabById(id: string): void; }
interface AppCommands { executeCommandById(id: string): boolean; }
export interface SyncIntegration { state?: { conflicts?: unknown[]; lastError?: string | null }; settings?: { autoSync?: boolean }; busy?: boolean; hasToken?(): boolean; openStatus?(): void; }
interface AppInternals { setting: AppSettings; commands: AppCommands; plugins?: { plugins?: Record<string, unknown> }; }
/** Obsidian does not expose settings, command execution or plugin lookup in its public typings. */
export const appInternals = (app: App): AppInternals => app as App & AppInternals;
/** Both desktop and mobile implement this command with their native picker. */
export function openVaultSwitcher(app: App): void {
  const commands = appInternals(app).commands;
  if (commands.executeCommandById('app:switch-vault') === false) commands.executeCommandById('app:open-vault');
}
export function syncIntegration(app: App): SyncIntegration | undefined {
  const candidate = appInternals(app).plugins?.plugins?.['github-app-sync'];
  return candidate && typeof candidate === 'object' ? candidate : undefined;
}
export function leafType(leaf: WorkspaceLeaf | null | undefined): string { return leaf?.getViewState().type || leaf?.view.getViewType() || ''; }
export function leafFilePath(leaf: WorkspaceLeaf): string {
  if (leaf.view instanceof MarkdownView) return leaf.view.file?.path || '';
  const state: unknown = leaf.getViewState().state;
  return state && typeof state === 'object' && 'file' in state && typeof state.file === 'string' ? state.file : '';
}
export function workspaceLeaves(workspace: Workspace): WorkspaceLeaf[] {
  const leaves: WorkspaceLeaf[] = [];
  // This callback MUST return void: truthy values stop Obsidian's traversal.
  workspace.iterateAllLeaves(leaf => { leaves.push(leaf); });
  return leaves;
}
