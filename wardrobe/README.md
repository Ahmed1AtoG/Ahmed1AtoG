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

### Background removal
`src/lib/bg/` runs **U²-Netp** (Apache-2.0, 4.6 MB) with **ONNX Runtime Web** (MIT) in a Web Worker,
fully on-device. `BackgroundRemover` is an interface, so a stronger model or a server API can replace it.
Pipeline (`src/lib/process.ts`): EXIF-aware decode → 320×320 saliency mask → smooth upscale →
alpha refinement → crop to the garment → PNG cutout → Lab k-means dominant colors snapped to a fashion palette.
The ~15 MB WASM runtime and the model are cached by the service worker on first use.

## Roadmap
- [x] **Phase 0:** design system, app shell, tab bar, sheets, themes, data layer
- [x] **Phase 1:** closet catalog + add flow (on-device background removal, color extraction, filters)
- [x] **Phase 2:** Mix & Match rows builder + outfit gallery (plus a design pass on Phase 1 screens)
- [ ] **Phase 3:** canvas builder (gestures, image export)
- [ ] **Phase 4:** polish: backup export/import, accessibility, end-to-end tests
- [ ] **Phase 5:** accounts + cloud sync, AI tagging, calendar and statistics
