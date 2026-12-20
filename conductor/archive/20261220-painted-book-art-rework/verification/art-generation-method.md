# Merge-Gate Art-Generation Method Record (Rework 2)

- **Track:** `20261220-painted-book-art-rework`
- **Date:** `2026-12-20` UTC (`2026-12-21` local)
- **Branch:** `feat/20261220-painted-book-art-rework`
- **PR:** https://github.com/mansyar/little-library/pull/18
- **Trigger:** Tower `CONDUCTOR_DECISION action=rework` requiring the upstream art-generation method to be documented before merge.
- **Result:** verified

## What was added / updated

- **`docs/art/painted-art-generation.md`** — committed art-generation method record with:
  1. full master inventory for all 11 views (path, 1600×1000 dimensions, byte size, SHA-256, plus runtime WebP bytes/SHA-256);
  2. per-scene generator/model/date and style-reference usage (Antigravity image-generator / Nano Banana Gemini image model for Story Pages 3 and 7; Qwen-Image 2.1 GGUF via local ComfyUI for Cover and the remaining 8 views; Cover text-only with no reference; other Qwen scenes reference-conditioned on a copy of the approved Story Page 3 master);
  3. per-scene known prompts/briefs/seeds/settings (Qwen scenes: seeds, 25 steps, CFG 1, `euler`/`simple`, denoise 1, 1280×800 raw → 1600×1000 normalized master, `TextEncodeQwenImage21` resolution 1024, negative prompt `""`, LoRA none; Antigravity Page 3/7 prompts, seeds and settings explicitly marked `unknown / not captured`), model/runtime inventory with file hashes (diffusion GGUF Q4_K_M `qwen-image-2.1-Q4_K_M.gguf`, text encoder `qwen3vl_8b_w4a8_heretic.safetensors`, VAE `qwen_image_2.1_vae_bf16.safetensors`), ComfyUI-GGUF local fallback note and post-processing;
  4. committed ComfyUI API-format workflow examples (`docs/art/qwen-image-2.1-painted-with-reference.api.json` using Story Page 1 inputs and `docs/art/qwen-image-2.1-painted-text-only.api.json` using Cover inputs), a manual runbook for future masters, and the explicit reproducibility statement (committed 1600×1000 PNG masters are the source of truth; upstream AI generation is non-deterministic and not bit-reproducible; downstream optimizer/manifest/validator/review-pack/build/verify pipeline is deterministic and reproducible, with the known pointer-timing caveat for hotspot-activated review captures documented honestly).
- **`docs/art/painted-art-generation-prompts.json`** — machine-readable exact captured prompts, full assembled prompts, seeds, settings, model hashes and master/WebP hashes; Page 3/Page 7 unknown fields are explicit `unknown / not captured` strings, not fabricated values.
- **`docs/art/qwen-image-2.1-painted-with-reference.api.json`** and **`docs/art/qwen-image-2.1-painted-text-only.api.json`** — safely committed API-format ComfyUI workflow examples with actual known inputs (no credentials, no external links).
- **Cross-links / docs sync:** linked the generation record from `docs/art/painted-art.md` (companions + §3 provenance), `README.md` (Art direction), `docs/art/fidelity-checklist.md` (current painted review record) and `docs/art/asset-conventions.md` (companions + repository layout). Updated `conductor/archive/20261220-painted-book-art-rework/review.md` and `metadata.json` updated timestamp.
- **New sync test:** `tests/unit/painted-art-generation-record.test.ts` (3 tests) asserts all 11 master files exist with matching 1600×1000 dimensions/bytes/SHA-256 and runtime WebP bytes/SHA-256, the doc lists all master/WebP paths/hashes/sizes, Page 3/7 unknown fields remain marked unknown/not captured, Qwen prompts/seeds/settings and reference usage match the companion JSON, model hashes and workflow examples parse and use the exact captured seeds/settings, the determinism/reproducibility/unrecognised-item statements and runbook commands are present, and the four live docs link to the generation record.
- **No changes** to art masters, runtime WebPs, manifest anchors/overlays, or accepted visual baselines.

