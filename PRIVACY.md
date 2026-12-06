# Privacy

Mneme provides a local interface for Markdown files in an Obsidian vault. It does not require an account, server, or subscription to write or browse notes.

## Local data

Mneme reads notes matching `YYYY-MM-DD-hh-mm-ss.md` throughout `Pensamientos`, and recognizes older timestamp notes in the vault root, to build the chronological archive, previews, tags, calendar, and search index in memory. It does not recursively enumerate unrelated folders. Local attachments are resolved within the vault to display thumbnails.

The language preference (`auto`, `en`, or `es`) and last opened note's path are stored in Mneme's local data file inside the active vault configuration directory (`.obsidian/plugins/mneme/data.json` by default). This file contains no passwords or tokens. Obsidian separately manages its configuration, window layout, automatic saving, and file recovery.

Creating a thought writes a new Markdown file under `Pensamientos/YYYY/MM/`, creating the required folders when needed. Editing and saving use Obsidian's native editor and persistence. Organizing older root notes moves their files through Obsidian's file manager; link updates follow the user's Obsidian preferences. Confirmed deletion uses Obsidian's file deletion preference. Mneme does not provide an external recovery service.

**Copy text** writes the selected thought to the clipboard only when selected. Mneme does not read the clipboard or its history.

## Network requests

Mneme does not send notes, searches, tags, dates, usage metrics, or error reports to a Mneme server. It includes no analytics, advertising, remote script downloads, or independent updater.

A note containing an HTTP or HTTPS image URL can request that image when its thumbnail is displayed. The image server receives the requested URL, the device's IP address, and ordinary network information. Thumbnails use `referrerPolicy="no-referrer"`, which suppresses the referring page but does not anonymize the request. Obsidian's reader can also load images embedded in a note. Use local attachments to avoid these image requests.

The Mneme logo is bundled with the plugin and does not need to be downloaded. An optional `Adjuntos/mneme.svg` file can supply a local logo asset.

## Synchronization and other plugins

Optional integration with the separate [GitHub App Sync](https://github.com/sangreprimitiva/obsidian-github-app-sync) plugin reads its local status and opens its connection controls. Mneme does not perform synchronization or store its credentials. If that plugin is installed and authorized, its documentation explains what is sent to GitHub and how tokens, backups, and conflicts are handled.

Other plugins or synchronization services can read or copy the same vault files. Deleting a note can also delete it on other devices when synchronization is active. Content previously sent to a repository may remain in its history; moving a note to the trash does not erase that history.

## Logs and reports

Operational errors can appear in Obsidian's local console. Mneme does not transmit them automatically. Before sharing a bug report, inspect logs and screenshots for paths, filenames, and personal contents you do not want to disclose.
