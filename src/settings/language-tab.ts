import { Notice, PluginSettingTab, Setting, type App, type SettingDefinitionItem } from 'obsidian';
import { validLanguagePreference } from '../i18n/i18n';
import type { MnemeController } from '../core/controller';

export class LanguageSettingsTab extends PluginSettingTab {
  constructor(app: App, private readonly host: MnemeController) { super(app, host); }
  // These optional hooks make the same setting searchable on newer Obsidian
  // versions; the imperative display below retains compatibility with 1.11.4.
  override getSettingDefinitions(): SettingDefinitionItem[] {
    const strings = this.host.i18n.strings;
    return [{ name: strings.settingsLanguage, desc: strings.settingsLanguageDescription, control: {
      type: 'dropdown', key: 'languagePreference', options: { auto: strings.languageAuto, en: strings.languageEnglish, es: strings.languageSpanish },
    } }];
  }
  override getControlValue(key: string): unknown { return key === 'languagePreference' ? this.host.languagePreference : undefined; }
  refreshLanguage(): void {
    // Obsidian 1.13+ caches definitions when registering a settings tab. Refresh
    // that cache as well as the visible page; older supported versions render
    // through display() and do not expose update().
    if (typeof this.update === 'function') this.update();
    else this.display();
  }
  override async setControlValue(key: string, value: unknown): Promise<void> {
    if (key !== 'languagePreference' || !validLanguagePreference(value)) return;
    try { await this.host.setLanguagePreference(value); }
    catch (error) { console.error('[Mneme]', error); new Notice(this.host.i18n.strings.settingsLanguageSaveError); this.display(); }
  }
  override display(): void {
    const strings = this.host.i18n.strings; this.containerEl.empty();
    new Setting(this.containerEl)
      .setName(strings.settingsLanguage)
      .setDesc(strings.settingsLanguageDescription)
      .addDropdown(dropdown => dropdown
        .addOption('auto', strings.languageAuto)
        .addOption('en', strings.languageEnglish)
        .addOption('es', strings.languageSpanish)
        .setValue(this.host.languagePreference)
        .onChange(value => {
          void this.setControlValue('languagePreference', value);
        }));
  }
}
