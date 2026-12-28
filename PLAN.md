# Quilt designer PWA build plan

Dec 28, 2026 · @Ethan

## Summary

Build an iPad-first, offline-first PWA that lets one quilter design her own quilt blocks and appliqué, plan a full quilt with photos of fabric she owns, and get exact cutting instructions, yardage and full-size printed templates. The block designer matters most: when time or scope conflicts, protect it.

**The user:** the owner’s wife, a quilter with an iPad, an iPhone and a PC. She sews appliqué by cutting the piece out, laying it on the fabric and stitching it down by machine. The iPad comes first; the other two must open the app without breaking.

**Decisions already made**

1. Blocks snap to a grid of standard quilting units. They are not freehand, because every unit must be cuttable and sewable.
2. Appliqué is freehand and sits in a layer on top of the pieced block.
3. All data lives on the device first. The app must be fully usable with no network after the first load.
4. All piecing math uses whole numbers of eighths of an inch, never decimals.
5. Templates are delivered as PDFs drawn at true size, not as printed web pages.

**Rules for the coding agent**

- Work one phase at a time, in order. Stop at the end of each phase and show that its “done when” checks pass.
- Write the math in `src/domain` as pure functions with tests before building any screen that uses it.
- Never invent a cutting formula. If a case is not covered under Quilt math, show “not supported yet” and ask.
- Keep code simple and beginner-friendly, with clear names and no code comments. The owner is an IT student who will maintain it.
- Ask before adding a dependency that is not listed under Tech stack.

## Scope

Version 1 covers everything from an empty grid to a printed cutting guide. Anything that needs angled layouts, a server or outside data waits.

| Area | Version 1 | Later | Not planned |
| --- | --- | --- | --- |
| Blocks | Design, edit, recolor, resize, duplicate, starter library | Curved units, foundation paper piecing | Freehand pieced shapes |
| Instructions | Cutting list, step diagrams, PDF | Precut-friendly cutting (charm squares, jelly rolls) | Video steps |
| Quilt planner | Straight rows, sashing, borders, baby to king | Diagonal (on-point) layouts | Longarm quilting files |
| Appliqué | Draw, layer, place on blocks or the quilt, print | Needle-turn templates, SVG export for cutting machines | Machine embroidery files |
| Fabric | Photo, crop, true scale, yards owned | Perspective and color correction, cost tracking | Shopping links |
| Data | On-device storage, backup and restore file | Sync across iPad, iPhone and PC | Public accounts, social sharing |

## Screens and features

The app has five tabs: Blocks, Appliqué, Quilts, Fabric and Settings. Every editor autosaves within one second of a change and has undo and redo for at least 50 steps.

### Block designer

The quilter picks a grid, picks a unit, picks a fabric, and taps cells.

- **Grid:** 2×2 to 8×8. The cell’s finished size is a multiple of ¼" from 1" to 6", and the block size shown is grid × cell. A 5×5 grid offers 10", 12½" or 15", never 12".
- **Units:** square, rectangle, half-square triangle, quarter-square triangle, three-triangle unit, flying geese.
- **Fabric slots:** the block stores slots A, B, C and so on, not fixed fabrics. This lets one saved block be recolored anywhere without copying it.
- **Tools:** place, paint one patch, erase, rotate 90°, flip, fill row, repeat one quarter with four-way symmetry.
- **Actions:** name, duplicate, resize, delete with undo, and a grayscale toggle to check contrast.
- **Starter library:** at least 12 traditional blocks that open as editable copies.

Accepted when she can build a Sawtooth Star from a blank 4×4 grid by touch alone, close the app, reopen it offline, and find it saved.

### Block instructions

- Cutting list grouped by fabric, largest pieces first.
- Numbered steps with a diagram each: make units, join sections, final size check.
- Quantity selector, so the list can cover one block or thirty.
- Large-text sewing view with steps she can tick off, plus a PDF.

### Appliqué designer

- Draw closed shapes with Apple Pencil or finger, then drag points to adjust.
- Starter shapes: circle, oval, heart, leaf, petal, stem, star, and letters.
- Trace over an imported photo or sketch at adjustable opacity.
- Reorder layers, group, mirror, rotate, resize by typed inches.

