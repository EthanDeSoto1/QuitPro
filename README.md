# QuiltPro

A quilt design app for one quilter. It is made for an iPad first, works with no network, and keeps every design on the device.

[PLAN.md](PLAN.md) is the source of truth for what gets built and in which order. [docs/decisions.md](docs/decisions.md) lists the choices the plan left open, and the one place the app differs from it.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22.12 or newer.

```bash
npm install
npm run dev
```

Open the address it prints. This mode reloads as you edit, but it has no offline support.

To try the real app, including offline use and updates:

```bash
npm run build
npm run preview
```

Open <http://localhost:4173>. After the first load you can stop the command and the app still opens.

## Checks

| Command | What it does |
| --- | --- |
| `npm test` | Tests the quilt math |
| `npm run typecheck` | Checks the types |
| `npm run test:e2e` | Tests the built app in Safari's engine at iPad and iPhone size. Run `npm run build` and `npx playwright install webkit chromium` first |

Run these before merging. GitHub does not run them by itself. The `Checks` workflow is switched off, and can be started by hand once it is switched on again.

## Try it on the iPad before the server is back

Offline use needs HTTPS, so opening your computer's plain address on the iPad is not enough. With Tailscale on both devices, run this on the computer while `npm run preview` is running:

```bash
tailscale serve --bg 4173
```

Use this only for testing. Saved designs belong to the web address they were made on, so real work should wait for the final address, or be moved with a backup once that exists.

## Put it on the home server

```bash
npm ci
npm run build
docker run -d --name quilt-app --restart unless-stopped \
  -p 127.0.0.1:8080:80 \
  -v "$PWD/dist:/usr/share/nginx/html:ro" \
  -v "$PWD/deploy/nginx.conf:/etc/nginx/conf.d/default.conf:ro" \
  nginx:stable-alpine
tailscale serve --bg 8080
```

To publish a new version later, pull the changes and run `npm ci` and `npm run build` again. The container serves the new files straight away, and the app shows "Update available".

## Where things are

| Folder | Contents |
| --- | --- |
| `src/domain` | Quilt math. Plain functions with no screens and no browser features |
| `src/app` | The frame around every screen: tabs, update banner, install guide |
| `src/data` | Saving on the device, undo and redo, backup and restore |
| `src/pdf` | Printed guides |
| `src/features` | One folder for each tab, and the block instructions in `guide` |
| `src/ui` | Shared buttons, icons, fonts and colors |
| `tests/golden` | Hand-checked blocks and quilts |
| `tests/domain` | Tests for each math file, including random designs |
| `tests/e2e` | Tests that drive the real app |
| `deploy` | Web server settings |

The fonts are Nunito Sans and Cormorant Garamond, cut down to Latin letters. Their licenses are beside them in `src/ui/fonts`.
