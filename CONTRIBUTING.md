# Contributing to agent-badges

Thanks for helping. This file is for people working on the code; [README.md](README.md) is for people using the tool, and [AGENTS.md](AGENTS.md) is the dense version of this file for AI agents (it lists every project contract and the test that enforces it).

The project has one rule above the others: the docs and the code are one thing. Anything a doc states is checked by a test, so if you change behavior, update the doc and the test together.

## Setup and commands

Requires Node.js 22.15 or later. Browser checks also need Google Chrome, found automatically (set `CHROME_PATH` if it lives elsewhere). Browser scripts launch it through `scripts/browser.mjs`.

```bash
npm install
npm run collect          # collect local data into ~/.agent-badges (the dev server injects it)
npm run dev              # http://localhost:5173 (the badge wall)
npm test                 # unit, CLI end-to-end, contract and docs tests
npm run build            # dist/index.html and dist/year.html, both free of personal data
npm run build:site       # dist-site/ with Mint, legacy redirect, demo wall and sample yearbook
npm run check:pack       # pack, install into a temp folder, and run the CLI
npm run check:shelf      # shelf / profile end to end with fake logs (run build first)
```

Contract tests only look at files tracked by git, so `git add` new files before running `npm test`.

Browser checks:

- `npm run check:browser` drives the app in a real browser on sample data: every badge on both walls gets a thumbnail, plus drag snapping, PNG export, the profile view and phone layout, with no console errors. It saves screenshots of the walls, not of every badge (use `peek.mjs` for those). Start the dev server on port 5199 first: `npx vite --port 5199`.
  CI runs `desktop`, `collection`, `heatmap`, `medals`, `sharing`, `mobile` and `variants` in parallel on separate runners. To reproduce one group locally, run `CHROME_GL=software npm run check:browser -- http://localhost:5199/ screenshots collection`. Each group prints its elapsed time and check count.
- `npm run check:year` opens the yearbook offline in Chrome. Run `npm run build` first. Use `/year.html` on the dev server for the sample only.
- `npm run check:site` serves `dist-site/` under `/agent-badges/` after `npm run build:site`. Check the Mint homepage, setup commands, privacy, `demo/` and `year.html` in both languages. The `#agent` link opens the plugin dialog, `#year` goes to the Traces cover and `#privacy` goes to the note below the setup buttons. Test the cover medal landing on the gold stamp and scrolling back. With reduced motion the cover and setup appear in sequence without the moving medal. Older `guide.html` links should reach those same destinations and keep the selected language.
- `node scripts/assets.mjs` regenerates the README images from sample data (dev server on 5199). To refresh the Mint collection thumbnails, run `node lab-assets/mint/bake.mjs lab-assets/mint/plates <scratch-directory>` from the repository root.
- `node scripts/visual.mjs capture <dir>` saves badge images from the studio, wall, shelf, Mint collection and inspector. The Mint captures use the decoded WebP thumbnails at their native size. Capture before and after a refactor, then run `node scripts/visual.mjs compare <before> <after>`. Any differing pixel fails. Use a real GPU and the dev server on 5199. Sample data follows today's date, so capture both on the same day. CI runs `check:browser` and `check:site` with software rendering (`CHROME_GL=software` reproduces that locally).

Useful URL parameters on the wall: `?source=mock` (sample data), `?lang=en|zh`, `?brand=codex`, `?theme=light|dark`, `#<badge-id>` (open a badge), `?preview=unlocked&tier=2` (preview every badge unlocked at a given tier). Dev-only page: `/tools/studio.html` (asset studio).

## Project layout

```
src/
├─ engine/    badge engine: shapes, materials, relief, text, tiers, validation (no brand knowledge)
├─ brands/    the tool registry (index.js) and one folder per tool: palette, launch date,
│             one file per badge grouped by series
├─ data/      per-tool metrics and rules, shared rules, normalization, daily series, sample data
├─ collect/   local collectors and the ledger files (used by the CLI)
├─ share/     public page data, page data injection, publish, receiving the profile image (used by the CLI)
├─ cli/       argument parsing and help, terminal summary, page HTML, local server, commands/
├─ viewer/    stage, wall, inspector, heatmap, poster, shelf, i18n, badge renderer, snapshot and export
├─ app/       the wall page, one module per panel; src/main.js composes them
├─ styles/    wall CSS by component; src/style.css imports them in order
├─ yearbook/  Traces, the offline annual book and landscape print
├─ site/      yearbook presentation and commands for the homepage
└─ project/   the Agent Badges logo
landing.html, lab-assets/mint/  Mint homepage, collection, Traces and setup with inline privacy notes
guide.html    redirect for older homepage links
bin/          the CLI entry (thin wrapper around src/cli/main.js)
tools/        dev-only pages: studio.html and studio/ (asset studio)
scripts/      build, check, screenshot and asset scripts
tests/        Vitest suites, including contracts.test.js and docs.test.js
skills/       the user-facing agent skill, shipped with the plugin
.agents/skills/              contributor skills for this repo (add-badge); .claude/skills/ links here
.claude-plugin/              Claude Code plugin and marketplace
plugin.json, .agents/plugins/  Codex plugin and marketplace
```

