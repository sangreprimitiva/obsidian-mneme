import { Modal,type App } from 'obsidian';
import type { NoteIdentity } from '../domain/types';
import type { I18n } from '../i18n/i18n';
import { el } from './dom';
export class MnemeDeleteModal extends Modal {
  settled = false; result: Promise<boolean>; private resolveResult!: (value: boolean) => void;
  constructor(app: App, readonly note: NoteIdentity, readonly step: number, readonly i18n: I18n) {
    super(app); this.settled = false;
    this.result = new Promise(resolve => { this.resolveResult = resolve; });
  }
  refreshLanguage(): void { if (!this.settled) this.onOpen(); }
  onOpen() {
    const t = this.i18n.strings;
    const final = this.step === 2;
    const title = final ? t.deleteConfirmTitle : t.deleteTitle;
    this.setTitle(title); this.modalEl.classList.add('mneme-delete-modal');
    this.modalEl.setAttribute('aria-label', title);
    this.contentEl.replaceChildren();
    const description = el('p', '', final
      ? t.deleteFinalDescription
      : t.deleteFirstDescription, this.contentEl);
    description.id = `mneme-delete-description-${this.step}`;
    this.modalEl.setAttribute('aria-describedby', description.id);
    const identity = el('div', 'mneme-delete-identity', undefined, this.contentEl);
    el('strong', '', this.note.title || t.untitled, identity);
    el('code', 'mneme-delete-filename', this.note.path, identity);
    const actions = el('div', 'mneme-delete-actions', undefined, this.contentEl);
    const cancel = el('button', '', t.cancel, actions); cancel.type = 'button'; cancel.addEventListener('click', () => this.cancel());
    const confirm = el('button', final ? 'mod-warning mneme-delete-danger' : 'mod-cta', final ? t.deleteNote : t.continue, actions);
    confirm.type = 'button'; confirm.addEventListener('click', () => this.answer(true));
    // The safe action is first in tab order and receives focus on each new step.
    cancel.focus();
  }
  answer(value: boolean) {
    if (this.settled) return;
    this.settled = true; this.resolveResult(Boolean(value)); this.close();
  }
  cancel() { this.answer(false); }
  onClose() { if (!this.settled) { this.settled = true; this.resolveResult(false); } }
}
