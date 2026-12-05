import { MarkdownView, type Command } from 'obsidian';
import type { Messages } from '../i18n/catalog';
import type { LanguagePreference } from '../i18n/i18n';
import { readStoredState } from '../settings/state';
import { MnemeBlank } from '../ui/blank-view';
import { nativeLeaf, workspaceLeaves } from '../runtime/obsidian-adapter';
import type { MnemeController } from './controller';

export class LocalizationController {
  private writes: Promise<void> = Promise.resolve();
  private readonly commands: Array<{ command: Command; key: keyof Messages; prefix: string }> = [];
  constructor(readonly host: MnemeController) {}
  initialize(value: unknown): void {
    const state = readStoredState(value);
    this.host.lastPath = state.lastPath;
    this.host.languagePreference = state.languagePreference;
    this.host.i18n.setPreference(state.languagePreference);
  }
  registerCommand(command: Omit<Command, 'name'>, key: keyof Messages): void {
    const label = this.host.i18n.strings[key];
    const registered = this.host.addCommand({ ...command, name: label });
    const prefix = registered.name.endsWith(label) ? registered.name.slice(0, -label.length) : '';
    this.commands.push({ command: registered, key, prefix });
  }
  persistState(): Promise<void> {
    // Construct data at execution time, so an older delayed lastPath save cannot
    // overwrite a newer language preference; serialize every plugin-owned write.
    const next = this.writes.catch(() => {}).then(() => this.host.saveData({ lastPath: this.host.lastPath, languagePreference: this.host.languagePreference }));
    this.writes = next; return next;
  }
  async setLanguagePreference(preference: LanguagePreference): Promise<void> {
    this.host.languagePreference = preference;
    this.host.i18n.setPreference(preference);
    this.refreshLanguage();
    await this.persistState();
  }
  refreshLanguage(): void {
    for (const { command, key, prefix } of this.commands) command.name = prefix + this.host.i18n.strings[key];
    for (const archive of this.host.archiveViews) archive.refreshLanguage();
    for (const leaf of workspaceLeaves(this.host.app.workspace)) {
      if (leaf.view instanceof MnemeBlank) leaf.view.refreshLanguage();
      if (leaf.view instanceof MarkdownView) leaf.view.containerEl.querySelector(':scope > .mneme-note-header')?.remove();
      nativeLeaf(leaf).updateHeader?.();
    }
    this.host.deletionFlow?.modal?.refreshLanguage();
    this.host.decorateEditors();
    this.host.languageSettingsTab?.refreshLanguage();
  }
}