### Quilt planner

- Choose a size, block size, sashing width and up to three borders. The finished size updates live.
- Drag blocks in, rotate them, fill a row or the whole quilt, or alternate two blocks.
- Map each block’s slots to real fabrics, and swap a fabric everywhere at once.
- Place appliqué on a block, across blocks, or on a border.
- Views: color, grayscale, and block outlines only.
- Project status: planning, cutting, sewing, quilting, finished.

### Fabric and yardage

- Add fabric by photo or solid color, with a name and yards owned.
- Each quilt shows needed, owned, and yards to buy for every fabric, plus binding, backing and batting.

### Settings

- Usable fabric width, extra percentage, binding strip width, paper size, printer correction, backup and restore.

## Tech stack and architecture

Version 1 is a static single-page app with no server code. Vite is a better fit than Next.js here, because nothing is rendered on a server and the app has to work offline.

| Need | Use | npm version on Dec 28, 2026 |
| --- | --- | --- |
| Build | Vite, TypeScript | 8.4.6, 7.1.2 |
| UI | React, Tailwind CSS, React Router | 19.3.1, 4.3.5, 8.5.5 |
| Editor state and undo | Zustand | 5.1.1 |
| On-device database | Dexie, dexie-react-hooks | 4.4.7, 4.4.0 |
| Offline and install | vite-plugin-pwa | 2.0.0 |
| PDF | pdf-lib | 1.17.1 |
| Validation | Zod | 4.6.7 |
| Backup file | fflate (zip) | 0.8.4 |
| Tests | Vitest, fast-check, Playwright | 5.1.2, 5.0.1, 1.66.1 |

Use these or newer compatible versions, and commit the lockfile. If TypeScript 7 conflicts with a tool, drop to the latest version that tool supports and note it in the README.

**How data flows**

1. An editor screen changes a design record in the Zustand store.
2. The store autosaves the record to Dexie.
3. `src/domain` turns the record into pieces, then cuts, steps and yardage.
4. Screens draw those results. The PDF writer draws the same results at true size.

Cuts, steps and yardage are always recalculated and never saved, so they cannot drift from the design.

```text
src/
  domain/        pure functions, no React, no browser APIs
    units.ts         eighths-of-an-inch math and fraction labels
    pieces.ts        design to pieces
    cutting.ts       pieces to cuts
    assembly.ts      block to sewing steps
    yardage.ts       cuts to yards
    applique.ts      paths, bounds, mirroring, page tiling
  data/          Dexie schema, migrations, backup and restore
  pdf/           cutting guide, templates, placement guide
  features/      blocks, applique, quilts, fabric, settings
  ui/            shared buttons, dialogs, toolbars
tests/
  golden/        hand-checked blocks and quilts
  e2e/           Playwright on WebKit at iPad size
```

**Drawing**

- Use SVG for the block and appliqué editors, with fabric photos as SVG patterns sized in inches.
- Use one canvas for the quilt planner. Draw each distinct block and coloring once to an offscreen image, then stamp it. A queen quilt of 72 Sawtooth Star blocks has 1,224 patches, which is slow as live SVG.

**Look**

Match the existing Thistle & Thread site: linen `#FAF4EA` background, ink `#493A31` text, rose `#BE7B77` accent, deep sage `#6E835C` for confirm, Cormorant Garamond headings, Nunito Sans body. Self-host the fonts so they work offline. Keep the canvas area plain white so fabric colors look true.

## PWA and iPad requirements

The installed iPad app is the real product. Test on the actual iPad at the end of every phase, because desktop browsers and simulators miss touch, Pencil and storage problems.

**Install and offline**

- Manifest with name, `display: standalone`, theme colors, 192 and 512 px icons, a maskable icon, and an Apple touch icon.
- Precache the whole app shell, including fonts. After one online load, every feature works in airplane mode.
- Safari does not offer an install button. When the app is open in a browser tab, show a short guide: Share, then Add to Home Screen.
- Treat Safari and the installed app as separate storage. Ask her to install before she creates anything.
- When an update is ready, show “Update available” and let her choose. Never reload while an editor is open.

**Protecting her work**

