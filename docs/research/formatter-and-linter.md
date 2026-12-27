# Formatter and linter: Prettier, oxc or Biome

Checked 2026-12-10 against oxfmt 0.82.0, oxlint 1.97.0 (with oxlint-tsgolint 7.0.2009), Biome 2.6.10 and Prettier 3.10, on branch `chore/oxc-tooling`.
The question: should Prettier be replaced, and should the repo have a linter (it had none)?

Superseded 2026-12-27: `bun lint` and `bun fmt` now do this with the same rules and style ([ADR-0008](../adr/0008-bun-toolchain.md)).

## Verdict

**Switch to oxc: oxfmt for formatting, oxlint for linting.** oxfmt produces Prettier's output on our code, with one line of difference. It runs from a single root config and is about 20× faster. oxlint adds the type-aware promise rules this codebase needs (the Worker, the Action and the Studio's uploads are all async code) and takes 0.4 s. It found no bugs today, but it now guards against them. Together with running the Studio's two Sanity CLI checks in parallel (below), `pnpm check` goes from 28.0 s to 15.2 s.
**Biome is the runner-up:** just as fast, but it differs from Prettier in more places, and its linter has no type-aware promise rules.

## Findings

### Speed (this repo, 82 files, wall clock)

| Step                          | Before                          | After                         |
| ----------------------------- | ------------------------------- | ----------------------------- |
| Format check                  | 4 × `prettier --check`, ≈1.5 s  | 1 × `oxfmt --check`, 0.08 s   |
| Lint (type-aware)             | none                            | `oxlint`, 0.4 s               |
| `pnpm check` (types, tests …) | 28.0 s                          | 24.4 s; 15.2 s with the Studio change below |

Most of the remaining time is the Studio's Sanity CLI checks. Biome's format check took about 0.01 s.

### oxfmt against Prettier

- `oxfmt --migrate=prettier` turned `.prettierrc.json` into `.oxfmtrc.json` without a hand edit.
- **One file changed:** `worker/src/handler.ts`, where a union type after `as` now breaks one member per line. Everything else, JSON and JSONC included, is identical.
- **One config instead of four.** The four package `.prettierignore` files are gone. oxfmt reads `.gitignore` (which already lists `node_modules`, `dist`, `.sanity`, `.wrangler`), so the config ignores only `studio/sanity.types.ts` and Markdown.
- **Markdown is still not formatted,** as before: Prettier only ever ran inside the packages. Turning it on would realign the tables and change `*x*` to `_x_` in `README.md`, `docs/setup.md` and the Cloudflare research doc. Prettier would do the same. Whether to do it is a separate choice.
- **0.x risk.** oxfmt isn't 1.0 yet, so a minor release may change output. It's pinned to an exact version (`0.82.0`), and an upgrade is a normal PR that shows any reformatting. Going back to Prettier is a single revert, because the output is the same.
- `sortPackageJson` is on by default in oxfmt. It's off here so the switch changes no `package.json` order. `sortImports` exists too, and is also off.

### Sanity typegen depended on `.prettierrc.json`

`sanity typegen generate` formats `sanity.types.ts` with Prettier, using the repo's Prettier config. With `.prettierrc.json` gone, the committed file no longer matched, and `typegen:check` failed. The TypeGen config now sets `formatGeneratedCode: false`. The generated file is plain, readable TypeScript (double quotes, semicolons), it isn't formatted by anything, and it no longer depends on a formatter config. Typegen can also format with oxfmt (`formatGeneratedCode: "oxfmt"`), but it calls oxfmt without our options, so that buys nothing.

pnpm now also records a second peer variant of `sanity` and `@sanity/codegen` in the lockfile, because `oxfmt` satisfies codegen's optional peer. That's a few hundred lines of lockfile bookkeeping and no new code.

### The Studio check: why it was slow, and what Sanity recommends

The Studio's `check` took about 23 s. Two steps took most of it: `typegen:check` (10.9 s) and `validate` (9.8 s). Each is a Sanity CLI command that loads the whole Studio config the way a browser would. That costs about 9.5 s every time, and the CLI itself starts in 0.4 s.