Layers only import downward: `engine` stands alone, `brands` imports nothing else, `data` reads `brands`, `collect`, `share` and `cli` build on those, `viewer` adds `engine` and three.js. `app`, `site`, `yearbook`, `project` and `tools` are entry points and may import anything. The CLI side (`brands`, `data`, `collect`, `share`, `cli`) uses only Node built-ins, and the npm package ships only what `package.json` `files` lists. `tests/contracts.test.js` and `tests/package-files.test.js` enforce this.

## Traces yearbook

To preview the synthetic 2026 edition without reading real records, run `npm run build` and then `node bin/agent-badges.mjs year --sample`. Use synthetic histories in tests and screenshots. Never check in a private HTML file.

1. **Read a snapshot.** `src/collect/snapshot.js` scans logs or reads saved ledgers at a fixed local date. Ordinary collection and opening the local wall call `commitSnapshot`. The `year` command must leave ledgers, backups, caches and badge progress unchanged. Stop on a failed source. Only an explicit sample request may use synthetic data.
2. **Build the private payload.** The CLI and wall share `buildYearbook(ledgers, year, asOf)` in `src/data/yearbook.js`. Preserve its allowlist in `src/data/annual/payload.js`. Recalculate tiers through the cutoff before selecting that year's badges. Export one year of daily token and turn counts, dated achievements, monthly aggregates and coverage. Keep paths, identities, raw ledgers and hashes out of the HTML.
3. **Reconstruct facts.** `annualFacts` in `src/data/annual/facts.js` returns a read-only model keyed by tool ID. A record can exist without usage. Usage needs tokens or conversation turns. Streaks require turns and shared conversation days require turns in both tools. Count a planning date only once across tools. Check coverage before using incomplete months.
4. **Select scenes.** `analyze` and `compose` in `src/yearbook/story/` turn facts into a reading sequence. Give each work in `mirror/` an `id`, `select`, `describe` and `paint`. Return no selection when evidence is insufficient. Register the work with a new stable plate number in `story/registry.js` and test its thresholds and ordering. Keep selection independent of locale, viewport and rendering. Let `runtime/` own scene transitions and resource cleanup.
5. **Separate preview from publication.** Only the loopback wall gets a session credential. Its preview reuses the open wall's snapshot and accepts only the year, tools and language. Saving is optional and happens in the browser. Website templates, exported walls and public profiles must never receive local preview credentials. The shareable PNG renderer takes landscape pixels and a year only.

Run `npm test`, `npm run build`, `npm run check:year` and the relevant entry checks below. Exercise a sparse history and a token-only history as well as the full sample. See `tests/yearbook-personas.test.js` for the synthetic acceptance cases.

## Extending agent-badges

### Adding a badge

The [`add-badge` skill](.agents/skills/add-badge/SKILL.md) walks through this step by step (agents pick it up automatically). In short:

1. **Badge file:** `src/brands/<tool>/<series>/<badge-id>.js` holds its config, its own pixel art and its text (`title`/`description` in Chinese, `en` in English).
2. **Series index:** add one line to the series' `index.js`; that order is the order on the wall.
3. **Rule:** add `'<badge-id>': (ctx, badge) => …` to `RULES` in `src/data/<tool>-metrics.js` (or to `COMMON_RULES` in `src/data/metrics-common.js` when both tools have the badge). Read the threshold from `badge.criteria.target` or `badge.tiers`; never write the number in the rule. One-time badges use `criteria: { target, unit?, dynamic? }`; tiered badges put thresholds in `tiers` and have no `criteria`.
4. **Sample data:** add an entry to `src/data/mock-<tool>.js` so the demo shows it (`target` can be left out).
5. **Review and checks:** screenshot it, get a human design review, run the checks below, and update the counts in both READMEs.

### Building blocks

