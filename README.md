# Bhakti Beats

Offline rhythm player and metronome for mridanga and kartal – a Progressive Web App.

URL: https://paulchristopher.github.io/bhakti-beats/

Concept and decisions: [CONCEPT.md](CONCEPT.md)

## Folders

| Folder | Content |
|---|---|
| `app/` | Source code of the app – edit here |
| `docs/` | Build output, published by GitHub Pages – do not edit by hand |
| `sources/` | Local working material (original sounds, UI design F3e, original logo/icons) – not in git, not published |
| `scripts/` | `build.mjs` (production build), `vendor.mjs` (copies Bootstrap to `app/vendor/`) |

## Development

1. Open `app/index.html` with **Live Server** in VS Code.
2. The service worker is not used on `localhost` / `127.0.0.1`, so changes are visible immediately.

## Test offline mode locally

```
npm run build
```

Then open `docs/index.html` with Live Server and add `?sw` to the URL, e.g. `http://127.0.0.1:5500/docs/?sw`.

## Publish

1. `npm run build`
2. Commit everything including `docs/` and push to `main`.
3. Once: GitHub → repository → Settings → Pages → "Deploy from a branch" → `main` / `/docs`.

## Update Bootstrap

Change the version in `package.json`, then:

```
npm install
npm run vendor
```
