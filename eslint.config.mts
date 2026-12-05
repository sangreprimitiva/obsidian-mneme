import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	globalIgnores([
		'node_modules',
		'dist',
		'esbuild.config.mjs',
		'version-bump.mjs',
		'versions.json',
		'main.js',
		'package.json',
		'package-lock.json',
		'tsconfig.json',
	]),
	{
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				projectService: {
					allowDefaultProject: ['eslint.config.mts', 'manifest.json'],
				},
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.json'],
			},
		},
	},
	...obsidianmd.configs.recommended,
	{
		files: ['src/core/deletion.ts'],
		rules: {
			// Mneme explicitly guarantees recoverable vault-local .trash, regardless
			// of a global preference that could allow permanent deletion.
			'obsidianmd/prefer-file-manager-trash-file': 'off',
		},
	},
	{
		files: ['src/core/lifecycle.ts'],
		rules: {
			// Preserve the established Mneme keyboard contract during this migration.
			'obsidianmd/commands/no-default-hotkeys': 'off',
		},
	},
);
