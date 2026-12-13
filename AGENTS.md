# Handover: Wardrobe

Notes for an AI coding agent (Codex or any other) taking over this repository. Read this first, then
`wardrobe/README.md`, which explains the architecture feature by feature.

## What this is

`wardrobe/` is a personal virtual-closet app: an installable PWA (React 19 + TypeScript + Vite 8,
Tailwind v4, Framer Motion, Zustand, Dexie/IndexedDB, vite-plugin-pwa, ONNX Runtime Web). It is
styled after iOS 26 "Liquid Glass" and is used mainly as a Home Screen app on an **iPhone (Safari)**.

- **No server, no accounts.** All data stays on the device in IndexedDB. Backup is a JSON file the
  user saves to Files/iCloud. Nothing about the user's closet leaves the phone except a coarse
  (rounded ~1 km) location sent to Open-Meteo for the weather, when the user turns that on.
- **Live site:** https://ahmed1atog.github.io/Ahmed1AtoG/ (GitHub Pages).

Features, all shipped: closet with on-device background removal (IS-Net, WebGPU/WASM) and a cutout
touch-up brush; Mix & Match row builder; free Canvas with a mannequin ("Model") to dress; saved
outfits gallery; calendar of what was worn, with stats and cost per wear; dress-for-the-weather;
backup/restore with a reminder; several closets (profiles) per device; resumable 47 MB model
download for offline use; WCAG 2.1 AA audited in light and dark.

## The user

- An amateur, not a developer. Explain in **simple Egyptian Arabic**, step by step, with technical
  terms left in English. Never assume they can run commands or read diffs.
- They **merge pull requests themselves**. Never merge or approve. Open a PR only when they ask (they
  usually say "yes" when offered one at the end of a change).
- **Do not add AI attribution** anywhere: no `Co-Authored-By` trailers, no "Generated with ..." lines
  in commits or PR descriptions. They asked for this explicitly.
- Be honest about limits and costs, and say plainly when something wasn't tested on a real iPhone.
- After every deploy, tell them to **close and reopen the app twice** to pick up the new version, then
  check the version number at the bottom of Settings. Warn them **never to clear Safari website data**:
  that deletes the closet. Suggest a backup before anything risky.

## Branches, CI and deploy

- Default branch: **`claude/inspiring-curie-uapb2r`** (the name is historical). Only this branch
  deploys: the `github-pages` environment rejects every other branch.
- Work happens on a feature branch, followed by a PR into the default branch. The user merges, and the
  merge deploys automatically through `.github/workflows/deploy-wardrobe.yml`:
  1. **build**: unit tests and `vite build` with `BASE_PATH=/<repo>/`.
  2. **e2e**: Playwright and axe.
  3. **deploy**: runs on the default branch only.
- The workflow runs on pushes to the listed branches and on every pull request that touches
  `wardrobe/`, so a PR from any branch is tested.
- The e2e job is pinned to `ubuntu-24.04`. On `ubuntu-latest` (26.04),
  `playwright install --with-deps` failed because the image's packages.microsoft.com apt source
  returned 403.
- After a merge, confirm that the deploy run on the default branch succeeded before telling the user
  the site is live.

## Working on the code

All commands run from `wardrobe/`:

```bash
npm ci
npm run dev        # dev server
npm test           # Vitest unit tests (~98)
npx tsc -b         # type check
npm run lint       # oxlint; 5 known warnings exist (useBlobUrl, ItemDetailSheet, ItemFields x3)
npm run e2e        # Playwright: builds, serves on :4173, iPhone 15 Pro viewport (~15 tests, ~1 min)
```

Before every PR, `npm test`, `tsc -b`, lint and the full `npm run e2e` must all pass.

Conventions:

- Prettier config is `wardrobe/.prettierrc.json` (no semicolons, single quotes, width 120). Format
  only the files you touch. Running Prettier over all of `src` reformats unrelated files.
- Bump the version string shown at the bottom of Settings (`src/screens/Settings.tsx`, currently
  `Wardrobe 0.7.1`) with each user-visible release. `package.json`'s version is not used.
- Write UI copy in English, in Apple-style Title Case for buttons, and keep it short.
- Keep components pure. The lint config flags `Date.now()` in render and set-state-in-effect; see
  `src/lib/useToday.ts` for the pattern used.
- Add an e2e test for any user-facing flow, plus unit tests for logic in `src/lib/`.
- `@playwright/test` is pinned to 1.63 to match a preinstalled browser in the previous environment.
  Upgrading is fine if your environment installs its own browser.

## Data: be careful

The user's closet exists only on their phone, so a bad migration loses real data.

- `src/data/repository.ts` is the only data access point. Dexie schema is at **version 2** (v2 added
  `wears`). Schema changes need a new `this.version(n)` with an upgrade, never an edit to an old one.
- Every record carries `id`, `updatedAt`, `deletedAt` (tombstone) and `syncedAt`. Delete by
  tombstoning. Restore merges by `updatedAt`.
- The backup format is at **version 2** (`src/lib/backup.ts`). Older files must keep restoring.
  Optional fields such as `Outfit.figure` and `Item.price` are fine, since spreads keep them.
- Profiles: each closet is its own IndexedDB database (`wardrobe` for the default,
  `wardrobe-<id>` for others). The profile list lives in localStorage under `wardrobe-profiles`.
  Per-closet localStorage keys get `storageSuffix(id)`. Add any new per-closet key to the cleanup
  list in `deleteProfile`.

## Gotchas learned the hard way

- **Service worker:** `src/lib/pwa.ts` checks for updates on focus and hourly. Precache covers
  js/mjs/css/html/svg/png. `.wasm` and `.onnx` are runtime-cached (CacheFirst, cache `ml-models`).
  The ONNX `.mjs` loaders must stay precached or offline cutouts break.
- **Model download** (`src/lib/bg/fetchModel.ts`):
  - It uses 4 MB HTTP Range pieces, kept in cache `model-parts`, and resumes after a drop.
  - It requests `?dl` so the service worker's `.onnx` rule doesn't intercept the range requests.
  - The finished file is put into `ml-models` under its plain URL.
- **WebGPU:** WebGPU needs ORT's asyncify wasm/mjs, and a GPU failure falls back to CPU. ISNet has
  a fixed 1024x1024 input; dynamic sizes fail.
- **Sheets** render through a portal to `document.body`. Inside a `Screen` they would sit under the
  tab bar.
- **Background removal is slow on CPU** (~15 s/photo). It hasn't been measured on the user's iPhone.

## State at handover

- **PR #6 (0.7.1, backup reminder):** open, CI green, waiting for the user to merge. This file and
  the workflow's PR trigger ride along in it.
- **Waiting on the user's real-device feedback:**
  - mannequin sizes with real photos (tune `FIT` in `src/lib/figure.ts`);
  - whether the resumable model download finishes on their iPhone, and whether the screen wake lock
    works;
  - cutout speed on iPhone;
  - whether the weather temperature looks right.
- **Decided against:** a 3D garment view (the free Figma Weave plan has no credits, and an
  image-to-3D mesh can't be worn by the mannequin anyway); AI virtual try-on (it needs a paid server
  API and would send photos off the device).
- **Possible next steps** (offer them; don't start unasked):
  - a one-finger resize handle on the canvas, offered after the user found two-finger pinch
    unfamiliar;
  - Roadmap Phase 5: accounts, cloud sync and AI tagging. This is a big change, because the app is
    deliberately serverless today.