- Call `navigator.storage.persist()` and show the result in Settings. By default WebKit storage can be cleared, and persistent mode is [granted by heuristics such as being opened from the Home Screen](https://webkit.org/?p=14403).
- Provide a one-tap backup: a zip with all records and photos, saved to Files or iCloud Drive.
- Remind her when the last backup is over 14 days old and something has changed.
- Restore must preview what is in the file, then offer merge (the newest edit of each record wins) or replace.

**Touch and Pencil**

- Use Pointer Events and set `touch-action: none` on editor surfaces only.
- One finger or Pencil edits. Two fingers pan and zoom.
- Once a Pencil is seen, fingers only pan and zoom, so a resting palm draws nothing.
- Read `getCoalescedEvents()` where available for smoother lines.
- Touch targets are at least 44×44 px. Nothing depends on hover.
- Support portrait, landscape and Split View. The layout must still work at iPhone width.

**Camera and sharing**

- Take photos with a file input that accepts images. No custom camera screen is needed.
- Deliver PDFs with `navigator.share({ files })`, after checking `canShare`. It [must be called directly from a tap](https://web.dev/articles/web-share), so build the PDF first and then enable the Share button. Fall back to a download link on the PC.

**Hosting**

Serve the built files from an nginx container on the home server, bound to localhost, with Tailscale in front for private HTTPS:

```bash
docker run -d --name quilt-app --restart unless-stopped \
  -p 127.0.0.1:8080:80 -v "$PWD/dist:/usr/share/nginx/html:ro" nginx
tailscale serve --bg 8080
```

- This follows [Tailscale’s Docker guide](https://tailscale.com/docs/solutions/host-private-server-docker). The iPad needs Tailscale only for the first load and for updates.
- Choose the final web address before she starts using the app. Browser storage is tied to the address, so changing it later means a backup and restore.
- nginx must return `index.html` for unknown paths, and must not cache `index.html`, the manifest or the service worker.

## Data model

Five record types and one settings record cover version 1. Every record except settings carries sync-ready fields from the first day, so adding sync later needs no migration of her designs.

```ts
type Eighths = number
type Rotation = 0 | 90 | 180 | 270
type SlotId = string

type RecordBase = {
  id: string
  createdAt: string
  updatedAt: string
  deletedAt: string | null
  schemaVersion: number
}

type UnitKind =
  | 'square' | 'rectangle' | 'hst' | 'qst' | 'threeTriangle' | 'flyingGeese'

type Unit = {
  id: string
  kind: UnitKind
  row: number
  col: number
  rowSpan: number
  colSpan: number
  rotation: Rotation
  slots: SlotId[]
}

type Block = RecordBase & {
  name: string
  gridSize: number
  cell: Eighths
  slots: { id: SlotId; label: string; defaultFabricId: string | null; color: string }[]
  units: Unit[]
  applique: AppliquePlacement[]
}

type PathNode = { x: number; y: number; inX: number; inY: number; outX: number; outY: number }

type AppliquePiece = { id: string; name: string; nodes: PathNode[]; holes: PathNode[][]; slotId: SlotId }

type AppliqueDesign = RecordBase & {
  name: string
  width: number
  height: number
  slots: { id: SlotId; label: string; color: string }[]
  pieces: AppliquePiece[]
}

type AppliquePlacement = {
  id: string
  designId: string
  x: number
  y: number
  scale: number
  rotation: number
  flipped: boolean
  slotFabrics: Record<SlotId, string>
}

type QuiltCell = {
  row: number
  col: number
  blockId: string | null
  plainFabricId: string | null
  rotation: Rotation
  slotFabrics: Record<SlotId, string>
}

type Quilt = RecordBase & {
  name: string
  status: 'planning' | 'cutting' | 'sewing' | 'quilting' | 'finished'
  rows: number
  cols: number
  blockSize: Eighths
  sashing: { width: Eighths; fabricId: string; cornerstoneFabricId: string } | null
  borders: { width: Eighths; fabricId: string }[]
  bindingFabricId: string | null
  backingFabricId: string | null
  cells: QuiltCell[]
  applique: AppliquePlacement[]
}

type Fabric = RecordBase & {
  name: string
  color: string
  photoId: string | null
  pixelsPerInch: number | null
  yardsOwned: number
  directional: boolean
}

type Photo = RecordBase & { blob: Blob; width: number; height: number }

type Settings = {
  usableWidth: Eighths
  extraPercent: number
  bindingStrip: Eighths
  paper: 'letter' | 'a4'
  printerCorrection: number
  lastBackupAt: string | null
}
```

**Rules**

- Piecing sizes are whole eighths of an inch. Appliqué coordinates are decimal inches, because curves have no seam math.
- Pieces in an appliqué design are listed bottom to top. Holes are for letters such as O and A. When a design sits on a block, slotFabrics points to the block’s slots; when it sits on a quilt, it points to fabrics.
- Units in a block must cover every grid cell exactly once before instructions are available. An unfinished block still saves.
- For triangle units, `slots` order is fixed at rotation 0 and documented once in `pieces.ts` tests: clockwise from the top edge.
- A quilt accepts only blocks whose finished size equals its `blockSize`. Otherwise offer to make a resized copy. If that size does not divide into ¼" cells for the block’s grid, say so and list sizes that work.
- Deleting sets `deletedAt`. A block used in a quilt asks first and lists those quilts.
- Validate every record with Zod on restore, and reject the whole file if any record fails.

## Quilt math

All seams are ¼", so finished sizes grow by fixed amounts when cut. Sizes below are finished sizes; `w` is width and `h` is height.

### Cutting formulas

| Unit | Cut | Makes |
| --- | --- | --- |
| Square or rectangle | (w + ½") × (h + ½") | 1 |
| Half-square triangle | 1 square of each fabric at w + ⅞" | 2 units |
| Quarter-square triangle | Squares at w + 1¼", cut on both diagonals | 4 triangles per square; each unit uses 4 |
| Three-triangle unit | Large triangle: square at w + ⅞", cut once. Two small ones: squares at w + 1¼", cut twice | 2 large or 4 small per square |
| Flying geese, four at a time | 1 goose square at w + 1¼", 4 background squares at h + ⅞" | 4 units |
| Flying geese, one at a time | 1 goose rectangle (w + ½") × (h + ½"), 2 background squares at h + ½" | 1 unit |

Sources: [triangle formulas](https://christaquilts.com/quilty-math/) and [flying geese methods](https://anniesattic.com/three-ways-to-make-flying-geese-units).

**Counting rules**

- Count units across the whole project, then round up. Never round per block and multiply.
- Group half-square triangles by fabric pair, in either order. Squares needed of each fabric = units ÷ 2, rounded up.
- Flying geese are always twice as wide as tall. Use the four-at-a-time method for full groups of four, and one-at-a-time for the remainder.
- If a goose has two different background fabrics, use one-at-a-time.

### Quilt sizes

These are starting points built from 12" blocks, and every one can be edited.

| Size | Finished | Blocks |
| --- | --- | --- |
| Baby | 36" × 48" | 3 × 4 |
| Throw | 60" × 72" | 5 × 6 |
| Twin | 72" × 96" | 6 × 8 |
| Queen | 96" × 108" | 8 × 9 |
| King | 108" × 108" | 9 × 9 |

- Width = columns × block + (columns − 1) × sashing + 2 × all border widths. Height works the same way with rows.
- Sashing goes between blocks only, with a cornerstone square where strips cross.
- Sashing pieces are (sash + ½") × (block + ½"). For C columns and R rows: (C − 1) × R upright, C × (R − 1) flat, and (C − 1) × (R − 1) cornerstones.
- Borders go on sides first, then top and bottom. Side length = current height + ½". Top and bottom length = current width + 2 × border + ½".

### Yardage

Usable fabric width defaults to 40". For each fabric:

1. For each cut size, pieces per strip = 40 ÷ piece width, rounded down.
2. Strips = pieces needed ÷ pieces per strip, rounded up.
3. Length used = strips × piece height. Try the piece both ways and keep the shorter length, unless the fabric is directional.
4. Add all lengths, add 10% extra, then round up to the next ⅛ yard.

The remaining parts skip the 10%, because their formulas already include slack:

- **Borders:** add the four side lengths plus 12", divide by 40, round up. That many strips at border + ½".
- **Binding:** perimeter plus 12", divided by 40, rounded up. That many 2½" strips. Published patterns commonly add about [10"](https://christaquilts.com/quilty-math/).
- **Backing:** add 8" to width and length. Join panels with ½" seams, so n panels cover 40n − (n − 1) inches. Try seams both ways, keep the shorter total, and round up to the next ¼ yard. This follows [Missouri Star’s method](https://www.missouriquiltco.com/blogs/missouri-star-blog/how-to-figure-yardage-for-quilt-backing).
- **Batting:** quilt size plus 8" each way.
- **Appliqué:** each piece’s bounding box plus ½" on every side, packed like any other cut.

If a cut piece is over 40" in both directions, show “needs wide fabric” instead of a number.

### Not supported in version 1

Diagonal layouts, fussy cutting, stripe or pattern matching, and directional prints in triangle units. Show a warning rather than a guess.

## Instruction generator

Instructions come from one rule: keep splitting the block along straight lines that do not cross any unit. Reversing those splits gives the sewing order.

**Algorithm**

1. Start with the whole block as one rectangle.
2. Find every full-width horizontal line that crosses no unit. If there are any, split into rows at all of them.
3. If there are none, do the same with full-height vertical lines to get columns.
4. Repeat inside each part until each part is one unit.
5. If a part holds several units and has no straight split, the block needs a partial seam. Name the units involved, highlight them, and suggest splitting a rectangle. Do not generate steps.
6. Walk back up from the units to the whole block, writing one step per join.

Example: a 3×3 grid with four 1×2 rectangles spinning around a center square has no straight split, so it must trigger step 5.

**Each guide contains, in order**

1. Colored picture of the finished block, with finished and unfinished size.
2. Fabric key, cutting list, and total pieces.
3. Unit steps, grouped by kind. Example: “Make 4 flying geese. Each should measure 3½" × 6½".”
4. Joining steps, each with a diagram of the parts slightly apart, then joined.
5. Final check: “Your block should measure 12½" square.”
6. Appliqué placement, if the block has any.

**Wording and pressing**

- Use short commands and mixed fractions such as 3⅞", never decimals.
- State the unfinished size after every unit and every join, so mistakes show early.
- Press half-square triangles toward the darker fabric, judged by slot color.
- Press seams in odd rows left and even rows right, so they nest. Mention pressing open as an option.
- Repeated identical units and rows become one step with a quantity.

**For a whole quilt:** combine all cutting first, then one set of steps per distinct block, then sashing, rows, borders, layering, quilting and binding.

## Appliqué and full-size printing

She cuts pieces on the drawn line and stitches them down by machine, so version 1 templates have no seam allowance.

**Drawing**

- Capture the stroke in inches, close it, simplify it, and fit smooth curves. Store editable points, not the raw stroke.
- Offer a corner or smooth setting per point. Hearts and leaves need sharp tips.
- Reject shapes that cross themselves, and offer to undo the stroke.
- Warn when a piece has a part narrower than ¼", because it is hard to cut and stitch.
- Warn when two pieces touch but overlap by less than ¼". A gap can open there after stitching.

**Print direction**

Ask on the first print, explain the choice in one line, and remember it:

| How she transfers the shape | Template |
| --- | --- |
| Traces onto the back of the fabric or fusible web paper | Mirrored |
| Pins or tapes the paper to the front of the fabric | Not mirrored |

Letters make mistakes obvious, so the preview must show the actual printed direction with the label “Mirrored” or “Not mirrored”.

**Template PDF**

- One PDF point is 1/72". Draw every path as vector lines at inches × 72. Never print a screenshot.
- Each piece shows its number, name, fabric, quantity, and a grain arrow. Labels are never mirrored.
- Draw the full outline of every piece, with a dashed line where another piece covers it.
- Pack several small pieces on a page. Each copy she must cut is listed as a quantity, not drawn again.
- Leave ½" margins. Letter paper gives a 7½" × 10" drawing area.
- Larger pieces split across pages with a ½" overlap, matching crosses, and labels such as “Row 1, page 2 of 3”. Add a small map of how the pages join.

**Getting the size right**

Printers and print dialogs may shrink pages, so size is checked every time.

- Every page has a 1" square, and the first page also has a 6" ruler line.
- The share screen says: “Print at 100% or Actual Size. Measure the line before you cut.”
- If the line measures wrong, she types what she measured. The app saves a correction of 6 ÷ measured length and applies it to later prints.
- Accept corrections from 0.90 to 1.10. Outside that range, tell her to check the print settings. Recalculate page splits after a correction.

**Placement guide**

A second full-size PDF, never mirrored, shows the whole design with center lines, piece numbers and stitching order from bottom to top. She lays it under the background fabric to line pieces up.

## Fabric photos and stash

A fabric photo is only useful if its print shows at true size, so every photo is measured once when it is added.

**Adding a fabric**

1. She lays the fabric flat in even light with a ruler or tape measure beside it, then takes or picks a photo.
2. The app fixes the photo’s rotation, shrinks the long side to 1,600 px, and saves it as JPEG.
3. She drags two markers onto the ruler and types the distance between them. This sets pixels per inch.
4. She crops to a clean area without the ruler, wrinkles or shadows.
5. She adds a name and yards owned, and marks it directional if the print has an up and down.

If there is no ruler in the photo, she can type the width of the cropped area instead. Until a scale is set, the fabric shows a “size not set” badge and still works as a preview.

**Showing fabric in a quilt**

- Repeat the cropped photo as a pattern sized in inches, so a 2" flower looks 2" wide next to a 12" block.
- Start each patch at a different spot in the photo, using a fixed value from the patch ID so it does not flicker.
- Offer a “mirror tiles” switch to soften visible seams between repeats.
- Use the photo’s average color for swatches, the grayscale check and pressing direction.

**Stash**

- For each quilt fabric, show needed, owned, and to buy.
- Marking a quilt as “cutting” offers to subtract its yardage from the stash. It asks first and can be undone.

## Build phases

Eight phases take the app from an empty shell to version 1, and she can use it for real from phase 3. Sync comes after version 1.

### Phase 0: Shell on the iPad

Project setup, five empty tabs, theme, service worker, container and private HTTPS address.

**Done when:** the app is installed on her iPad, opens in airplane mode, and shows an update prompt after a new deploy.

### Phase 1: Math core

All of `src/domain` for piecing: units, pieces, cutting, assembly and yardage. No screens.

**Done when:** every piecing and yardage test in the Testing section passes, and she or another quilter has checked the Sawtooth Star list by hand.

### Phase 2: Block designer

Editor, solid color fabrics, undo, saved blocks, starter library, backup and restore.

**Done when:** she designs and saves a block without help, and a backup restores onto a second device.

### Phase 3: Block instructions

Cutting list, step diagrams, sewing view and PDF.

**Done when:** she sews one scrap block using each unit type from the app’s guide alone, and each measures within ⅛" of the stated size.

### Phase 4: Quilt planner

Sizes, layout, sashing, borders, recoloring and project status.

**Done when:** a king quilt of 81 blocks pans and zooms smoothly on her iPad, and the finished size matches a hand calculation.

### Phase 5: Appliqué

Drawing, layering, placement, template PDF, placement guide and printer correction.

**Done when:** a printed 6" line measures 6" within 1/16", and a two-page shape tapes together cleanly.

### Phase 6: Fabric photos and yardage

Photo import, scale, patterns, stash, and needed-versus-owned totals for the whole quilt.

**Done when:** a photographed print shows at the right size beside a 12" block, and yardage matches the Testing table.

### Phase 7: Finish

Whole-quilt PDF, iPhone and PC layouts, accessibility, empty states and error messages.

**Done when:** she plans and prints a complete baby quilt with no help from the owner.

### After version 1: Sync

Add a small Hono and SQLite service on the same home server, still private to Tailscale. Each device sends records changed since its last sync. The newest edit wins, and the older version is kept as a copy named for its device. Photos upload once and never change.

## Testing

A wrong number ruins real fabric, so the math is tested against fixed answers before any screen uses it. The values below follow the rules in Quilt math with 40" usable width and 10% extra.

### Golden block: 12" Sawtooth Star

A 4×4 grid with 3" cells. Fabric A is the star and fabric B is the background.

| Piece | Fabric | Cut | Quantity |
| --- | --- | --- | --- |
| Center square, 6" finished | A | 6½" × 6½" | 1 |
| Star points | A | 3⅞" × 3⅞" | 4 |
| Corner squares, 3" finished | B | 3½" × 3½" | 4 |
| Geese centers | B | 7¼" × 7¼" | 1 |

The four geese finish at 3" × 6" and measure 3½" × 6½" before joining. The block measures 12½" unfinished and splits into three rows.

### Golden quilts: Sawtooth Star, no sashing or borders

Yards to buy:

| Size | Blocks | Fabric A | Fabric B | Binding | Backing |
| --- | --- | --- | --- | --- | --- |
| Baby | 12 | 1 | 1¼ | ⅜ | 2½ |
| Throw | 30 | 2½ | 2⅝ | ½ | 4½ |
| Twin | 48 | 4 | 4¼ | ⅝ | 6¾ |
| Queen | 72 | 5⅞ | 6¼ | ⅞ | 8¾ |
| King | 81 | 6¾ | 7 | ⅞ | 9¾ |

**Baby quilt working, fabric A:** 12 squares at 6½" need 2 strips (13"). 48 squares at 3⅞" need 5 strips (19⅜"). The total is 32⅜", or 35.6" with 10%, which rounds up to 1 yard.

### More unit tests

- A 6" pinwheel on a 2×2 grid: two squares of each fabric at 3⅞".
- Three half-square triangles of one pair: two squares of each fabric, with one spare unit noted.
- Six flying geese: one group of four plus two made singly.
- The 3×3 spinning layout reports a partial seam.
- Fraction labels: 31 eighths prints as 3⅞", 28 eighths as 3½".

### Rules that must hold for random designs

- Finished areas of all pieces add up to the finished block area.
- With non-directional fabrics, rotating or flipping a block never changes its cutting list.
- Adding copies of a block without flying geese never lowers the yardage. Geese are excluded because a full group of four can use less fabric than three made singly.
- Backup followed by restore gives identical records.

### PDF and device checks

- Read the PDF back in a test and confirm a 6" line is 432 points at correction 1.00.
- Playwright on WebKit at iPad size: build, save, reload offline, export.
- On the iPad after each phase: Pencil, palm, two-finger zoom, rotation, airplane mode, share a PDF, print.

## Open questions and risks

None of these block Phase 0. Ask her before the phase shown.

- [ ] Does she trace shapes onto the back, use iron-on fusible web, or pin paper to the front? (Phase 5)
- [ ] Does she cut triangle units exactly, or cut them larger and trim? This plan uses exact sizes. (Phase 1)
- [ ] Which 12 or more traditional blocks should the starter library include? (Phase 2)
- [ ] Does she have an Apple Pencil, and which iPad model? (Phase 2)
- [ ] Which printer does she use, and does it offer Actual Size from the iPad? (Phase 5)
- [ ] Does she want 2½" or 2¼" binding strips? This plan uses 2½". (Phase 6)

| Risk | Response |
| --- | --- |
| Lost designs from cleared storage | Persistent storage, backup from phase 2, reminders |
| Wrong cutting numbers | Golden tests, scrap block check in phase 3 |
| Templates print at the wrong size | Test square, 6" line, saved correction |
| Slow quilt view with photos | Stamp prepared block images on canvas, test at king size |
| Scope grows before blocks work | Phases run in order, with the block designer first |

## Kickoff prompt

Save this plan as `PLAN.md` in an empty repository, then give the coding agent this:

```text
Read PLAN.md in full before writing any code. It is the source of truth for this app.

Build Phase 0 only. Follow the tech stack, folder layout, PWA requirements and agent
rules in the plan. Do not start Phase 1.

Before you begin, list anything in the plan that is unclear or contradictory and ask me.
When you finish, show how each "Done when" check for Phase 0 was met, and tell me what
I need to test on the iPad myself.

Write simple, readable code with no comments. Ask before adding any dependency that is
not in the plan. Commit in small steps with clear messages.
```

For each later phase, start a fresh session with: “Read PLAN.md, then build Phase N only, following the same rules.”