```
src/brands/
├─ shared/        layout.js (round medal, text ring, medallion), parts.js (terminal, fireworks,
│                 lantern, calendar…), top-tier.js (the three top-tier designs), pixel-art.js, text.js,
│                 display-states.js (display states for the landing page and studio)
├─ claude-code/   brand.js (palette), mascot.js (the pixel mascot), app-icon.js (feature family),
│                 medal.js, milestones/ habits/ features/ limited/
└─ codex/         brand.js, mark.js (the Codex mark), feature-frame.js, medal.js, the same four series
```

- **Quickest start:** `medal({ bottom, shape, metal, band, disc, art })` from the tool's `medal.js` builds a round medal: metal rim, an edge line that follows the outline, a text ring and a center disc. It sizes the content to the outline, so star, flower and shield shapes keep their breathing room. Draw `art` for a disc of radius 0.56.
- **Shapes:** `circle` (optionally `reeded`), `polygon`, `starburst`, `flower` (round petals with rounded notches), `shield`, `gear`.
- **Materials:** `enamel`, `polished-metal`, `brushed-metal`, `ceramic`, `anodized`, `holographic`, `crystal`.
- **Relief:** `capsule`, `circle`, `ring`, `contour` (a line that follows the badge outline), `pixels` (ASCII art, `'#'` is solid), `rounded-rect`, `text-arc`, `text`, `gem`, `path` (SVG).
- **Patterns:** `pattern: 'sunburst' | 'rings'` on the `face` layer or on a relief.
- **Stacking:** a relief's `z` lifts it above the face, for example to sit art on the center disc.
- **Back:** `backRelief` takes relief items for the back plate, same rules as `relief`; `back: { material, color, engraving: false }` leaves out the engraved text (the completionist badge does both).
- **Geometry budget:** `segments: { curve, bevel }` on a relief sets its curve and bevel segments (defaults 30 and 4; `text-arc` 9 and 2; not for `text` or `gem`). Use fewer only for tiny, repeated pieces such as beads and mosaic tiles; keep `bevel` at 4 for anything that catches light. `share: true` builds one geometry for items that differ only in `center` and places each mesh at its center; smoothing then happens at the origin, which softens bevel highlights, so it suits pieces that are animated in place rather than seen up close. Wall badges use neither.
- **Tiers:** `tiers: [{ threshold, metal, label, accent? }]`, then use `'$metal'`, `'$accent'` and `'{label}'` in the design. `withTopTier` / `topTierFromLast` from `shared/top-tier.js` turn the top tier into the three random designs (Ivory Gold, Onyx Gold, Sapphire).
- **Hidden:** `hidden: true` shows a pixel question mark and `???` until it is earned.
- **Coordinates and colors:** the badge center is the origin and its outer radius is about 1; colors are palette keys, not hex values.

Configs are validated at startup (`src/engine/validate.js`), and mistakes show up on the page in dev mode. To look at one badge while designing:

```bash
node scripts/peek.mjs "http://localhost:5199/?preview=unlocked" out.png <badge-id> [angle]
```

Pass `3.14159` as the angle for the back; `hold:0.6` pins the badge at an angle to check the sides of holographic and other materials.

### Adding a tool

