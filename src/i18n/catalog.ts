export type Language = 'en' | 'es';

/** Every plugin-owned message is required in both catalogs. */
export interface Messages {
  migrationDeferred: string;
  archiveTitle: string;
  archiveControls: string;
  newThought: string;
  newThoughtShortcut: string;
  searchPlaceholder: string;
  searchLabel: string;
  calendarLabel: string;
  notesNewestFirst: string;
  savedLocally: string;
  options: string;
  syncBusy: string;
  syncReview: string;
  syncPending: string;
  syncConnected: string;
  syncConnect: string;
  syncConfigure: string;
  syncPaused: string;
  syncAutomatic: string;
  syncError: string;
  calendarViewMonths: string;
  calendarViewYears: string;
  periodPrevious: string;
  periodNext: string;
  calendarScale: string;
  day: string;
  month: string;
  year: string;
  withThoughts: string;
  withoutThoughts: string;
  today: string;
  allThoughts: string;
  showAll: string;
  thoughtSingular: string;
  thoughtPlural: string;
  searchSuffix: string;
  emptyNoMatches: string;
  emptyStart: string;
  emptySearchHint: string;
  emptyPeriodHint: string;
  emptyArchiveHint: string;
  clearFilters: string;
  sidebarToggle: string;
  personalArchive: string;
  blankHeading: string;
  writeThought: string;
  blankShortcut: string;
  blankFooter: string;
  logoAlt: string;
  untitled: string;
  deleteTitle: string;
  deleteConfirmTitle: string;
  deleteFirstDescription: string;
  deleteFinalDescription: string;
  cancel: string;
  continue: string;
  deleteNote: string;
  modeLabel: string;
  readNote: string;
  editNote: string;
  noteOptions: string;
  save: string;
  saving: string;
  saveAndRead: string;
  commandNewThought: string;
  commandSearchThoughts: string;
  commandOpenArchive: string;
  commandToggleInterface: string;
  syncMenu: string;
  switchVault: string;
  obsidianSettings: string;
  copyText: string;
  copiedText: string;
  copyError: string;
  openInObsidian: string;
  errorNewThought: string;
  errorOpenThought: string;
  errorModeChange: string;
  errorEditMode: string;
  errorReadingMode: string;
  errorPreviousSave: string;
  errorNativeSaveMissing: string;
  errorNewChanges: string;
  errorSaveFailed: string;
  errorDeleteChangedOrSaving: string;
  errorDeleteChanged: string;
  errorDeleteFailed: string;
  deletedLocally: string;
  errorTransitionTimeout: string;
  settingsLanguage: string;
  settingsLanguageDescription: string;
  languageAuto: string;
  languageEnglish: string;
  languageSpanish: string;
  settingsLanguageSaveError: string;
}

