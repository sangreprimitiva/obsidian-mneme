# Community directory submission

Mneme's community directory entry is managed through [Obsidian Community](https://community.obsidian.md). Publishing a GitHub release and inclusion in the directory are separate operations; a public release alone does not make a plugin available in Obsidian's community browser.

## Release requirements

- Keep the plugin ID stable as `mneme`.
- Publish the TypeScript source, lockfile, `README.md`, `LICENSE`, `manifest.json`, `versions.json`, privacy documentation, and scaffold attribution.
- Use a release tag matching `manifest.json` exactly, such as `1.4.1`, without a `v` prefix.
- Attach `main.js`, `manifest.json`, and `styles.css` individually to the release.
- Keep the release assets reproducible from their tagged source, attest their provenance through GitHub Actions, and exclude vault data, credentials, and device state.
- Document local operation, remote images, and optional synchronization.

## Submit and maintain an entry

Follow the current [submission instructions](https://docs.obsidian.md/Plugins/Releasing/Submit%20your%20plugin), [developer policies](https://docs.obsidian.md/community-directory/developer-policies), and [plugin submission requirements](https://docs.obsidian.md/community-directory/submission-requirements-for-plugins).

Sign in to Obsidian Community with an Obsidian account and link the maintainer's GitHub account. Submit the public repository URL, `https://github.com/sangreprimitiva/obsidian-mneme`, through the directory's submission form, select its owner, and accept the developer policy and support requirements. Review the automated analysis and build results in the community dashboard, address any findings, and publish corrected releases with matching version metadata when needed.

Before claiming compatibility, test the minimum supported Obsidian version and the relevant desktop and mobile environments. The internal editor, scope, and deferred-view adapters need explicit compatibility checks. Confirm that users can restore the standard Obsidian workspace and that disabling the plugin cleans up its views and listeners.

For subsequent releases, follow [Manage your plugin or theme](https://docs.obsidian.md/community-directory/manage-entry), preserve the plugin ID, and keep the directory entry consistent with the released metadata and documented behavior.
