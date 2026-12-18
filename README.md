# Bhakti Beats

Play-along for harmonium with mridanga and kartal rhythms – an offline Progressive Web App.

URL: https://paulchristopher.github.io/bhakti-beats/

## Folders

| Folder | Content |
|---|---|
| `app/` | Source code of the app – edit here |
| `docs/` | Build output, published by GitHub Pages – do not edit by hand |
| `sources/` | Local working material (original sounds and icons) – not in git |
| `scripts/` | `build.mjs` (production build), `rhythms-index.mjs` (checks the rhythms, writes `app/assets/rhythms/index.json`), `vendor.mjs` (copies Bootstrap to `app/vendor/`, with light colors only) |

## Development

1. Open `app/index.html` with **Live Server** in VS Code.
2. The service worker is not used on `localhost` / `127.0.0.1`, so changes are visible immediately.

## Rhythm collections

Each collection is a folder in `app/assets/rhythms/` named `<number> <Name>` (e.g. `3 Kirtan Simple`); the number sets the order in the list, only the name is shown. Inside are the rhythms as `<number>.json` (the number sets the order of the pads). Use sound names (e.g. `kartal-open`), not numbers.

After adding or changing a collection or rhythm:

```
npm run rhythms
```

This checks all rhythm files and writes `app/assets/rhythms/index.json` (do not edit by hand). `npm run build` does this automatically and stops if a rhythm has errors. Publish as usual; installed apps then show the update banner.

## Test offline mode locally

```
npm run build
```

Then open `docs/index.html` with Live Server and add `?sw` to the URL, e.g. `http://127.0.0.1:5500/docs/?sw`.

## Publish

1. Raise `APP_VERSION` in `app/js/version.js` (and `version` in `package.json`).
2. Optional: add a `<section data-version="…">` for the new version to `app/release-notes.html`. Users see it once after "Update now" ("What's new"); without a section no dialog appears.
3. `npm run build`
4. Commit everything including `docs/` and push to `main`.
5. Once: GitHub → repository → Settings → Pages → "Deploy from a branch" → `main` / `/docs`.

## Update Bootstrap

Change the version in `package.json`, then:

```
npm install
npm run vendor
```

## Contributions

Code contributions and pull requests are not accepted. Bug reports and ideas are welcome as issues (in the app: Menu → Report a problem).

## License

PolyForm Noncommercial 1.0.0, see [LICENSE](LICENSE).

**Terms of use** (as shown in the app's About dialog):

- Free for personal and noncommercial use, for example by religious communities and associations.
- Kirtans on a donation basis are fine, and so is an entry fee that covers costs such as room rent and small allowances for volunteers, including the organizer.
- Selling the app or using its code for commercial products is not allowed.

Bootstrap and Workbox are MIT licensed; the fonts Fraunces and Nunito Sans use the SIL Open Font License (`app/assets/fonts/`).