export const messages: Record<Language, Messages> = {
  en: {
    migrationDeferred: 'Some existing thoughts could not be organized safely. They remain visible in their original locations. Check for unsaved edits, existing destination files, or write permissions, then reopen the vault.',
    archiveTitle: 'Mneme · thoughts',
    archiveControls: 'Thought controls',
    newThought: 'New thought',
    newThoughtShortcut: 'New thought · {shortcut} + N',
    searchPlaceholder: 'Search words or #tags',
    searchLabel: 'Search thoughts by text or tags',
    calendarLabel: 'Thought calendar',
    notesNewestFirst: 'Thoughts, newest to oldest',
    savedLocally: 'Saved on this device',
    options: 'Mneme options',
    syncBusy: 'Synchronizing with GitHub',
    syncReview: 'Review synchronization',
    syncPending: 'Synchronization pending',
    syncConnected: 'GitHub synchronization',
    syncConnect: 'Connect to GitHub',
    syncConfigure: 'Configure repository synchronization',
    syncPaused: 'Synchronization paused',
    syncAutomatic: 'Automatic synchronization',
    syncError: 'Synchronization error',
    calendarViewMonths: 'View months',
    calendarViewYears: 'View years',
    periodPrevious: 'Previous period',
    periodNext: 'Next period',
    calendarScale: 'Calendar scale',
    day: 'Day',
    month: 'Month',
    year: 'Year',
    withThoughts: 'With thoughts',
    withoutThoughts: 'Without thoughts',
    today: 'Today',
    allThoughts: 'All thoughts',
    showAll: 'Show all',
    thoughtSingular: 'thought',
    thoughtPlural: 'thoughts',
    searchSuffix: ' in search results',
    emptyNoMatches: 'No thoughts here.',
    emptyStart: 'Your archive starts with an idea.',
    emptySearchHint: 'Try other words or #tags.',
    emptyPeriodHint: 'Choose another period or browse the whole archive.',
    emptyArchiveHint: 'What you write will appear here.',
    clearFilters: 'Clear filters',
    sidebarToggle: 'Show or hide thoughts',
    personalArchive: 'A PERSONAL ARCHIVE',
    blankHeading: "What's on\nyour mind.",
    writeThought: 'Write a thought',
    blankShortcut: '{shortcut} + N · when an idea arrives',
    blankFooter: 'Loose words. Time kept.',
    logoAlt: 'Mneme: a brain in profile with an idea in red',
    untitled: 'Untitled',
    deleteTitle: 'Delete note',
    deleteConfirmTitle: 'Confirm deletion',
    deleteFirstDescription: 'You are about to delete this note. Check that it is the right one before continuing.',
    deleteFinalDescription: "The note will be removed using Obsidian's file deletion preference. Its deletion will also synchronize with GitHub.",
    cancel: 'Cancel',
    continue: 'Continue',
    deleteNote: 'Delete note',
    modeLabel: 'Note mode',
    readNote: 'Read note',
    editNote: 'Edit note',
    noteOptions: 'Thought options',
    save: 'Save',
    saving: 'Saving…',
    saveAndRead: 'Save note and switch to reading',
    commandNewThought: 'New thought',
    commandSearchThoughts: 'Search thoughts',
    commandOpenArchive: 'Open thought archive',
    commandToggleInterface: 'Show or hide the standard Obsidian interface',
    syncMenu: 'GitHub synchronization',
    switchVault: 'Switch vault',
    obsidianSettings: 'Obsidian settings',
    copyText: 'Copy text',
    copiedText: 'Thought copied.',
    copyError: 'Could not copy the text.',
    openInObsidian: 'Open in the Obsidian interface',
    errorNewThought: 'Could not create the thought. Check that the folder allows writing.',
    errorOpenThought: 'Could not open the thought.',
    errorModeChange: 'Could not change the note mode.',
    errorEditMode: 'Editing mode was not applied.',
    errorReadingMode: 'Reading mode was not applied.',
    errorPreviousSave: 'The previous save has not finished yet.',
    errorNativeSaveMissing: 'Native Obsidian saving is not available.',
    errorNewChanges: 'There are new changes. Save again to switch to reading.',
    errorSaveFailed: 'Could not complete saving. The note remains editable; try again.',
    errorDeleteChangedOrSaving: 'The note changed or is still saving. Start deletion again.',
    errorDeleteChanged: 'The note changed while you were confirming. Start deletion again.',
    errorDeleteFailed: 'Could not delete the note. The file is preserved if deletion has not already completed.',
    deletedLocally: 'Note deleted.',
    errorTransitionTimeout: 'The note transition did not finish in time.',
    settingsLanguage: 'Language',
    settingsLanguageDescription: "Choose the interface language. Automatic uses your system's primary language.",
    languageAuto: 'Automatic (system)',
    languageEnglish: 'English',
    languageSpanish: 'Español',
    settingsLanguageSaveError: 'Could not save the language preference. Try again.',
  },
  es: {
    migrationDeferred: 'No se pudieron organizar algunos pensamientos de forma segura. Siguen visibles en su ubicación original. Revisá si hay cambios sin guardar, archivos de destino existentes o permisos de escritura y volvé a abrir el vault.',
    archiveTitle: 'Mneme · pensamientos',
    archiveControls: 'Controles de pensamientos',
    newThought: 'Nuevo pensamiento',
    newThoughtShortcut: 'Nuevo pensamiento · {shortcut} + N',
    searchPlaceholder: 'Buscar palabras o #tags',
    searchLabel: 'Buscar en pensamientos por texto o etiquetas',
    calendarLabel: 'Calendario de pensamientos',
    notesNewestFirst: 'Pensamientos, del más reciente al más antiguo',
    savedLocally: 'Guardado en este dispositivo',
    options: 'Opciones de Mneme',
    syncBusy: 'Sincronizando con GitHub',
    syncReview: 'Revisar sincronización',
    syncPending: 'Sincronización pendiente',
    syncConnected: 'Sincronización con GitHub',
    syncConnect: 'Conectar con GitHub',
    syncConfigure: 'Configurar la sincronización con el repositorio',
    syncPaused: 'Sincronización pausada',
    syncAutomatic: 'Sincronización automática',
    syncError: 'Error de sincronización',
    calendarViewMonths: 'Ver meses',
    calendarViewYears: 'Ver años',
    periodPrevious: 'Período anterior',
    periodNext: 'Período siguiente',
    calendarScale: 'Escala del calendario',
    day: 'Día',
    month: 'Mes',
    year: 'Año',
    withThoughts: 'Con pensamientos',
    withoutThoughts: 'Sin pensamientos',
    today: 'Hoy',
    allThoughts: 'Todos los pensamientos',
    showAll: 'Ver todas',
    thoughtSingular: 'pensamiento',
    thoughtPlural: 'pensamientos',
    searchSuffix: ' en la búsqueda',
    emptyNoMatches: 'No hay pensamientos por acá.',
    emptyStart: 'Tu archivo empieza con una idea.',
    emptySearchHint: 'Probá con otras palabras o con #tags.',
    emptyPeriodHint: 'Elegí otro período o mirá el archivo completo.',
    emptyArchiveHint: 'Lo que escribas aparecerá aquí.',
    clearFilters: 'Limpiar filtros',
    sidebarToggle: 'Mostrar u ocultar pensamientos',
    personalArchive: 'UN ARCHIVO PERSONAL',
    blankHeading: 'Lo que pasa\npor tu cabeza.',
    writeThought: 'Escribir un pensamiento',
    blankShortcut: '{shortcut} + N · cuando aparezca una idea',
    blankFooter: 'Palabras sueltas. Tiempo guardado.',
    logoAlt: 'Mneme: un cerebro de perfil con una idea en rojo',
    untitled: 'Sin título',
    deleteTitle: 'Eliminar nota',
    deleteConfirmTitle: 'Confirmar eliminación',
    deleteFirstDescription: 'Vas a eliminar esta nota. Revisá que sea la correcta antes de continuar.',
    deleteFinalDescription: 'La nota se eliminará según tu preferencia de eliminación de archivos de Obsidian. Su eliminación también se sincronizará con GitHub.',
    cancel: 'Cancelar',
    continue: 'Continuar',
    deleteNote: 'Eliminar nota',
    modeLabel: 'Modo de la nota',
    readNote: 'Leer nota',
    editNote: 'Editar nota',
    noteOptions: 'Opciones del pensamiento',
    save: 'Guardar',
    saving: 'Guardando…',
    saveAndRead: 'Guardar nota y pasar a lectura',
    commandNewThought: 'Nuevo pensamiento',
    commandSearchThoughts: 'Buscar pensamientos',
    commandOpenArchive: 'Abrir archivo de pensamientos',
    commandToggleInterface: 'Mostrar u ocultar la interfaz normal de Obsidian',
    syncMenu: 'Sincronización con GitHub',
    switchVault: 'Cambiar de vault',
    obsidianSettings: 'Ajustes de Obsidian',
    copyText: 'Copiar texto',
    copiedText: 'Pensamiento copiado.',
    copyError: 'No se pudo copiar el texto.',
    openInObsidian: 'Abrir en interfaz de Obsidian',
    errorNewThought: 'No se pudo crear el pensamiento. Revisá que la carpeta permita escribir.',
    errorOpenThought: 'No se pudo abrir el pensamiento.',
    errorModeChange: 'No se pudo cambiar el modo de la nota.',
    errorEditMode: 'No se aplicó el modo de edición.',
    errorReadingMode: 'No se aplicó el modo de lectura.',
    errorPreviousSave: 'El guardado anterior todavía no terminó.',
    errorNativeSaveMissing: 'No está disponible el guardado nativo de Obsidian.',
    errorNewChanges: 'Hay cambios nuevos. Guardá otra vez para pasar a lectura.',
    errorSaveFailed: 'No se pudo completar el guardado. La nota sigue en edición; probá de nuevo.',
    errorDeleteChangedOrSaving: 'La nota cambió o todavía se está guardando. Volvé a iniciar la eliminación.',
    errorDeleteChanged: 'La nota cambió mientras confirmabas. Volvé a iniciar la eliminación.',
    errorDeleteFailed: 'No se pudo eliminar la nota. El archivo se conserva si la eliminación no llegó a completarse.',
    deletedLocally: 'Nota eliminada.',
    errorTransitionTimeout: 'La transición de la nota no terminó a tiempo.',
    settingsLanguage: 'Idioma',
    settingsLanguageDescription: 'Elegí el idioma de la interfaz. Automático usa el idioma principal del sistema.',
    languageAuto: 'Automático (sistema)',
    languageEnglish: 'English',
    languageSpanish: 'Español',
    settingsLanguageSaveError: 'No se pudo guardar la preferencia de idioma. Probá de nuevo.',
  },
};