## Master hashes recorded (verified by test)

- Cover: `e7a9c475ce5f47bdad7d785e81ccc9ba644b3cc745484bf8b591d26797f4e706` (3,681,583 bytes)
- End: `0e0e7b81add827331c12715588b76e24dc360250ab2d719a73ccf58ac5e95476` (3,856,436 bytes)
- Library: `f25a9c57848d88741cfa8077bd6b51f4d217418e087887a4136aaa07a51c999a` (4,505,469 bytes)
- Page 1: `e356d5a317dfef575d9daec6f65eb2062fd12bdccf09c599d1970e17902ee6a6` (4,313,549 bytes)
- Page 2: `0484037177c78a9d5734aef00d4d9f4f1b734378a5f59b89429a29fa4e274701` (4,190,339 bytes)
- Page 3: `c54f2a43d673e8977fb93dde8db72e5df2b56596073374d001f1c1b9cbe92347` (3,876,378 bytes)
- Page 4: `29fb06c475f9830409309d4c9a0b5348a19ca4318c289ff6c6f83c7d5d0b278d` (4,307,207 bytes)
- Page 5: `a8f690f22e8cc246f12201577f9ac8e4400fecf2e65c9d97d1da695a0159158d` (4,105,191 bytes)
- Page 6: `382b55dfba90ccd9585fbe99409e2fb6d054e4d038af1903f0ac1daaa2f02a1a` (4,258,090 bytes)
- Page 7: `f239ada863fad528b2fd84ea3bd22233abee48d7bb10c5408d3d8d6b865fb8f0` (4,056,657 bytes)
- Page 8: `84331b89d208867b073ff906d2d86ec4fa30198c375e1a7ef070ac6fc597c533` (4,162,878 bytes)

## Verification

| Layer | Command | Exit | Summary |
| --- | --- | --- | --- |
| docs | `pnpm check:docs` | 0 | 34 Markdown files (+1 new generation record), 364 internal links/anchors, 0 issues. |
| unit (new guard) | `pnpm test:coverage` | 0 | 37 files, 570 tests passed; coverage 90.6% statements / 85.38% branches / 90.37% functions / 90.7% lines. |
| assets | `pnpm validate:assets` + `pnpm optimize:art:check` (inside `pnpm verify:full`) | 0 | 8/8 checks OK; 11/11 WebPs byte-identical to masters (masters/WebPs unchanged). |
| full gate | `pnpm verify:full` | 0 | format 193 files; oxlint 0 errors (pre-existing warnings only); svelte-check 0/0; Vitest 570 tests; validate:assets 8/8; optimize:art 11/11; validate:content; check:docs 34/364/0; build OK (index 0.66 kB, JS 98.07 kB gzip, CSS 7.41 kB gzip, precache 25 entries / 2,243.83 KiB); E2E Chromium + WebKit 338 tests: 334 passed, 4 expected WebKit skips, 0 failed; visual 28/28. |

## Evidence Paths

- `docs/art/painted-art-generation.md`
- `docs/art/painted-art-generation-prompts.json`
- `docs/art/qwen-image-2.1-painted-with-reference.api.json`
- `docs/art/qwen-image-2.1-painted-text-only.api.json`
- `tests/unit/painted-art-generation-record.test.ts`
- `docs/art/painted-art.md`, `docs/art/fidelity-checklist.md`, `docs/art/asset-conventions.md`, `README.md`
- Session-derived raw files were under gitignored `.conductor/art-raw/` and are not committed; this record captures all known prompts/settings/hashes and explicitly marks unknowns.

## Notes

- No `.conductor/goal.json` reactivation was performed for this tower decision turn.
- Human final-art approval remains pending at the tower merge gate; re-report `CONDUCTOR_REPORT ... status=awaiting-merge` with the new commit head after pushing and confirming PR CI.
