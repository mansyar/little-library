# Dependency licences

Last verified: 2026-12-16 from the installed packages under `node_modules/` and the committed pin in `package.json` / `pnpm-lock.yaml`. Only direct dependencies are listed; transitive packages are not enumerated.

## Direct dependencies

| Package                        | Version | Scope         | Licence           |
| ------------------------------ | ------- | ------------- | ----------------- |
| `svelte`                       | 5.61.1  | runtime       | MIT               |
| `zod`                          | 4.6.7   | runtime       | MIT               |
| `@axe-core/playwright`         | 4.14.1  | dev / test    | MPL-2.0           |
| `@playwright/test`             | 1.66.0  | dev / test    | Apache-2.0        |
| `@sveltejs/vite-plugin-svelte` | 7.3.3   | dev / build   | MIT               |
| `@types/node`                  | 24.19.5 | dev / types   | MIT               |
| `@vitest/coverage-v8`          | 5.1.2   | dev / test    | MIT               |
| `oxfmt`                        | 0.83.0  | dev / tooling | MIT               |
| `oxlint`                       | 1.98.0  | dev / tooling | MIT               |
| `svelte-check`                 | 4.8.0   | dev / tooling | MIT               |
| `typescript`                   | 6.0.3   | dev / tooling | Apache-2.0        |
| `vite`                         | 8.4.3   | dev / build   | MIT               |
| `vite-plugin-pwa`              | 2.0.0   | dev / build   | MIT               |
| `vitest`                       | 5.1.2   | dev / test    | MIT               |
| `wrangler`                     | 4.173.1 | dev / deploy  | MIT OR Apache-2.0 |

`@axe-core/playwright` is a test-only tool and is not included in the production build. `wrangler` is deploy and configuration tooling and is not included in the production bundle. All runtime dependencies use permissive licences.

## Bundled fonts

| Font    | Files                                                                                                | Licence                   | Licence text                            |
| ------- | ---------------------------------------------------------------------------------------------------- | ------------------------- | --------------------------------------- |
| Andika  | `src/assets/fonts/andika-latin-400-normal.woff2`, `src/assets/fonts/andika-latin-700-normal.woff2`   | SIL Open Font License 1.1 | `public/fonts/licenses/Andika-OFL.txt`  |
| Fredoka | `src/assets/fonts/fredoka-latin-500-normal.woff2`, `src/assets/fonts/fredoka-latin-600-normal.woff2` | SIL Open Font License 1.1 | `public/fonts/licenses/Fredoka-OFL.txt` |

## Application code

Little Library application code is MIT licensed. See `LICENSE`.
