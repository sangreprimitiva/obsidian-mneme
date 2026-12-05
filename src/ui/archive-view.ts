import { ItemView,Platform,setIcon,type WorkspaceLeaf } from 'obsidian';
import type { MnemeController } from '../core/controller';
import { NAV,calendarCells,dayKey,matchesNote,pad } from '../domain/notes';
import type { CalendarMode } from '../domain/types';
import { appendLogo,el,iconButton } from './dom';
export class MnemeArchive extends ItemView {
  query = ''; filter = ''; mode: CalendarMode = 'day'; year = new Date().getFullYear(); month = new Date().getMonth();
  searchInput!: HTMLInputElement; calendarEl!: HTMLElement; listHeading!: HTMLElement; listEl!: HTMLElement; announcement!: HTMLElement; syncButton!: HTMLButtonElement; syncLabel!: HTMLElement;
  constructor(leaf: WorkspaceLeaf, readonly plugin: MnemeController) { super(leaf); this.query = ''; this.filter = ''; this.mode = 'day'; this.year = new Date().getFullYear(); this.month = new Date().getMonth(); }
  getViewType() { return NAV; }
  getDisplayText() { return this.plugin.i18n.strings.archiveTitle; }
  getIcon() { return 'notebook-pen'; }
  async onOpen() { this.build(); this.refresh(); }
  async onClose() { this.plugin.archiveViews.delete(this); }
  build() {
    const t = this.plugin.i18n.strings;
    this.plugin.archiveViews.add(this);
    this.containerEl.classList.add('mneme-archive-view');
    this.contentEl.replaceChildren(); this.contentEl.classList.add('mneme-archive');
    const brand = el('header', 'mneme-brand', undefined, this.contentEl);
    appendLogo(brand, this.app.vault, 'mneme-brand-logo', true, t.logoAlt);
    const lettering = el('div', 'mneme-brand-text', undefined, brand);
    el('div', 'mneme-wordmark', 'mneme', lettering);
    const top = el('div', 'mneme-archive-controls', undefined, this.contentEl);
    const add = el('button', 'mneme-new', undefined, top); add.type = 'button';
    setIcon(el('span', 'mneme-new-icon', undefined, add), 'plus'); el('span', '', t.newThought, add);
    add.setAttribute('aria-label', this.plugin.i18n.format('newThoughtShortcut', { shortcut: Platform.isMacOS || Platform.isIosApp ? '⌘' : 'Ctrl' })); add.addEventListener('click', () => { void this.plugin.newNote(); });
    const searchWrap = el('div', 'mneme-search', undefined, top); setIcon(el('span', 'mneme-search-icon', undefined, searchWrap), 'search');
    this.searchInput = el('input', 'mneme-search-input', undefined, searchWrap); this.searchInput.type = 'search'; this.searchInput.value = this.query; this.searchInput.placeholder = t.searchPlaceholder; this.searchInput.setAttribute('aria-label', t.searchLabel);
    this.searchInput.addEventListener('input', () => { this.query = this.searchInput.value; this.renderList(); });
    this.searchInput.addEventListener('keydown', event => { if (event.key === 'Escape') { this.searchInput.value = ''; this.query = ''; this.renderList(); event.stopPropagation(); } });
    this.calendarEl = el('section', 'mneme-calendar', undefined, top); this.calendarEl.setAttribute('aria-label', t.calendarLabel);
    this.listHeading = el('div', 'mneme-list-heading', undefined, this.contentEl);
    this.listEl = el('div', 'mneme-notes', undefined, this.contentEl); this.listEl.setAttribute('aria-label', t.notesNewestFirst);
    this.announcement = el('div', 'mneme-sr-only', undefined, this.contentEl); this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite');
    const footer = el('footer', 'mneme-footer', undefined, this.contentEl);
    this.syncButton = el('button', 'mneme-sync', undefined, footer); this.syncButton.type = 'button'; this.syncButton.setAttribute('data-tooltip-position', 'top');
    el('span', 'mneme-sync-dot', '', this.syncButton); this.syncLabel = el('span', '', t.savedLocally, this.syncButton);
    this.syncButton.addEventListener('click', () => this.plugin.openSync());
    iconButton(footer, 'settings-2', t.options, event => this.plugin.optionsMenu(event)).setAttribute('data-tooltip-position', 'top');
    this.renderCalendar();
  }
  refreshLanguage(): void {
    const previous = this.searchInput;
    const active = this.contentEl.ownerDocument.activeElement as HTMLElement | null;
    const focused = previous === active;
    const calendarKey = active?.dataset.calendarKey;
    const notePath = active?.dataset.notePath;
    const start = previous?.selectionStart ?? 0, end = previous?.selectionEnd ?? start;
    const direction = previous?.selectionDirection ?? 'none';
    const scroll = this.listEl?.scrollTop ?? 0;
    this.build(); this.refresh(); this.listEl.scrollTop = scroll;
    if (focused) { this.searchInput.focus(); this.searchInput.setSelectionRange(start, end, direction); }
    else if (calendarKey) this.calendarEl.querySelector<HTMLButtonElement>(`[data-calendar-key="${calendarKey}"]`)?.focus();
    else if (notePath) this.listEl.querySelector<HTMLButtonElement>(`[data-note-path="${notePath}"]`)?.focus();
  }
  refresh() { if (!this.listEl) return; this.renderCalendar(); this.renderList(); this.refreshStatus(); }
  refreshStatus() {
    const t = this.plugin.i18n.strings;
    const sync = this.plugin.syncPlugin();
    const conflicts = sync?.state?.conflicts?.length;
    const error = sync?.state?.lastError;
    const configured = sync?.hasToken?.();
    const busy = sync?.busy;
    this.syncButton.classList.toggle('is-warning', Boolean(conflicts || error || !configured));
    this.syncButton.classList.toggle('is-busy', Boolean(busy));
    const connected = sync?.settings?.autoSync === false ? t.syncPaused : sync?.settings?.autoSync === true ? t.syncAutomatic : t.syncConnected;
    const status = busy ? t.syncBusy : conflicts ? t.syncReview : error ? t.syncPending : configured ? connected : t.syncConnect;
    this.syncLabel.textContent = status;
    this.syncButton.setAttribute('aria-label', error ? `${status}: ${error}` : configured || busy || conflicts ? status : t.syncConfigure);
  }
  renderCalendar() {
    const t = this.plugin.i18n.strings;
    const focused = this.calendarEl?.contains(this.contentEl.ownerDocument.activeElement) ? (this.contentEl.ownerDocument.activeElement as HTMLElement | null)?.dataset.calendarKey : null;
    this.calendarEl.replaceChildren();
    const bar = el('div', 'mneme-calendar-bar', undefined, this.calendarEl);
    const label = el('button', 'mneme-period', this.mode === 'day' ? this.plugin.i18n.dateLabel(`${this.year}-${pad(this.month + 1)}`) : this.mode === 'month' ? String(this.year) : `${this.year - 5} — ${this.year + 6}`, bar);
    label.type = 'button'; label.setAttribute('aria-label', this.mode === 'day' ? t.calendarViewMonths : t.calendarViewYears); label.addEventListener('click', () => { this.mode = this.mode === 'day' ? 'month' : 'year'; this.renderCalendar(); });
    const arrows = el('div', 'mneme-calendar-arrows', undefined, bar);
    iconButton(arrows, 'chevron-left', t.periodPrevious, () => this.shiftCalendar(-1));
    iconButton(arrows, 'chevron-right', t.periodNext, () => this.shiftCalendar(1));
    const modes = el('div', 'mneme-calendar-modes', undefined, this.calendarEl); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', t.calendarScale);
    for (const [mode, text] of [['day', t.day], ['month', t.month], ['year', t.year]] as const) {
      const button = el('button', `mneme-scale${mode === this.mode ? ' is-active' : ''}`, text, modes); button.type = 'button'; button.setAttribute('aria-pressed', String(mode === this.mode));
      button.addEventListener('click', () => { this.mode = mode; this.renderCalendar(); });
    }
    const entries = this.plugin.entries();
    const days = new Set(entries.map(note => note.date.key)); const months = new Set(entries.map(note => note.date.monthKey)); const years = new Set(entries.map(note => note.date.yearKey));
    const grid = el('div', `mneme-calendar-grid is-${this.mode}`, undefined, this.calendarEl);
    const today = dayKey(new Date());
    const addCell = (text: string | number, key: string, hasNotes: boolean, todayCell: boolean, action: () => void) => {
      const cell = el('button', `mneme-calendar-cell${hasNotes ? ' has-notes' : ''}${this.filter === key ? ' is-selected' : ''}${todayCell ? ' is-today' : ''}`, String(text), grid);
      cell.type = 'button'; cell.dataset.calendarKey = key; cell.setAttribute('aria-pressed', String(this.filter === key));
      cell.setAttribute('aria-label', `${this.plugin.i18n.dateLabel(key)}, ${(hasNotes ? t.withThoughts : t.withoutThoughts).toLocaleLowerCase(this.plugin.i18n.locale)}`);
      if (todayCell) cell.setAttribute('aria-current', 'date'); cell.addEventListener('click', action);
      return cell;
    };
    if (this.mode === 'day') {
      for (const name of this.plugin.i18n.weekdayLetters()) el('span', 'mneme-weekday', name, grid).setAttribute('aria-hidden', 'true');
      for (const day of calendarCells(this.year, this.month)) {
        if (!day) { el('span', 'mneme-calendar-spacer', '', grid); continue; }
        const key = `${this.year}-${pad(this.month + 1)}-${pad(day)}`;
        addCell(day, key, days.has(key), key === today, () => this.setFilter(this.filter === key ? '' : key));
      }
    } else if (this.mode === 'month') {
      Array.from({ length: 12 }, (_, month) => month).forEach(month => { const name = this.plugin.i18n.monthName(month, true); const key = `${this.year}-${pad(month + 1)}`; addCell(name, key, months.has(key), key === today.slice(0, 7), () => { this.month = month; this.setFilter(key); this.mode = 'day'; this.renderCalendar(); }); });
    } else {
      for (let year = this.year - 5; year <= this.year + 6; year++) {
        if (year < 1000 || year > 9999) continue;
        const key = String(year); addCell(year, key, years.has(key), key === today.slice(0, 4), () => { this.year = year; this.setFilter(key); this.mode = 'month'; this.renderCalendar(); });
      }
    }
    grid.addEventListener('keydown', event => {
      const cells = [...grid.querySelectorAll('button')]; const index = cells.findIndex(cell => cell === this.contentEl.ownerDocument.activeElement);
      if (index < 0) return;
      const columns = this.mode === 'day' ? 7 : 3;
      const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
      const move = moves[event.key];
      if (move !== undefined) { event.preventDefault(); cells[Math.max(0, Math.min(cells.length - 1, index + move))]?.focus(); }
    });
    const calendarFoot = el('div', 'mneme-calendar-foot', undefined, this.calendarEl);
    const legend = el('span', 'mneme-calendar-legend', undefined, calendarFoot); el('i', '', '', legend); el('span', '', t.withThoughts, legend);
    const now = el('button', 'mneme-text-button', t.today, calendarFoot); now.type = 'button'; now.addEventListener('click', () => { const d = new Date(); this.year = d.getFullYear(); this.month = d.getMonth(); this.mode = 'day'; this.setFilter(dayKey(d)); });
    if (focused) this.calendarEl.querySelector<HTMLElement>(`[data-calendar-key="${focused}"]`)?.focus();
  }
  shiftCalendar(direction: number) {
    if (this.mode === 'day') { const d = new Date(this.year, this.month + direction, 1, 12); this.year = d.getFullYear(); this.month = d.getMonth(); }
    else this.year = Math.max(1005, Math.min(9993, this.year + direction * (this.mode === 'year' ? 12 : 1)));
    this.renderCalendar();
  }
  setFilter(key: string) { this.filter = key; this.renderCalendar(); this.renderList(); }
  filterLabel() {
    return this.filter ? this.plugin.i18n.dateLabel(this.filter) : this.plugin.i18n.strings.allThoughts;
  }
  renderList() {
    const t = this.plugin.i18n.strings;
    const scroll = this.listEl.scrollTop;
    this.listHeading.replaceChildren(); el('span', 'mneme-list-label', this.filterLabel(), this.listHeading);
    if (this.filter) { const clear = el('button', 'mneme-text-button', t.showAll, this.listHeading); clear.type = 'button'; clear.addEventListener('click', () => this.setFilter('')); }
    this.listEl.replaceChildren();
    const notes = this.plugin.entries().filter(note => matchesNote(note, this.query, this.filter));
    this.announcement.textContent = this.plugin.i18n.countLabel(notes.length, Boolean(this.query));
    if (!notes.length) {
      const empty = el('div', 'mneme-list-empty', undefined, this.listEl); setIcon(el('span', 'mneme-list-empty-icon', undefined, empty), this.query ? 'search' : 'notebook');
      el('p', '', this.plugin.notes.size ? t.emptyNoMatches : t.emptyStart, empty);
      el('span', '', this.query ? t.emptySearchHint : this.filter ? t.emptyPeriodHint : t.emptyArchiveHint, empty);
      if (this.query || this.filter) { const reset = el('button', 'mneme-text-button', t.clearFilters, empty); reset.type = 'button'; reset.addEventListener('click', () => { this.query = ''; this.searchInput.value = ''; this.setFilter(''); }); }
      return;
    }
    let previousGroup = '';
    for (const note of notes) {
      const group = note.date.monthKey;
      if (group !== previousGroup) { el('h3', 'mneme-month-divider', this.plugin.i18n.dateLabel(note.date.monthKey), this.listEl); previousGroup = group; }
      const card = el('button', `mneme-card${note.path === this.plugin.activePath ? ' is-active' : ''}`, undefined, this.listEl); card.type = 'button'; card.dataset.notePath = note.path;
      card.setAttribute('aria-label', `${this.plugin.displayTitle(note)}. ${this.plugin.i18n.longDate(note.date)}, ${pad(note.date.hour)}:${pad(note.date.minute)}`);
      if (note.path === this.plugin.activePath) card.setAttribute('aria-current', 'true');
      const date = el('span', 'mneme-card-date', undefined, card); el('span', '', this.plugin.i18n.dateLabel(note.date.key), date); el('span', 'mneme-card-time', `${pad(note.date.hour)}:${pad(note.date.minute)}`, date);
      const content = el('span', 'mneme-card-content', undefined, card); const words = el('span', 'mneme-card-words', undefined, content);
      el('span', 'mneme-card-title', this.plugin.displayTitle(note), words); if (note.snippet) el('span', 'mneme-card-snippet', note.snippet, words);
      if (note.image) {
        const src = (note.images || [note.image]).map(target => this.plugin.imageUrl(target, note.path)).find(Boolean);
        if (src) { const image = el('img', 'mneme-card-image', undefined, content); image.alt = ''; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer'; image.src = src; image.addEventListener('error', () => image.remove(), { once: true }); }
      }
      if (note.tags.length) { const tags = el('span', 'mneme-card-tags', undefined, card); for (const tag of note.tags.slice(0, 3)) el('span', '', tag, tags); }
      card.addEventListener('click', () => { void this.plugin.openNote(note.path); });
      card.addEventListener('contextmenu', event => { event.preventDefault(); this.plugin.noteMenu(note, event); });
    }
    this.listEl.scrollTop = scroll;
  }
  selectActive() { this.listEl?.querySelectorAll<HTMLButtonElement>('.mneme-card').forEach(card => { const selected = card.dataset.notePath === this.plugin.activePath; card.classList.toggle('is-active', selected); if (selected) card.setAttribute('aria-current', 'true'); else card.removeAttribute('aria-current'); }); }
}
