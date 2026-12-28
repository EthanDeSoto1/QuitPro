# Decisions

[PLAN.md](../PLAN.md) is the source of truth. This page lists the places the app differs from it, and the choices it left open.

## Different from the plan

**Binding strips.** The plan divides the perimeter plus 12" by 40". That ignores the length used up by each diagonal join, and leaves only 1" spare on the Throw quilt. The app uses the smallest number of strips where `40 × strips − strip width × (strips − 1)` is at least the perimeter plus 12".

| Size | Plan | App |
| --- | --- | --- |
| Throw | 7 strips, ½ yard | 8 strips, ⅝ yard |
| Twin | 9 strips, ⅝ yard | 10 strips, ¾ yard |
| Queen | 11 strips, ⅞ yard | 12 strips, ⅞ yard |

Baby and King do not change. Ethan has not confirmed this yet. To go back to the plan's rule, set `lostPerJoin` to 0 in `planBinding` in `src/domain/yardage.ts` and change the three sizes in `tests/golden/sawtoothStar.test.ts`.

## Confirmed by Ethan

- Triangle units are cut to exact size, with nothing extra to trim.

## Choices the plan left open

- **Triangle directions at rotation 0.** Slots go clockwise from the top left corner. Half-square: top left, bottom right. Quarter-square: top, right, bottom, left. Three-triangle: small top, large bottom right, small left. Flying geese: left corner, right corner, goose pointing up.
- **Spans.** `rowSpan` and `colSpan` are the space a unit covers after it is rotated.
- **Quarter triangles.** Quarter-square and three-triangle units share the same small triangles, so they are counted together before rounding up.
- **One fabric in several places.** Pieces get the 10% extra, border and binding strips do not, and the total is rounded up once.
- **Directional fabric in a triangle unit.** The whole cutting list is reported as not supported, because a partial list could be mistaken for a full one.
- **Directional fabric too wide to fit.** It cannot be turned, so it needs wide fabric even if the other side would fit.
- **Border strips.** The 12" allowance assumes straight joins. The guide must say so.
- **Pressing.** The plan only covers half-square triangles and seams in rows. Sections split into columns press up and down in turn. No pressing direction is given for the other triangle units.
- **Repeated rows.** Rows become one step only when they look the same and press the same way.

## Block designer

- **Repeat a quarter.** The plan says four-way symmetry. There are two kinds, so the app offers both: mirrored, and turned like a pinwheel. If a piece crosses the middle unevenly the app says so and changes nothing.
- **Turning flying geese that are already placed.** They turn a quarter if the cells beside them are empty, and a half if not.
- **Fabrics from the stash.** A block that uses a saved fabric follows later changes to its color. If the fabric is deleted, the block keeps the color it had.
- **Pencil.** Once a Pencil touches the design, fingers only move and zoom. A "Use finger" button switches back, in case the Pencil runs out.
- **Starter blocks.** The 14 blocks are a proposal until she picks her own. They are all in `src/features/blocks/starterBlocks.json`, and `tests/golden/starter-blocks-expected.json` holds their checked answers.
- **Updates.** The update banner stays hidden while a design is open.

## Block instructions

- **Sewing methods.** The plan names the methods but not the wording for each unit. The app describes the usual way to sew the pieces the cutting list gives. The wording lives in `src/domain/guide.ts` and still needs a quilter to sew from it.
- **Ticked steps** are kept on this device only and are not part of a backup.
- **PDF text** uses the standard PDF fonts, so letters they lack, such as emoji in a block name, are left out.
- **Buttons never sit on top of the design,** because they would cover cells on a phone.

## Quilt planner

- **Preset sizes.** Picking Baby to King sets the number of blocks that comes closest to that size, counting sashing and borders. The finished size shown is always the real one.
- **Block sizes.** If blocks no longer match the size the quilt needs, the app offers to copy them in the right size. The original block never changes. If a matching copy already exists, it is used.
- **Own colors.** A block in a quilt shows its own colors until fabrics are chosen for it, so swapping a fabric also works on plain colors.
- **Deleting a block or fabric used in a quilt** asks first and names the quilts. Those quilts keep looking the same.
- **New solid colors** picked in the planner are added to the fabric list with 0 yards owned.
- **Backup files** became version 2, with quilts. Version 1 files still restore.

## Appliqué

