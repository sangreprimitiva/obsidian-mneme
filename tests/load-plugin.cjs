/* Compile the actual TypeScript sources in memory; production exposes no test API. */
const path = require('node:path');
const vm = require('node:vm');
const esbuild = require('esbuild');

const root = path.resolve(__dirname, '..');
let bundle;
function sourceBundle() {
  if (!bundle) {
    const result = esbuild.buildSync({
      stdin: {
        contents: [
          "export { default } from './src/main';",
          "export * as notes from './src/domain/notes';",
          "export { MnemeArchive } from './src/ui/archive-view';",
          "export { MnemeBlank } from './src/ui/blank-view';",
          "export { MnemeDeleteModal } from './src/ui/delete-modal';",
          "export { leafType, workspaceLeaves } from './src/runtime/obsidian-adapter';",
          "export { workspaceDocuments, setShell } from './src/runtime/documents';",
          "export { waitForLeafIdle } from './src/runtime/transitions';",
          "export { I18n, detectSystemLanguage, resolveLanguage } from './src/i18n/i18n';",
          "export { messages } from './src/i18n/catalog';",
          "export { readStoredState } from './src/settings/state';",
          "export { LanguageSettingsTab } from './src/settings/language-tab';",
          "export { LOGO_SVG } from './src/ui/logo';",
          "export { appendLogo, iconButton } from './src/ui/dom';"
        ].join('\n'),
        resolveDir: root,
        sourcefile: 'test-entry.ts',
        loader: 'ts'
      },
      bundle: true,
      format: 'cjs',
      platform: 'browser',
      target: 'es2022',
      external: ['obsidian'],
      write: false,
      logLevel: 'silent'
    });
    bundle = result.outputFiles[0].text;
  }
  return bundle;
}

module.exports = function loadPlugin(context) {
  const originalRequire = context.require;
  const obsidian = originalRequire('obsidian');
  obsidian.PluginSettingTab ??= class {};
  obsidian.Setting ??= class {};
  obsidian.Platform ??= { isMacOS: false, isIosApp: false };
  context.require = name => name === 'obsidian' ? obsidian : originalRequire(name);
  context.module = { exports: {} };
  if (!context.activeDocument) Object.defineProperty(context, 'activeDocument', { configurable: true, get: () => context.document });
  context.setTimeout ??= setTimeout;
  context.clearTimeout ??= clearTimeout;
  context.setInterval ??= setInterval;
  context.clearInterval ??= clearInterval;
  context.window ??= context;
  context.navigator ??= { platform: 'Win32', language: 'es-AR', languages: ['es-AR'] };
  context.createEl ??= tag => context.document.createElement(tag);
  vm.runInNewContext(sourceBundle(), context, { filename: 'mneme-test-bundle.js' });
  const exported = context.module.exports;
  const Mneme = exported.default;
  Object.defineProperty(Mneme, '__test', {
    value: {
      ...exported.notes,
      MnemeArchive: exported.MnemeArchive,
      MnemeBlank: exported.MnemeBlank,
      MnemeDeleteModal: exported.MnemeDeleteModal,
      leafType: exported.leafType,
      workspaceLeaves: exported.workspaceLeaves,
      workspaceDocuments: exported.workspaceDocuments,
      setShell: exported.setShell,
      waitForLeafIdle: exported.waitForLeafIdle,
      I18n: exported.I18n,
      detectSystemLanguage: exported.detectSystemLanguage,
      resolveLanguage: exported.resolveLanguage,
      readStoredState: exported.readStoredState,
      LanguageSettingsTab: exported.LanguageSettingsTab,
      messages: exported.messages,
      LOGO_SVG: exported.LOGO_SVG,
      appendLogo: exported.appendLogo,
      iconButton: exported.iconButton
    }
  });
  context.module.exports = Mneme;
  return Mneme;
};
