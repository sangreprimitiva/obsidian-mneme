import { Menu,Notice,TFile } from 'obsidian';
import type { NoteIdentity } from '../domain/types';
import { setShell } from '../runtime/documents';
import { appInternals,syncIntegration } from '../runtime/obsidian-adapter';
import type { MnemeController } from './controller';

export class NavigationController {
  constructor(readonly host: MnemeController) {}
  imageUrl(target: string, sourcePath: string): string {
    if (/^https?:\/\//i.test(target)) return target;
    if (/^(?:[a-z][a-z\d+.-]*:|\/\/)/i.test(target)) return '';
    let decoded; try { decoded = decodeURIComponent(target.split('#')[0] ?? ''); } catch { decoded = target; }
    const file = this.host.app.metadataCache.getFirstLinkpathDest(decoded, sourcePath);
    if (!(file instanceof TFile) || !/\.(?:avif|gif|jpe?g|png|svg|webp|bmp)$/i.test(file.path)) return '';
    return this.host.app.vault.getResourcePath(file);
  }
  syncPlugin() { return syncIntegration(this.host.app); }
  openSync(): void { const sync = this.host.syncPlugin(); if (sync?.hasToken?.() && sync?.openStatus) sync.openStatus(); else { appInternals(this.host.app).setting.open(); appInternals(this.host.app).setting.openTabById('github-app-sync'); } }
  optionsMenu(event: MouseEvent): void {
    const menu = new Menu();
    menu.addItem(item => item.setTitle(this.host.i18n.strings.syncMenu).setIcon('refresh-cw').onClick(() => this.host.openSync()));
    menu.addItem(item => item.setTitle(this.host.i18n.strings.settingsLanguage).setIcon('languages').onClick(() => { appInternals(this.host.app).setting.open(); appInternals(this.host.app).setting.openTabById('mneme'); }));
    menu.addItem(item => item.setTitle(this.host.i18n.strings.obsidianSettings).setIcon('settings').onClick(() => appInternals(this.host.app).setting.open()));
    menu.addSeparator();
    menu.addItem(item => item.setTitle(this.host.i18n.strings.showObsidianInterface).setIcon('panels-top-left').onClick(() => { this.host.shellEnabled = false; setShell(this.host.app.workspace, false); }));
    menu.showAtMouseEvent(event);
  }
  noteMenu(note: NoteIdentity, event: MouseEvent): void {
    const file = this.host.app.vault.getAbstractFileByPath(note.path); if (!(file instanceof TFile)) return;
    const menu = new Menu();
    menu.addItem(item => item.setTitle(this.host.i18n.strings.copyText).setIcon('copy').onClick(async () => { try { await navigator.clipboard.writeText(await this.host.app.vault.read(file)); new Notice(this.host.i18n.strings.copiedText); } catch { new Notice(this.host.i18n.strings.copyError); } }));
    menu.addItem(item => item.setTitle(this.host.i18n.strings.openInObsidian).setIcon('file-text').onClick(async () => { await this.host.openNote(file.path); this.host.shellEnabled = false; setShell(this.host.app.workspace, false); }));
    menu.addSeparator();
    menu.addItem(item => item.setTitle(this.host.i18n.strings.deleteNote).setIcon('trash-2').onClick(() => this.host.requestDelete({ path: file.path, title: note.title })));
    menu.showAtMouseEvent(event);
  }
}

