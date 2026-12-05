# Provenance and license

## Official scaffold

This project starts from [obsidianmd/obsidian-sample-plugin](https://github.com/obsidianmd/obsidian-sample-plugin) at commit [`9bb372bc7f23d8b0e3cf0e2f3bb4c6ef26e63b34`](https://github.com/obsidianmd/obsidian-sample-plugin/tree/9bb372bc7f23d8b0e3cf0e2f3bb4c6ef26e63b34).

The scaffold supplies the npm, TypeScript, and esbuild setup, development conventions, and initial automation structure. These files have been adapted for Mneme's modular entry point, validation commands, metadata, and manual release workflow. The sample plugin's demonstration behavior is not included in Mneme.

Dynalist Inc.'s copyright notice and the **0BSD** license are retained unchanged in [LICENSE](LICENSE). Use of the scaffold does not imply endorsement or maintenance of Mneme by Obsidian or Dynalist.

## Mneme implementation and assets

The note domain, chronological archive, calendar, search, reading and saving controls, deletion confirmations, localization, and visual presentation are maintained by [sangreprimitiva](https://github.com/sangreprimitiva) as part of Mneme.

The circle-based brain logo is a project asset. Its bundled version lets the plugin run without copying assets from another vault. Control icons use Obsidian's included icon API rather than a remote source.

No personal notes, credentials, device state, or account configuration are included. [GitHub App Sync](https://github.com/sangreprimitiva/obsidian-github-app-sync) is an independent plugin; its implementation and license are documented in its own repository.

## Dependencies and artifacts

Resolved development dependency versions are recorded in `package-lock.json`. The `obsidian` API remains external to the bundle and is provided by the host application.

`main.js` is generated from source and distributed as a release asset alongside `manifest.json` and `styles.css`. Compiled JavaScript and source maps are excluded from this repository's source history.
