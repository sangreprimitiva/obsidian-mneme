import { MnemeController } from './core/controller';
import { initialize,shutdown } from './core/lifecycle';

/** Obsidian owns the plugin lifecycle; controllers own individual features. */
export default class MnemePlugin extends MnemeController {
  override async onload(): Promise<void> { await initialize(this); }
  override onunload(): void { shutdown(this); }
}
