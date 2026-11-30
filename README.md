# pi-mono

> **AI disclosure:** AI tools were used to assist with code and documentation in this repository. The maintainer reviews changes and is responsible for the project.

Extensions for the [Pi coding agent](https://pi.dev/). Install the collection
from GitHub, or choose individual packages from npm.

## Extensions

| Extension                                                   | What it adds                                                    | npm package                            |
| ----------------------------------------------------------- | --------------------------------------------------------------- | -------------------------------------- |
| [Flare](extensions/flare/README.md)                         | Build small apps or share HTML pages and reports in the browser | `@karlis-vagalis/pi-flare`             |
| [Draft Rescue](extensions/draft-rescue/README.md)           | Recover Ctrl+C-cleared drafts with ↑                            | `@karlis-vagalis/pi-draft-rescue`      |
| [Undo](extensions/undo/README.md)                           | Restore the last user message to the editor with `/undo`        | `@karlis-vagalis/pi-undo`              |
| [Exit Session](extensions/exit-session/README.md)           | Exit Pi with `/exit` or plain `exit`                            | `@karlis-vagalis/pi-exit-session`      |
| [Delete Session](extensions/delete-session/README.md)       | Delete the current session and start a fresh one with `/delete` | `@karlis-vagalis/pi-delete-session`    |
| [XML Snippet](extensions/xml-snippet/README.md)             | Expand a partial XML tag into a matching pair in the editor     | `@karlis-vagalis/pi-xml-snippet`       |
| [Block Root Find](extensions/block-root-find/README.md)     | Block accidental filesystem-wide `find` searches                | `@karlis-vagalis/pi-block-root-find`   |
| [Indicator Maxxing](extensions/indicator-maxxing/README.md) | Animated working messages and custom spinners for Pi            | `@karlis-vagalis/pi-indicator-maxxing` |
| [Art Styles](extensions/art-styles/README.md)               | Generate random art-direction prompts with `random_style`       | `@karlis-vagalis/pi-art-styles`        |

## Install

To install everything in this repository:

```bash
pi install git:github.com/karlis-vagalis/pi-mono
```

Pi loads the extension paths declared in the root `package.json`; a Git install
does not need a build step. Check each extension's README for any external
requirements.

Individual npm packages are available after their first release. For Flare:

```bash
pi install npm:@karlis-vagalis/pi-flare
```

Choose the repository or individual packages, not both, to avoid loading an
extension twice. Run `/reload` after installing into an existing Pi session.

## Work on the code

You'll need Bun 1.3.10+ and Node.js 22.12+.

```bash
git clone https://github.com/karlis-vagalis/pi-mono.git
cd pi-mono
bun install
bun run check
bun run build
```

To try your checkout in Pi:

```bash
pi install .
```

The repository uses Bun workspaces. Each extension lives under `extensions/`
and has its own npm package. Biome handles linting and formatting; Rslib builds
the JavaScript shipped to npm.

Some useful commands:

```bash
bun run format
bun run --filter @karlis-vagalis/pi-flare dev
bun run pack:check  # show what each npm package will contain
```

When adding an extension, give it a `src/index.ts` entry point, its own package
manifest and README, and a copy of the MIT license. Keep runtime dependencies
with the extension and shared development tools at the root.

## Releases

All extension packages are versioned together. Pushing a tag such as `v1.2.3`
makes GitHub Actions set every package to `1.2.3`, run checks, build, and publish
each package to npm. After publishing, git-cliff generates the GitHub release
notes from conventional commits since the previous release tag. It uses the
default templates and commit groups; `cliff.toml` only filters release tags.
The notes are generated in the runner's temporary directory, not committed to
the repository. Rerunning the workflow updates an existing release's notes.
Ordinary commits and pull requests do not publish anything.

To preview notes locally with [git-cliff](https://git-cliff.org/) installed:

```bash
git-cliff --unreleased --strip all  # upcoming release
git-cliff --current --strip all     # release at the checked-out tag
```

Package versions stay at `0.0.0` in the source tree. To publish locally with npm:

```bash
just publish
```

This checks the code, sets every extension's version from Git, builds and packs
them, resets the source versions, then publishes the tarballs. It uses your local
npm credentials. The `version-set` and `version-reset` recipes are also available
separately. Between tags, versions such as `1.2.3-post.4+abc1234` go to npm's
`next` tag rather than `latest`.

## License

[MIT](LICENSE)
