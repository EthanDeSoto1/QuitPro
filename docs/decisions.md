# Decisions

[PLAN.md](../PLAN.md) is the source of truth. This page lists the one place the app differs from it, and the choices it left open.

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

## Setup

- `@vitejs/plugin-react`, `@tailwindcss/vite` and the `@types` packages are not named in the plan. They are the standard connectors for tools that are.
- The two fonts are stored as files, so they needed no extra package. Nunito Sans has no single characters for ⅛, ⅜, ⅝ and ⅞, so cutting lists should write them as `7⁄8` with the font's fraction feature.
