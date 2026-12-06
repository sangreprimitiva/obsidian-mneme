import { Notice, PluginSettingTab, type App, type SettingDefinitionItem } from 'obsidian';
import { validLanguagePreference } from '../i18n/i18n';
import type { MnemeController } from '../core/controller';

export class LanguageSettingsTab extends PluginSettingTab {
  constructor(app: App, private readonly host: MnemeController) { super(app, host); }
  // Native definitions keep this setting available to settings search.
  override getSettingDefinitions(): SettingDefinitionItem[] {
    const strings = this.host.i18n.strings;
    return [{ name: strings.settingsLanguage, desc: strings.settingsLanguageDescription, control: {
      type: 'dropdown', key: 'languagePreference', options: { auto: strings.languageAuto, en: strings.languageEnglish, es: strings.languageSpanish },
    } }];
  }
  override getControlValue(key: string): unknown { return key === 'languagePreference' ? this.host.languagePreference : undefined; }
  refreshLanguage(): void {
    // Refresh both the cached search definitions and the visible page.
    this.update();
  }
  override async setControlValue(key: string, value: unknown): Promise<void> {
    if (key !== 'languagePreference' || !validLanguagePreference(value)) return;
    try { await this.host.setLanguagePreference(value); }
    catch (error) { console.error('[Mneme]', error); new Notice(this.host.i18n.strings.settingsLanguageSaveError); this.update(); }
  }
}