- `sanity schema extract` (inside `typegen:check`) fails on schema errors, but it doesn't print warnings. `sanity schema validate` prints both, and exits 0 on warnings. Sanity documents `validate` as the CI check for schemas, and it documents `extract` (marked experimental) only as an exporter. So `validate` stays.
- The two commands don't depend on each other, so the Studio's `check` now runs them in parallel (`pnpm run "/^(typegen:check|validate)$/"`). That takes 13.5 s instead of 23 s, and a failure in either one still fails `check`.
- Sanity has deprecated the separate `sanity-typegen.json` file. The TypeGen config now lives in `sanity.cli.ts`, and the second config file used only by the check is gone. Since TypeGen can only write to the configured path, `typegen:check` keeps a copy, regenerates in place, and compares. If the types were out of date, it fails, leaves the regenerated file ready to commit, and says so.
- Tested: a schema error fails `check`; a schema change without `pnpm typegen` fails it, and the rerun passes; a warning is printed but doesn't fail, as before.
- Not adopted: validating in a Vitest test through `@sanity/schema/_internal`. It's fast, and stricter because it would fail on warnings, but it's an internal API.

### oxlint

- **Type-aware rules work as-is.** tsgolint reads each package's `tsconfig.json`, and no root tsconfig or build step was needed. `video` ships `.ts` directly, so its types resolve without `.d.ts` files.
- **Findings on the existing code:** no floating or misused promises, and no unbound methods. Two mechanical fixes:
  - `action/src/pipeline.ts`: `documents` and `folder` were destructured but unused. `tsc` misses this because `noUnusedLocals` is off.
  - `worker/src/handler.ts`: `corsHeaders` was typed `HeadersInit` and then spread into an object. Spreading a `Headers` instance gives `{}`, which would silently drop every CORS header. It always returns a plain object today, so its type is now `Record<string, string>`.
- **Checked:** adding an un-awaited `storage.remove(...)` to `pipeline.ts` fails `pnpm lint` with `no-floating-promises`.
- **Rules left off,** each with its reason in `.oxlintrc.json`:
  - `no-useless-spread`: the tests group ffmpeg's flags on purpose.
  - `no-meaningless-void-operator`: the two `void`s are deliberate.
  - `require-mock-type-parameters`: style only.
- **Tried and not adopted:**
  - The `suspicious` and `perf` categories: 84 findings, all style or deliberate. For example, every `await` inside a loop is a retry or a sequential upload.
  - `no-unnecessary-condition`: it flags defensive checks on data from Sanity that the types say can't be null.
  - `no-unnecessary-type-assertion`: 9 harmless findings. A possible follow-up.
- `oxlint --type-check` could replace `tsc --noEmit`, but tsgo already checks all four packages in 0.44 s, so there's nothing to gain. `tsc` stays.

### Biome (compared, not adopted)

- Formatting differs from Prettier in 4 files, against oxfmt's 1. It expands inline object types in two parameter lists, and it removes the trailing commas in `worker/wrangler.jsonc`.
- Its recommended lint set gave 3 errors and 17 warnings: mostly `noNonNullAssertion` (14), plus 2 unused variables. It has no rule that uses TypeScript's own types, like `no-floating-promises`.

### Tests from the root

There was no root `test` script, so `pnpm test` at the root failed. Now `pnpm test` runs every package's Vitest suite (`pnpm -r test`). Another option, not done here: Vitest projects, a root `vitest.config.ts` listing the four packages. That gives one run, one report and watch mode across packages, at the cost of another config file.

### Editor setup

Prettier's editor extension no longer applies. Use the oxc extension (VS Code: "Oxc"), which runs both oxfmt and oxlint through `oxfmt --lsp` / the oxlint language server and reads the same root configs.

## Sources

- [Oxfmt](https://oxc.rs/docs/guide/usage/formatter.html), [Migrate from Prettier](https://oxc.rs/docs/guide/usage/formatter/migrate-from-prettier.html), [Config file reference](https://oxc.rs/docs/guide/usage/formatter/config-file-reference.html)
- [Oxlint](https://oxc.rs/docs/guide/usage/linter.html), [Type-aware linting](https://oxc.rs/docs/guide/usage/linter/type-aware.html)
- [Biome](https://biomejs.dev/)
- [Sanity CLI: schemas](https://www.sanity.io/docs/cli-schema), [Sanity Learn: Automating Development Workflow](https://www.sanity.io/learn/course/architecture-and-devops/automating-development-workflow), [Sanity TypeGen](https://www.sanity.io/docs/apis-and-sdks/sanity-typegen)