- **Measurements on every page.** The plan puts the 6" line on the first page only. The app prints it, and the 1" square, at the bottom of every page, so any page can be checked. That leaves 7½" × 8½" to draw on for letter paper instead of 7½" × 10".
- **Printer correction.** Each measurement is applied on top of the correction already saved, because that is what the measured page was printed with.
- **Size warnings.** Narrow parts and small overlaps are warnings only. Nothing stops her from printing.
- **Curve handles** are stored as distances from their point, so moving a point moves its curve too.
- **Letters** come in seven fonts with strokes thick enough to cut and sew. The outlines are stored in `src/domain/letters`, with the SIL Open Font License that allows it. Plain is Nunito Sans, Rounded is Fredoka, Playful is Grandstander, Storybook is Caprasimo, Chunky is Alfa Slab One, Script is Oleo Script and Cursive is Pacifico. Each letter is a normal piece that can be changed, so the font is chosen before the letters are added.
- **Smallest letter height.** Below each font's `smallestHeight`, some of its letters have parts narrower than ¼", so the app says so. Storybook's 7 stays a little narrow at its ends at any usual size.
- **Cursive letters overlap** the next letter, so a word looks joined while each letter is still cut on its own. A few pairs overlap less than ¼", and the app marks them.
- **Photos** are stored as plain bytes, not a `Blob` as in the plan, because Safari cannot always keep a `Blob`. They are made smaller first, up to 1600 pixels.
- **Repeated pieces.** Two pieces with the same shape and fabric share one template with a higher quantity. The placement guide tells them apart as 1a and 1b.
- **Placed designs.** A design added to a block uses the block fabric of the same color, or adds a new one. A design added to a quilt keeps its own colors until fabrics are chosen.
- **Cutting lists** leave appliqué pieces out and say so. The yardage screen counts them.
- **Backup files** became version 3, with designs and photos. Older files still restore.

## Fabric photos and yardage

- **HEIC photos** open with the browser when it can, as Safari does. Elsewhere `libheif-js` reads them, in a worker so the screen stays responsive. It is saved with the rest of the app for offline use and adds about 2 MB. Its license is the LGPL, which allows this because it is used unchanged as its own file.
- **iPhone colors.** iPhone photos use the Display P3 colors. The HEIC reader looks for that profile, so fabrics do not turn out duller than they are.
- **Photos without a size** are shown as if they were 8" wide, with a "Size not set" badge.
- **Prints stay upright inside a block** and turn with the block in the quilt, because that is what happens to a sewn block. Diagrams in the instructions use the photo's average color, so the seams stay easy to see.
- **One fabric in several places.** Pieces, borders and binding are added up and rounded once. Backing is rounded to a quarter yard on its own first, then added.
- **Appliqué pieces** are counted by their box in the design plus ½" on every side, at the size they are placed.
- **One-way prints in triangles.** That fabric shows "Not supported yet". The other fabrics in the quilt still get an amount.
- **Not guessed.** Empty places and blocks with empty cells are left out, and the screen says so.
- **Taking fabric off the stash** is offered when a quilt goes from planning to cutting. The app does not remember that it was done, so the yardage screen warns once a quilt is past planning.
- **Backup files** are now version 4, with mirrored repeats. Older files still restore.

## Whole-quilt instructions

- **Cutting matches the sewing steps.** Units are planned one block design at a time, then the cuts are added up. Flying geese from two different blocks are never pooled into one group of four, because the steps for each block could not say so.
- **Same fabric in two slots.** Slots that use the same fabric in the quilt count as one, so the guide never tells two identical fabrics apart.
- **Pressing.** Rows without sashing press left and right in turn, as in a block. With sashing, seams press toward the strips. Borders press toward the border.
- **Borders and binding.** Border strips join with straight seams and binding strips with diagonal seams, because that is what the yardage counts.
- **Appliqué on the quilt** goes on after the borders. Its place is given from the raw left and top edges, to the nearest ⅛".
- **Steps show only once every place is filled.** The fabric table always shows.

## Setup

- `@vitejs/plugin-react`, `@tailwindcss/vite` and the `@types` packages are not named in the plan. They are the standard connectors for tools that are.
- The two fonts are stored as files, so they needed no extra package. Nunito Sans has no single characters for ⅛, ⅜, ⅝ and ⅞, so `src/ui/Fractions.tsx` writes them as `7⁄8` with the font's fraction feature.
