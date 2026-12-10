# Wardrobe

A virtual closet and outfit builder: an installable web app (PWA) with an iOS 26 "Liquid Glass" design.

## Run

```bash
npm install
npm run dev      # dev server
npm test         # unit tests
npm run build    # production build + service worker
```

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

### Background removal
`src/lib/bg/` runs **U²-Netp** (Apache-2.0, 4.6 MB) with **ONNX Runtime Web** (MIT) in a Web Worker,
fully on-device. `BackgroundRemover` is an interface, so a stronger model or a server API can replace it.
Pipeline (`src/lib/process.ts`): EXIF-aware decode → 320×320 saliency mask → smooth upscale →
alpha refinement → crop to the garment → PNG cutout → Lab k-means dominant colors snapped to a fashion palette.
The ~15 MB WASM runtime and the model are cached by the service worker on first use.

## Roadmap
- [x] **Phase 0:** design system, app shell, tab bar, sheets, themes, data layer
- [x] **Phase 1:** closet catalog + add flow (on-device background removal, color extraction, filters)
- [ ] **Phase 2:** Mix & Match rows builder + outfit gallery
- [ ] **Phase 3:** canvas builder (gestures, image export)
- [ ] **Phase 4:** polish: backup export/import, accessibility, end-to-end tests
- [ ] **Phase 5:** accounts + cloud sync, AI tagging, calendar and statistics
