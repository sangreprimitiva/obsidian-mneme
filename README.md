<p align="center">
  <img src="docs/assets/mneme.svg" width="88" height="77" alt="Mneme logo">
</p>

<h1 align="center">Mneme</h1>

<p align="center">A chronological thought archive for Obsidian.</p>

Mneme helps you capture individual ideas, observations, and opinions as Markdown notes. Browse your thoughts through dated previews, find a particular day in the calendar, or search for the words and tags you remember.

[Download](https://github.com/sangreprimitiva/obsidian-mneme/releases) · [Installation](#installation) · [Data and privacy](#data-and-privacy)

![Mneme archive and note view](docs/assets/mneme-overview.png)

## Features

- **One thought per file.** Each note is a Markdown file named `YYYY-MM-DD-hh-mm-ss.md`, organized under `Pensamientos/YYYY/MM/`. Its filename records when it was created.
- **An archive you can scan.** Notes appear from newest to oldest, with their title, date, time, opening text, and an image thumbnail when available.
- **A calendar across three scales.** Navigate by day, month, or year. Markers show which periods contain notes.
- **Text and tag search.** Combine words, quoted phrases, tags such as `#ideas`, and nested tags such as `#ideas/design`.
- **Explicit reading and editing.** Existing notes open in reading mode. New notes open in the native Obsidian editor with a heading ready for your title.
- **Save and return to reading.** Use the Save button or Ctrl/Cmd + Enter. Mneme waits for the native save to finish and keeps the note editable if saving fails or new changes arrive.
- **Confirmed deletion.** Two confirmations identify the note before applying your Obsidian file deletion preference. Cancel either step to keep the file.

## Installation

Requires **Obsidian 1.13.0 or later**. See [manifest.json](manifest.json) for the compatibility requirement.

1. Download `main.js`, `manifest.json`, and `styles.css` from the same [release](https://github.com/sangreprimitiva/obsidian-mneme/releases).
2. Create `.obsidian/plugins/mneme/` inside your vault.
3. Place the three files directly in that folder:

   ```text
   <vault>/.obsidian/plugins/mneme/
   ├── main.js
   ├── manifest.json
   └── styles.css
   ```

4. Restart Obsidian and enable **Mneme** in **Settings → Community plugins**. Enable community plugins first if prompted.

Mneme opens its workspace when enabled and selects the most recent thought by its filename date, in reading mode. On mobile, the sidebar starts closed so the thought is visible immediately. Its logo is included, so no additional assets or sample notes are required. To update, disable Mneme, replace the three files with those from the new release, and enable it again.

## Writing and navigation

The archive's bottom row contains four icon buttons: search, calendar, settings, and new thought. Search, calendar, and settings open as panels above the controls. A short red line beneath the selected icon identifies the active panel. Settings lists synchronization and language, followed by vault switching and Obsidian settings in a separate group. On mobile, these actions replace the native vault-switching row.

![Mneme settings panel](docs/assets/mneme-settings.png)

Create a thought with the **+** button or Ctrl/Cmd + N. Mneme creates the required year and month folders automatically, using local time:

```text
Pensamientos/
  2026/
    11/
      2026-11-08-09-15-30.md
    12/
      2026-12-05-18-42-09.md
```

The filename determines the note's date for sorting, the calendar, and search filters; folder names and file modification times do not replace that date. Changing time zones does not reinterpret an existing note's date. The `Pensamientos` folder name stays the same when you change the interface language.

Each new note starts with `# ` and the cursor ready for a title. Write the body using Obsidian's Markdown editor, including links, tags, and pasted or dragged images. Attachments follow your vault's settings.

The book and pencil controls select reading and editing mode. Save appears during editing; selecting reading mode also saves pending changes before switching. Obsidian's normal automatic saving continues to work.

The archive, calendar, text and tag search, image previews, editing, and deletion work across the organized notes. Use the settings panel to switch vaults or open Obsidian's settings. Disabling Mneme restores the standard Obsidian workspace, where all vault files remain accessible.

| Action | Shortcut |
| --- | --- |
| Create a thought | Ctrl/Cmd + N |
| Search the archive | Ctrl/Cmd + Shift + F |
| Save and return to reading | Ctrl/Cmd + Enter inside the note editor |

The new-thought, search, and workspace commands are available in the command palette. Additional shortcuts for those commands can be assigned in **Settings → Hotkeys**.

### Existing vaults

When enabled, Mneme organizes older timestamp-named notes from the vault root into the same year and month structure. Moves use Obsidian's file manager so link updates follow your vault preferences. Running organization again does not move notes that are already organized.

If a destination already exists, Mneme preserves both files, leaves the root note in place, and reports that organization is incomplete. That root note remains available in the archive and search. Timestamp notes elsewhere inside `Pensamientos` are also recognized, even when a folder name differs from the filename's date. Files outside `Pensamientos` that are not legacy root notes are not included.

## Language

Mneme supports English and Spanish. By default, it uses your system's primary language: Spanish locales select Spanish; English and other locales use English. You can override this in **Settings → Mneme → Language** by choosing **Automatic (system)**, **English**, or **Español**. Changes apply immediately without reopening notes or changing their contents.

## Optional synchronization

[GitHub App Sync](https://github.com/sangreprimitiva/obsidian-github-app-sync) connects an Obsidian vault to a GitHub repository. Install and configure it separately to synchronize notes across devices. Mneme can display its synchronization status and open its connection controls.

Mneme itself does not require an account or a network connection to create, edit, search, or read notes. It does not store GitHub credentials.

## Data and privacy

Notes and attachments remain ordinary files in your vault. The search index is held in memory, and the language preference and last opened note's path are stored in the plugin's local `data.json`. Mneme includes no telemetry, advertising, remote code downloads, or independent updater.

The archive reads timestamp-named notes throughout `Pensamientos` and recognizes older notes in the vault root. It does not recursively scan unrelated folders. **Copy text** writes the selected thought to the clipboard only when you choose that action. Mneme does not read the clipboard.

Images referenced by HTTP or HTTPS URLs can make network requests when their thumbnails are displayed. Thumbnails use `no-referrer`, but the image host still receives the request and the device's IP address. Obsidian's reader may also load images embedded in a note. Use local attachments to avoid these image requests.

When synchronization is enabled, deletions can propagate to the connected repository or other devices. Earlier content may remain in repository history. See the [privacy documentation](PRIVACY.md) and your synchronization plugin's documentation for details.

## Development

Use **Node.js 22.13 or later** and npm:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build
```

`npm run dev` watches the sources and rebuilds during development. The project uses strict TypeScript and esbuild, with separate modules for the note domain, workspace, editor controls, and views. Tests use isolated fixtures; the generated `main.js` is excluded from source control.

See [Contributing](CONTRIBUTING.md) for development and validation guidance, and [Provenance](PROVENANCE.md) for the official Obsidian scaffold and project origins.

## License

Mneme is distributed under the [0BSD license](LICENSE). It is an independent plugin for Obsidian.
