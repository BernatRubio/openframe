---
status: accepted
---

# Bun is the toolchain; Astro, Sanity and Wrangler stay on Node

Bun installs the dependencies, runs the scripts, tests and the video Action, and checks types, lint and formatting. It replaces pnpm, Vitest, tsc, oxlint and oxfmt, so there is one tool to install and keep up to date. Its version is pinned by `packageManager` in the root `package.json`.

- **The `astro`, `sanity` and `wrangler` commands run on Node 24.** Astro doesn't support Bun as a runtime, `wrangler dev` has been reported to break on it, and Sanity says nothing about it. Don't add `--bun` to their scripts.
- **Tests import from `vitest`, which isn't installed.** Bun provides that module and makes it behave like Vitest.
- **`bun lint` and `bun fmt` read `.oxlintrc.json` and `.oxfmtrc.json`.**
- **The site still uses `astro check` and TypeScript 6**, because `bun check` doesn't read `.astro` files.

## Consequences

- Dependabot opens version updates for Bun, but no security PRs. A weekly workflow runs `bun audit` and fails when a dependency has a known vulnerability. The Developer makes the fix.
- `bun lint` and `bun fmt` have no language server, so editors can't show their results.
- A package's `check` script shadows the built-in `bun check`, so the `typecheck` scripts use `bun --no-script check`.
