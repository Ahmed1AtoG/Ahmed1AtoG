# Wardrobe

A virtual closet and outfit builder: an installable web app (PWA) with an iOS 26 "Liquid Glass" design.

## Run

```bash
npm install
npm run dev      # dev server
npm test         # unit tests
npm run build    # production build + service worker
```

## Deploy
`.github/workflows/deploy-wardrobe.yml` tests, builds and publishes the app to GitHub Pages
at `https://<owner>.github.io/<repo>/` on every push that touches `wardrobe/`. One-time setup:
repository Settings → Pages → Source: **GitHub Actions**. The build reads `BASE_PATH` so assets,
the service worker and the PWA scope all live under the repo path; locally it stays `/`.

## Architecture

| Layer | Choice |
|---|---|
| UI | React 19 + TypeScript + Vite, Tailwind v4, Framer Motion |
| State | Zustand (UI state, persisted) |
| Data | Dexie / IndexedDB behind `src/data/repository.ts` |
| PWA | vite-plugin-pwa (offline, installable) |

The repository is the only data access point. Every record carries sync metadata
(`id` UUID, `updatedAt`, `deletedAt` tombstone, `syncedAt`), so cloud sync can be added
later as a sync engine without touching the screens.

### Liquid Glass
`.glass` in `src/styles/index.css` combines a translucent fill, backdrop blur and saturation,
a specular rim and a drop shadow. Real refraction (an SVG displacement map inside
`backdrop-filter`) is enabled only in Chromium, because Safari doesn't support it.
`prefers-reduced-transparency` falls back to solid materials.

### Visual direction
- **Glass is for controls; clothes sit on the content layer.** Garments rest on quiet porcelain
  plinths (`.tile` + `.tile-floor` contact shadow) with catalog-style captions underneath.
- **The clothes are the only color.** Primary actions and selected states use ink
  (`--ink`: black in light, white in dark), not a brand tint.
- **The ambient light comes from your closet.** `src/lib/ambient.ts` picks the three most present
  chromatic colors and writes them to `--closet-1..3`; the blurred light behind the glass uses them
  (lifted toward white in light mode).

### Mix & Match (Phase 2)
`src/screens/Create.tsx` stacks one snapping carousel per row (`src/ui/SwipeRow.tsx`); the centered
piece of each row is the pick. Builder state (rows, picks, locks) is persisted in `src/state/builder.ts`.
- Rows follow body order; a dress replaces the top and bottom rows (`rowsWith`). Rows are sized from
  the viewport so the whole outfit is visible without scrolling.
- **Shuffle** (`src/lib/outfit.ts`) changes every unlocked row and keeps the look to one statement
  color when it can. **Style It** on an item opens the builder around that piece, with its row locked.
- Saving stores the item ids plus a PNG flat-lay preview (`src/lib/collage.ts`). The gallery and outfit
  sheet draw the same flat-lay live (`src/lib/flatlay.ts`), so pieces deleted from the closet drop out.

### Canvas
Create → **Canvas** lays pieces out freely (`src/screens/CanvasPanel.tsx`, `src/ui/CanvasBoard.tsx`):
one finger drags, two fingers pinch and rotate, the toolbar changes layer order, and every change can be
undone. Layers are `{itemId, x, y, scale, rotation, z}` in board fractions (`src/lib/canvas.ts`), kept in
`src/state/canvas.ts`. A tapped-in piece lands where it would sit in a flat-lay of the whole outfit,
at true size. Outfits saved from the canvas keep their layers and reopen for editing; **Share** renders a
1080×1350 PNG.

**Model** (on by default) dresses a plain mannequin, like a paper doll (`src/lib/figure.ts`,
`src/ui/Figure.tsx`): each tapped piece snaps to where it's worn at a size that fits the body (a top
hangs from the shoulders, trousers from the waist, shoes stand on the floor), replaces a piece of the
same kind (a dress replaces a top and bottom), and slides into the stack by how it's worn. Pieces can
still be moved and resized by hand. Outfits remember the model (`figure`) in cards, previews and shares.