`src/brands/index.js` is the only tool list. Everything else either derives from it (the CLI `--brand` check and help, `BRAND_INFO` in `src/cli/summary.js`, the dev server's data injection, `scripts/assets.mjs`) or keeps its own table keyed by tool id, which `tests/contracts.test.js` checks against the registry. A new tool `<id>` needs:

1. `src/brands/<id>/`: `brand.js` (`id`, `name`, `launchDate` for the tool-birthday badge, `palette`, `ui`, `engraving`), `index.js` (default export: all badges; `SERIES`), `medal.js`, `completionist.js` and one folder per series with one file per badge.
   - `palette` needs `background` and `graphite` (checked by `validateBrand`), plus the keys the completionist badge uses: `pewter`, `bronze`, `silver`, `gold` (stage metals), `stage` (same value as `pewter`; only the live coin's animation recolours it), `midnight` (band and back disc), `sand` (front disc), `ghost` (unlit mosaic), `dimBand` (stamps not reached yet), `primary` and `ivory` (sparks), and whatever the kit's own parts use (Claude Code: `primary`, `ink`; Codex: `ramp0`…`ramp15`, the mark's gradient keys and `snow`).
   - `completionist.js` is the completionist kit (layout in `src/brands/shared/completionist.js`): default export `{ id, name, tiles, crown, separator, hero, accent, eyes? }`. `tiles()` returns the mosaic pieces in reveal order, each `{ center, lit, ghost }` (relief items); `crown(look, y?)`, `separator(x, look)` and `hero()` return relief items; `accent` is `{ material, color }`; `eyes()` is optional. Copy one of the existing kits. Without it the overview fails to mount (`completionistItem` in `src/app/overview.js` reads it).
2. `src/brands/index.js`: add `{ brand, badges, series, completionist }` to `BRANDS`.
3. `src/collect/<id>.js` exports `BRAND_ID`, `TURNS_FIELD` (the user's conversation count), `scan({ env, home, asOf, onProgress })` and the existing `collect` wrapper. A scan reads only allowlisted metadata and returns `{ brandId, ledger, progress, cache }` without writing. Return `null` if the tool is absent and propagate read errors. Optionally call `onProgress(done, total)` after each file.
4. Add the module to `COLLECTORS` in `src/collect/snapshot.js`, re-exported by `src/collect/index.js`. Register the tool's turn field and badge computation in `annualRules` in `src/data/annual/payload.js`. Check the two-color artwork's `channelIds` in `src/data/annual/calendar.js` before changing any visual mapping.
5. `src/data/<id>-metrics.js`: fact extraction (one function per log source, named after it), `aggregateDays` (facts into the daily ledger), `mergeLedger` (fresh days into the saved ledger), `RULES` (one per badge id, built from `COMMON_RULES` and `birthdayRule(brand.launchDate)` in `src/data/metrics-common.js`) and `computeProgress = createComputeProgress(RULES, isActive, '<this file>')`.
6. `src/data/mock-<id>.js`: exports `BRAND_ID`, `MOCK_DAILY` (heatmap sample settings) and a default function returning sample progress.
7. `src/data/progress.js`: add the mock module to the list `DATA_SOURCES` is built from.
8. `package.json` `files`: add `src/data/<id>-metrics.js` (`tests/package-files.test.js` fails otherwise).
9. Tests: a leak test that plants secrets, prompts and paths in fake logs and checks none reach the output (see `tests/claude-code-metrics.test.js`); add the tool to the per-tool maps in `tests/contracts.test.js` (`METRICS`, `baseDay`) and `tests/layout.test.js`.
10. Docs: the README badge counts and the "How badges are counted" table (`tests/docs.test.js` checks the counts and the launch date).

Pull requests welcome.

## Design principles

1. **Inside follows outside.** The thin edge line follows the outline (`contour`); a round edge line belongs on round badges only.
2. **Breathing room.** Text rings and discs keep at least 6% of the radius from the edge.
3. **Calm outlines.** At most 8 sides (beyond that, use a circle); lobed shapes use a few broad lobes, and one outline never mixes sharp and round corners.
4. **Series feel.** Features use the tool's feature family; other series pick shapes that suit the theme.

`tests/layout.test.js` checks principles 1 and 2 on every badge, tier and top-tier design. Older badges that predate them are on its `LEGACY` list until each one is redesigned; don't add to that list. Principles 3 and 4 are checked in design review.

## Before you open a pull request

- [ ] `npm test` passes.
- [ ] `npm run build` passes, and the checks for what you touched pass (see the table in [AGENTS.md](AGENTS.md#workflows)): `check:year` for Traces, `check:browser` for badges and the wall, `check:pack` for the CLI and `files`, `check:shelf` for `shelf` / `profile`, `build:site` + `check:site` for the landing page.
- [ ] New or changed badges: screenshots front and back, reviewed by a human.
- [ ] No new data leaves the allowlist: no prompts, arguments, paths, file contents or credentials. A new ledger field comes with a leak-test case.
- [ ] README (English and Chinese) updated if users see the change. Code comments and test names follow the existing Chinese style.
- [ ] No videos or personal data committed.

## Releasing a yearbook

Keep the npm version, lockfile and both plugin manifests in sync. Run the checks above. For a candidate, run `npm pack --ignore-scripts --pack-destination release-out` after building and testing. Verify the resulting archive with `npm run check:pack -- <archive.tgz>`. Set `TRACES_PACKAGE` to the absolute path of its extracted `package` folder for `npm run check:year`. Use an installed browser with `TRACES_BROWSER=chrome`, `firefox` or `webkit`. Record the commit, SHA-512 integrity, platform results and any missing device checks outside the package.

Push only with explicit authorization. Let the candidate branch finish CI before authorizing a release tag. A matching tag invokes the same CI for both automatic and manual releases. That run builds one archive, tests its exact bytes on each OS and in each browser, then publishes the verified archive with provenance. Never publish from a workstation.

Install the published version in a clean directory and verify its integrity and offline reading before merging into main. Check the deployed root, setup dialogs, legacy guide redirects, demo and yearbook. Verify both plugins on a clean install and an upgrade. Stop rollout on privacy, counting, packaging or rendering failures. Keep the previous site and stable npm version available for rollback.
