import type { NoteDate } from '../domain/types';
import { messages, type Language, type Messages } from './catalog';

export type LanguagePreference = 'auto' | Language;
export interface SystemLanguage { readonly language?: string; readonly languages?: readonly string[]; }
export const validLanguagePreference = (value: unknown): value is LanguagePreference => value === 'auto' || value === 'en' || value === 'es';

export function detectSystemLanguage(system: SystemLanguage = {}): Language {
  const primary = (system.language || system.languages?.[0] || '').trim().toLowerCase();
  return primary === 'es' || primary.startsWith('es-') ? 'es' : 'en';
}

export function resolveLanguage(preference: LanguagePreference, system: SystemLanguage): Language {
  return preference === 'auto' ? detectSystemLanguage(system) : preference;
}

const systemLanguage = (): SystemLanguage => typeof navigator === 'undefined' ? {} : navigator;
const civilDate = (year: number, month: number, day = 1): Date => new Date(Date.UTC(year, month - 1, day, 12));

export class I18n {
  constructor(public preference: LanguagePreference = 'auto', private readonly system: () => SystemLanguage = systemLanguage) {}
  get language(): Language { return resolveLanguage(this.preference, this.system()); }
  get locale(): string { return this.language === 'es' ? 'es-AR' : 'en-US'; }
  get strings(): Messages { return messages[this.language]; }
  setPreference(preference: LanguagePreference): void { this.preference = preference; }
  format(key: keyof Messages, values: Readonly<Record<string, string | number>>): string {
    return this.strings[key].replace(/\{(\w+)\}/g, (_match: string, name: string) => String(values[name] ?? `{${name}}`));
  }
  longDate(date: NoteDate): string {
    return new Intl.DateTimeFormat(this.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(civilDate(date.year, date.month, date.day));
  }
  monthName(index: number, short = false): string {
    return new Intl.DateTimeFormat(this.locale, { month: short ? 'short' : 'long', timeZone: 'UTC' }).format(civilDate(2000, index + 1));
  }
  weekdayLetters(): string[] {
    const format = new Intl.DateTimeFormat(this.locale, { weekday: 'narrow', timeZone: 'UTC' });
    return Array.from({ length: 7 }, (_, index) => format.format(civilDate(2024, 1, index + 1)));
  }
  dateLabel(key: string): string {
    if (key.length === 4) return key;
    const [year = 2000, month = 1, day = 1] = key.split('-').map(Number);
    return new Intl.DateTimeFormat(this.locale, { month: 'long', year: 'numeric', ...(key.length === 10 ? { day: 'numeric' as const } : {}), timeZone: 'UTC' }).format(civilDate(year, month, day));
  }
  countLabel(count: number, searching: boolean): string {
    return `${count} ${count === 1 ? this.strings.thoughtSingular : this.strings.thoughtPlural}${searching ? this.strings.searchSuffix : ''}`;
  }
}
