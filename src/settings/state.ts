import { validLanguagePreference, type LanguagePreference } from '../i18n/i18n';

export interface StoredState { lastPath: string; languagePreference: LanguagePreference; }
export function readStoredState(value: unknown): StoredState {
  if (!value || typeof value !== 'object') return { lastPath: '', languagePreference: 'auto' };
  return {
    lastPath: 'lastPath' in value && typeof value.lastPath === 'string' ? value.lastPath : '',
    languagePreference: 'languagePreference' in value && validLanguagePreference(value.languagePreference) ? value.languagePreference : 'auto',
  };
}
