import { ItemView,Platform,setIcon,type WorkspaceLeaf } from 'obsidian';
import type { MnemeController } from '../core/controller';
import { EMPTY } from '../domain/notes';
import { appendLogo,el,iconButton } from './dom';
export class MnemeBlank extends ItemView {
  constructor(leaf: WorkspaceLeaf, readonly plugin: MnemeController) { super(leaf); }
  getViewType() { return EMPTY; }
  getDisplayText() { return 'Mneme'; }
  getIcon() { return 'notebook-pen'; }
  refreshLanguage(): void { void this.onOpen(); }
  async onOpen() {
    const t = this.plugin.i18n.strings;
    this.contentEl.replaceChildren(); this.containerEl.classList.add('mneme-blank-view');
    const top = el('div', 'mneme-blank-top', undefined, this.contentEl); iconButton(top, 'panel-left', t.sidebarToggle, () => this.plugin.toggleSidebar()); el('span', '', t.personalArchive, top);
    const content = el('div', 'mneme-blank-content', undefined, this.contentEl);
    const motif = el('div', 'mneme-motif', undefined, content);
    appendLogo(motif, this.app.vault, '', false, t.logoAlt);
    el('h1', '', t.blankHeading, content);
    const add = el('button', 'mneme-new mneme-blank-new', undefined, content); add.type = 'button'; setIcon(el('span', '', undefined, add), 'plus'); el('span', '', t.writeThought, add); add.addEventListener('click', () => { void this.plugin.newNote(); });
    el('p', 'mneme-blank-shortcut', this.plugin.i18n.format('blankShortcut', { shortcut: Platform.isMacOS || Platform.isIosApp ? '⌘' : 'Ctrl' }), content);
    const foot = el('div', 'mneme-blank-foot', undefined, this.contentEl); el('span', '', t.blankFooter, foot); el('span', 'mneme-foot-number', '01 / ∞', foot);
  }
}