Flat-lays size each piece by its real-world width (`LAID_WIDTH` in `src/lib/flatlay.ts`) and its photo's
shape, so a shirt is wider than a pair of shorts whatever the photos' framing.

### Backup
Settings → **Back Up Now** writes one JSON file with every piece, outfit and photo (`src/lib/backup.ts`).
**Restore** merges it by `updatedAt` (newer wins, deletions included), so restoring twice is harmless.
The app also asks the browser to keep its storage (`navigator.storage.persist()`).

### Closets (profiles)
Several closets can live on one device, for example one per person (`src/data/profiles.ts`). Each has
its own IndexedDB database (the first keeps the original name, `wardrobe`) and its own builder and
canvas state; theme and weather are shared. The list is in localStorage, so the right database opens
before anything renders, and switching reloads the app into the other closet. Backups carry the
closet's name and are named after it. **Open Backup as New Closet** restores a file into a closet of
its own instead of merging it.

### Background removal
`src/lib/bg/` runs **IS-Net general-use** (DIS, Apache-2.0) with **ONNX Runtime Web** (MIT) in a Web
Worker, fully on-device. The weights are stored as per-channel int8 and dequantized on load: 47 MB
instead of 176 MB, with masks matching the full model (IoU > 0.999 on test photos). It runs on the GPU
(WebGPU) when there is one and on the CPU (WASM) otherwise, which takes about 15 s a photo on a laptop
core. If the large model can't load or run, the small **U²-Netp** (4.6 MB) takes over.
`BackgroundRemover` is an interface, so a server API could replace it.

Pipeline (`src/lib/process.ts`): EXIF-aware decode → 1024×1024 mask → smooth upscale → alpha
refinement → stray-blob removal → crop to the garment → PNG cutout → Lab k-means dominant colors
snapped to a fashion palette. Images that are already cut out (iPhone's **Copy Subject**, pasted with
**Paste Cutout**, or a transparent PNG) skip the model and keep their own edges.
The model and runtime are cached by the service worker on first use, with a progress bar while they download.

Already-cut-out pieces can be fixed by hand (`src/screens/CutoutEditor.tsx`): Erase and Restore
brushes, pinch to zoom, undo, and Redo Cutout. New items store `cutoutBox`, where the cutout sits in
the photo, so Restore can bring back the original pixels; older items are cut again when touched up.
Settings → Background Removal downloads the model ahead of time, so adding pieces works offline.

### Calendar and stats
The Calendar tab logs what was worn each day (`Wear` records, one per date, in their own table and in
backups). `src/lib/stats.ts` works out most worn, not worn lately and cost per wear (items can have a
price). Outfits have **Wore It Today**.

### Weather
Mix & Match can dress for today's forecast from [Open-Meteo](https://open-meteo.com) (no account or
key). The location is rounded to about 1 km before it's sent (`src/lib/weather.ts`). The day's feel
picks a band (hot, warm, mild, cold); pieces whose seasons don't suit it are skipped, and a layer is
added when it's cool or likely to rain. Pieces with no seasons count as all-year.

## Tests
- `npm test`: unit tests (Vitest) for the data layer, backup, layouts, stats, weather and brushes.
- `npm run e2e`: Playwright drives the production build on an iPhone-sized screen. It covers adding
  a piece from a photo with the real model, touch-up, editing, Mix & Match, Canvas, the calendar,
  weather (with a mocked forecast), and backup and restore. It also runs a WCAG 2.1 AA audit (axe)
  of every tab and sheet in light and dark mode. CI runs both before deploying.

## Roadmap
- [x] **Phase 0:** design system, app shell, tab bar, sheets, themes, data layer
- [x] **Phase 1:** closet catalog + add flow (on-device background removal, color extraction, filters)
- [x] **Phase 2:** Mix & Match rows builder + outfit gallery (plus a design pass on Phase 1 screens)
- [x] **Phase 3:** canvas builder (gestures, image export), true-size flat-lays, stronger background removal
- [x] **Phase 4:** backup and restore, cutout touch-up, calendar and stats, weather, accessibility, end-to-end tests
- [ ] **Phase 5:** accounts + cloud sync, AI tagging
