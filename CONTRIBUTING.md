# Contributing

Use Node.js 22.13 or later and npm with the committed `package-lock.json`:

```sh
npm ci
npm run dev
```

Keep `src/main.ts` focused on the plugin lifecycle. Separate the note domain, views, and editor operations into modules with clear responsibilities. Preserve strict TypeScript. Internal Obsidian APIs need explicit contracts, capability checks, and regression coverage; do not hide incompatibilities with broad `any` types or `@ts-nocheck`.

## Behavior to preserve

- Each new thought is a Markdown file at `Pensamientos/YYYY/MM/YYYY-MM-DD-hh-mm-ss.md`. Its filename determines its date, and creation resolves collisions without overwriting another note, including across month and year boundaries.
- Older timestamp notes in the vault root remain readable during migration. Organization must be idempotent, preserve existing destinations, and use Obsidian's file manager so link updates follow the user's preferences.
- New notes open in editing mode with `# ` ready for a title. Existing notes open in reading mode.
- Reading and editing controls remain visible. **Save** appears to their left during editing without moving the mode switch.
- Saving, selecting reading mode, and Ctrl/Cmd + Enter share the same persistence path. Native saving finishes first; errors or newly arriving changes keep the note editable.
- The save shortcut applies only inside the note editor. Search fields, dialogs, and text composition retain their own behavior.
- Deletion requires two confirmations tied to the same file and contents, follows Obsidian's file deletion preference, and can be canceled at either step. A cancelled native deletion must preserve the note and archive state.
- Loading, reloading, changing layout, and disabling must not duplicate views or close user documents.
- The standard Obsidian workspace remains accessible and is restored when the plugin is disabled.
- Language changes preserve the note, editor selection, archive filters, and calendar position.

## Validation

Before submitting a change, run:

```sh
npm run typecheck
npm run lint
npm test
npm run build
```

Install the generated `main.js`, `manifest.json`, and `styles.css` into `.obsidian/plugins/mneme/` in a development vault. Check reading and editing, button and keyboard saving, search across years and months, the calendar, images, both deletion dialogs, language selection, and returning to the standard workspace. Check initial folder creation, root-note migration, existing destination collisions, folder renames, and note moves. For layout changes, check narrow windows and desktop window controls. Use synthetic notes rather than personal contents.

Tests that create files in Obsidian must identify their own fixtures, reject existing paths, suspend unrelated synchronization during the test, and clean up only the files they created. Prefer in-memory vaults for domain and controller tests. Desktop tests do not replace testing on iOS and Android.

## Pull requests

Describe the visible behavior that changes and why, the validation performed, and any known limitation. For a bug fix, explain the trigger and expected result. Do not attach tokens, personal notes, device `data.json`, or screenshots containing personal information.

Commit source code, styles, metadata, tests, and the lockfile. Exclude generated `main.js`, source maps, and `node_modules/`.

## Releases

1. Set the same `x.y.z` version in `package.json` and `manifest.json`, update the lockfile, and record the minimum supported Obsidian version in `versions.json`.
2. Run all checks and review the changes.
3. Create and push a tag matching the version exactly, without a `v` prefix.
4. The tag starts the **Release** workflow. It validates the metadata, runs the checks, verifies two identical builds, and creates a draft with individual `main.js`, `manifest.json`, and `styles.css` assets and GitHub provenance attestations. To retry manually, run the workflow on that same version tag; do not dispatch a second run while the tag-triggered run is active.
5. Download the draft assets and verify their attestations with `gh attestation verify <asset> --repo sangreprimitiva/obsidian-mneme --source-ref refs/tags/<version> --source-digest <commit> --deny-self-hosted-runners`. Review the draft before publishing it. A CI run or tag push alone does not publish a release.

Community directory submission is managed separately through [Obsidian Community](https://community.obsidian.md). See the [submission guide](docs/community-submission.md).
