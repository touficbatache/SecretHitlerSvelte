/**
 * Draws the paper of the player's wins, at any width: the box at the top of the home page, and the two
 * banners of My profile, the box of the nickname and the one of the games played. Teeth and dots are
 * counted for the width, so they always end evenly, and the bend of the ribbon and the medal keep
 * their size.
 *
 * Each function returns the SVG and where the texts go. The texts are HTML, over the SVG.
 *
 * All sizes are in px. Things go past the SVG on purpose (shadows, the points of the medal, what is
 * above the top of the screen), so it needs `overflow: visible`, which is in its style.
 *
 * No filters and nothing that repeats at a fraction of a pixel, because of Safari: see "The stamped
 * frames" in docs/new-look.md. The papers are the ones of scripts/frames.mjs.
 */

export interface Place {
  left: number
  top: number
  width: number
  height: number
}

export interface Drawing {
  svg: string
  width: number
  height: number
}

export interface WinsBoxDrawing extends Drawing {
  name: Place
  liberal: Place
  fascist: Place
  /** The gold ribbon and its medal, apart so that they can swing: over the box, at the same place and size. */
  ribbonSvg: string
  medalSvg: string
  /** The middle of the medal's text. */
  medal: { x: number; y: number }
  /** The ring that the medal hangs from. */
  ring: { x: number; y: number }
}

export interface BannersDrawing extends Drawing {
  liberal: Place
  fascist: Place
  medal: { x: number; y: number }
}

export interface GamesDrawing extends Drawing {
  label: Place
  count: Place
}

interface Options {
  /** From the left of the box to the right of the gold ribbon. */
  width: number
  /** Starts the ids inside the SVG: another one for each drawing on the page. */
  id: string
  /** The address of art/grain.webp. */
  grain: string
}

type Point = [number, number]
type Teeth = "points" | "scallops" | "none"

interface Paper {
  /** Bright edge, dark edge, both again a little further in, then the face. */
  edges: [string, string, string, string, string]
  /** Two lines out of three, then the third. */
  sides: [string, string]
}

const CREAM: Paper = {
  edges: ["#fffaed", "#ccc2a6", "#fff6dc", "#e8ddbc", "#fff3cf"],
  sides: ["#92805c", "#baa375"],
}
const BLUE: Paper = {
  edges: ["#92ffff", "#53adbb", "#7decf4", "#5fc5d5", "#68d8ea"],
  sides: ["#063442", "#074254"],
}
const RED: Paper = {
  edges: ["#ff9268", "#c7573b", "#fc8059", "#e36343", "#f96d4a"],
  sides: ["#5c160c", "#751c0f"],
}
/** The back of the blue ribbon, in the shade. */
const BLUE_BACK: Paper = {
  edges: ["#5fd0e2", "#388b9d", "#52bdd2", "#409eb2", "#46aec4"],
  sides: ["#04222c", "#063442"],
}
const GOLD_CLOTH: Paper = {
  edges: ["#fff0bf", "#c6ab6f", "#fbe3a6", "#e1c37e", "#f7d68b"],
  sides: ["#8a6628", "#a8823c"],
}
const MINT: Paper = {
  edges: ["#a5f7d8", "#4b9b7e", "#83dfbc", "#58b092", "#69cfab"],
  sides: ["#26523e", "#30684f"],
}

/** How far the teeth go past the paper. */
const TEETH: number = 2.7
/** How far in: the dots, the print of the teams, the line on the cream paper and the thin one. */
const DOTS: number = 3
const PRINT: number = 5.6
const LINE: number = 5.9
const THIN_LINE: number = 8.7

const n: (value: number) => string = (value: number): string =>
  String(Math.round(value * 100) / 100)
const path: (points: Point[]) => string = (points: Point[]): string =>
  `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`
const rect: (x0: number, y0: number, x1: number, y1: number) => Point[] = (
  x0: number,
  y0: number,
  x1: number,
  y1: number,
): Point[] => [
  [x0, y0],
  [x1, y0],
  [x1, y1],
  [x0, y1],
]

/** One side of a sheet of paper, clockwise, without its last point. */
function side([ax, ay]: Point, [bx, by]: Point, teeth: Teeth): Point[] {
  const long: number = Math.hypot(bx - ax, by - ay)
  if (teeth === "none" || long < 6) return [[ax, ay]]
  const [ux, uy]: [number, number] = [(bx - ax) / long, (by - ay) / long]
  /** `along` the side and `out` of the paper. */
  const at: (along: number, out: number) => Point = (along: number, out: number): Point => [
    ax + ux * along + uy * out,
    ay + uy * along - ux * out,
  ]
  const count: number = Math.round(long / (teeth === "points" ? 4.7 : 4.3))
  const step: number = long / count
  const points: Point[] = []
  for (let i: number = 0; i < count; i++) {
    if (teeth === "points") points.push(at(i * step, 0), at((i + 0.5) * step, TEETH))
    else
      for (let k: number = 0; k < 7; k++) {
        const angle: number = Math.PI * (0.13 + (0.74 * k) / 6)
        const radius: number = step * 0.545
        points.push(at((i + 0.5) * step - radius * Math.cos(angle), radius * Math.sin(angle)))
      }
  }
  return points
}

/** The outline of a sheet of paper, with the teeth of each of its sides. */
const outline: (corners: Point[], teeth: Teeth[]) => Point[] = (
  corners: Point[],
  teeth: Teeth[],
): Point[] =>
  corners.flatMap((corner, i) => side(corner, corners[(i + 1) % corners.length], teeth[i]))

/** The same corners further in, by as much as each side says. */
function inset(corners: Point[], by: number[]): Point[] {
  const lines: { x: number; y: number; ux: number; uy: number }[] = corners.map(([ax, ay], i) => {
    const [bx, by_]: Point = corners[(i + 1) % corners.length]
    const long: number = Math.hypot(bx - ax, by_ - ay)
    const [ux, uy]: [number, number] = [(bx - ax) / long, (by_ - ay) / long]
    return { x: ax - uy * by[i], y: ay + ux * by[i], ux, uy }
  })
  return lines.map((b, i) => {
    const a: { x: number; y: number; ux: number; uy: number } =
      lines[(i + lines.length - 1) % lines.length]
    const t: number = ((b.x - a.x) * b.uy - (b.y - a.y) * b.ux) / (a.ux * b.uy - a.uy * b.ux)
    return [a.x + a.ux * t, a.y + a.uy * t]
  })
}

/** Dots from one point to another. The first and the last are half a gap in. */
function dotted([ax, ay]: Point, [bx, by]: Point): Point[] {
  const count: number = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / 2.9))
  return Array.from({ length: count }, (_, i): Point => {
    const t: number = (i + 0.5) / count
    return [ax + (bx - ax) * t, ay + (by - ay) * t]
  })
}

/** All the dots in one path. `narrow` says how wide each one still is, where the paper bends. */
const dots: (at: Point[], radius: number, fill: string, narrow?: number[]) => string = (
  at: Point[],
  radius: number,
  fill: string,
  narrow: number[] = [],
): string =>
  at.length === 0
    ? ""
    : `<path fill="${fill}" d="${at
        .map(([x, y], i) => {
          const wide: string = n(radius * (narrow[i] ?? 1))
          const r: string = n(radius)
          return `M${n(x - Number(wide))} ${n(y)}a${wide} ${r} 0 1 0 ${n(
            2 * Number(wide),
          )} 0a${wide} ${r} 0 1 0-${n(2 * Number(wide))} 0`
        })
        .join("")}"/>`

const gradient: (
  id: string,
  stops: [number, string, (number | undefined)?][],
  [x1, y1, x2, y2]?: number[],
  isInPx?: boolean,
) => string = (
  id: string,
  stops: [number, string, number?][],
  [x1, y1, x2, y2]: number[] = [0, 0, 0, 1],
  isInPx: boolean = false,
): string =>
  `<linearGradient id="${id}" x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}"${
    isInPx ? ` gradientUnits="userSpaceOnUse"` : ""
  }>${stops
    .map(
      ([at, colour, strength = 1]) =>
        `<stop offset="${at}" stop-color="${colour}" stop-opacity="${strength}"/>`,
    )
    .join("")}</linearGradient>`

/** What every drawing needs: the light on cream and on colour, and the grain. */
const shared: (id: string, grain: string) => string = (id: string, grain: string): string =>
  gradient(`${id}-cream`, [
    [0, "#fff", 0.5],
    [0.45, "#fff", 0],
    [0.45, "#c98a2c", 0],
    [1, "#c98a2c", 0.13],
  ]) +
  gradient(`${id}-colour`, [
    [0, "#fff", 0.05],
    [0.45, "#fff", 0],
    [0.45, "#000", 0],
    [1, "#000", 0.12],
  ]) +
  `<pattern id="${id}-grain" width="96" height="96" patternUnits="userSpaceOnUse"><image href="${grain}" width="96" height="96"/></pattern>`

/** A shadow without a filter: the outline again and again, wider and lighter. */
const shadow: (shape: string, below: number, isDeep: boolean) => string = (
  shape: string,
  below: number,
  isDeep: boolean,
): string =>
  (isDeep
    ? [
        [16, 0.05],
        [12, 0.06],
        [8, 0.08],
        [5, 0.1],
        [2, 0.14],
      ]
    : [
        [6, 0.06],
        [4, 0.08],
        [2, 0.12],
      ]
  )
    .map(
      ([wide, strength]) =>
        `<use href="#${shape}" y="${n(
          below + (isDeep ? wide / 5 : 0.6),
        )}" stroke="#000" stroke-width="${wide}" stroke-opacity="${strength}" stroke-linejoin="round" fill="#000" fill-opacity="${strength}"/>`,
    )
    .join("")

/**
 * A sheet of paper: its thickness, its stamped edge (bright at the top and on the left, dark at the
 * bottom and on the right), what is printed on it, and its grain.
 */
function sheet(
  id: string,
  name: string,
  shape: Point[],
  { edges, sides }: Paper,
  thick: number,
  print: string,
  { grains = 1, hasShadow = true, isDeep = true } = {},
): string {
  const own: string = `${id}-${name}`
  const use: (attributes: string) => string = (attributes: string): string =>
    `<use href="#${own}" ${attributes}/>`
  const clip: (k: number, by: number) => string = (k: number, by: number): string =>
    `<clipPath id="${own}${k}"><use href="#${own}" x="${by}" y="${by}"/></clipPath>`
  const inside: (k: number, content: string) => string = (k: number, content: string): string =>
    `<g clip-path="url(#${own}${k})">${content}</g>`
  return (
    `<defs><path id="${own}" d="${path(shape)}"/>${clip(1, 0.6)}${clip(2, -0.6)}${clip(
      3,
      1.2,
    )}${clip(4, -1.2)}</defs>` +
    (hasShadow ? shadow(own, thick, isDeep) : "") +
    Array.from({ length: thick * 2 }, (_, i) => thick * 2 - i)
      .map((k) => use(`y="${k / 2}" fill="${sides[k % 3 === 1 ? 1 : 0]}"`))
      .join("") +
    use(`fill="${edges[0]}"`) +
    inside(
      1,
      use(`fill="${edges[1]}"`) +
        inside(
          2,
          use(`fill="${edges[2]}"`) +
            inside(3, use(`fill="${edges[3]}"`) + inside(4, use(`fill="${edges[4]}"`))),
        ),
    ) +
    print +
    use(`fill="url(#${id}-grain)"`).repeat(grains)
  )
}

/** The cream paper of the nickname. Above `top`, it goes on as bright as there. */
function creamSheet(id: string, corners: Point[], top: number): string {
  const even: (by: number) => Point[] = (by: number): Point[] =>
    inset(
      corners,
      corners.map(() => by),
    )
  const [[x0], [x1], [, y1]]: Point[] = even(LINE)
  const around: Point[] = even(DOTS)
  return sheet(
    id,
    "name",
    outline(
      corners,
      corners.map(() => "points"),
    ),
    CREAM,
    3,
    dots(
      around.flatMap((corner, i) => dotted(corner, around[(i + 1) % around.length])),
      0.95,
      "#3a3a36",
    ) +
      `<path fill="url(#${id}-cream)" d="${path(
        rect(x0, Math.max(top, even(LINE)[0][1]), x1, y1),
      )}"/>` +
      `<path fill="#fff" fill-opacity=".5" d="${path(
        rect(x0, Math.min(top, even(LINE)[0][1]), x1, top),
      )}"/>` +
      `<path fill="none" stroke="#2b2c2a" stroke-width="1.5" d="${path(even(LINE))}"/>` +
      `<path fill="none" stroke="#a08f66" stroke-width=".7" d="${path(even(THIN_LINE))}"/>`,
    { grains: 2 },
  )
}

/** The rays printed on the paper of a team. They start from the middle, `far` at most. */
function rays(
  [x, y]: Point,
  far: number,
  fill: string,
  bend = (points: Point[]) => points,
): string {
  const at: (angle: number) => Point = (angle: number): Point => [
    x + far * Math.cos(angle),
    y + far * Math.sin(angle),
  ]
  return `<path fill="${fill}" opacity=".55" d="${Array.from({ length: 16 }, (_, i) => {
    const angle: number = (i * Math.PI) / 8 + 0.1
    return path(bend([[x, y], at(angle), at(angle + Math.PI / 16)]))
  }).join("")}"/>`
}

/** The small dots printed on the paper of a team. */
const halftone: (id: string, colour: string, from: number) => string = (
  id: string,
  colour: string,
  from: number,
): string =>
  `<pattern id="${id}" x="${n(
    from,
  )}" width="3.6" height="3.6" patternUnits="userSpaceOnUse"><g fill="${colour}"><circle cx=".9" cy=".9" r=".62"/><circle cx="2.7" cy="2.7" r=".62"/></g></pattern>`

const INK: { liberal: string; fascist: string } = { liberal: "#005477", fascist: "#9d0606" }
const RAYS: { liberal: string; fascist: string } = { liberal: "#0a6f97", fascist: "#bd1a10" }
const HOLES: { liberal: string; fascist: string } = { liberal: "#004e6e", fascist: "#930606" }
const CREAM_LINE: string = "#fbf3b0"

/** From the middle of the medal up to its ring. */
const ringAbove: (radius: number) => number = (radius: number): number => radius * 0.92

/** The gold medal. Its text is HTML. */
function medal(id: string, x: number, y: number, radius: number, hasRing: boolean): string {
  const at: (r: number, angle: number) => Point = (r: number, angle: number): Point => [
    x + r * Math.cos(angle),
    y + r * Math.sin(angle),
  ]
  const tip: (i: number) => Point = (i: number): Point =>
    at(radius * (i % 2 === 0 ? 1 : 0.86), (i * Math.PI) / 8 - Math.PI / 2)
  const foot: (i: number, r: number) => Point = (i: number, r: number): Point =>
    at(radius * r, ((i + 0.5) * Math.PI) / 8 - Math.PI / 2)
  const points: number[] = Array.from({ length: 16 }, (_, i) => i)
  const star: string = path(points.flatMap((i) => [tip(i), foot(i, 0.62)]))
  const half: (before: boolean) => string = (before: boolean): string =>
    points.map((i) => path([[x, y], foot(before ? i - 1 : i, 0.56), tip(i)])).join("")
  const circle: (r: number, fill: string) => string = (r: number, fill: string): string =>
    `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}"/>`
  return (
    `<defs>${gradient(`${id}-gold`, [
      [0, "#fff0ba"],
      [0.35, "#ecc465"],
      [0.7, "#c08a30"],
      [1, "#96681f"],
    ])}<radialGradient id="${id}-enamel" cx=".4" cy=".3" r=".9"><stop offset="0" stop-color="#fffdf6"/><stop offset="1" stop-color="#f6e6bf"/></radialGradient><path id="${id}-star" d="${star}"/></defs>` +
    shadow(`${id}-star`, 3, false) +
    [3, 2, 1].map((k) => `<use href="#${id}-star" y="${k}" fill="#7a5212"/>`).join("") +
    (hasRing
      ? `<circle cx="${n(x)}" cy="${n(
          y - ringAbove(radius),
        )}" r="5.5" fill="none" stroke="#a97527" stroke-width="3"/>`
      : "") +
    `<path fill="#ffe59c" d="${half(true)}"/><path fill="#bb8229" d="${half(false)}"/>` +
    circle(radius * 0.71, `url(#${id}-gold)`) +
    dots(
      Array.from({ length: 44 }, (_, i) => at(radius * 0.655 + 0.3, (i * Math.PI) / 22)),
      1,
      "#7a5212",
    ) +
    circle(radius * 0.6 + 0.6, "#7a5212") +
    circle(radius * 0.6 - 0.4, `url(#${id}-enamel)`) +
    circle(radius * 0.6 - 0.4, `url(#${id}-grain)`)
  )
}

/** The gold ribbon that holds the medal. It comes from above the top of the screen. */
function goldRibbon(
  id: string,
  x0: number,
  x1: number,
  low: number,
  tip: number,
  above: number,
): string {
  const middle: number = (x0 + x1) / 2
  const shape: Point[] = [
    [x0, -above],
    [x1, -above],
    [x1, low],
    [middle, tip],
    [x0, low],
  ]
  const stripe: (x: number, wide: number, fill: string) => string = (
    x: number,
    wide: number,
    fill: string,
  ): string =>
    `<rect x="${n(x)}" y="${-above}" width="${wide}" height="${n(tip + above)}" fill="${fill}"/>`
  return sheet(
    id,
    "ribbon",
    shape,
    GOLD_CLOTH,
    2,
    `<clipPath id="${id}-cloth"><path d="${path(
      shape,
    )}"/></clipPath><g clip-path="url(#${id}-cloth)">` +
      stripe(middle - 4.6, 9.2, "#e9c06d") +
      stripe(x0 + 4, 1.8, "#22231f") +
      stripe(x1 - 5.8, 1.8, "#22231f") +
      `<path stroke="#000" stroke-opacity=".08" stroke-width=".8" d="${Array.from(
        { length: Math.ceil(tip / 2) },
        (_, i) => `M${n(x0)} ${2 * i + 0.4}H${n(x1)}`,
      ).join("")}"/></g>`,
    { isDeep: false },
  )
}

interface Bend {
  /** Where the front ends on the flat paper. */
  fold: number
  /** Where the back is flat again, behind the nickname. */
  behind: number
  /** Where a point of the flat paper goes. */
  point: (point: Point, isBack: boolean) => Point
  /** How wide something round still is there. */
  narrow: (point: Point) => number
  /** A shape, with more points where it bends. */
  shape: (points: Point[], isBack?: boolean) => Point[]
}

/**
 * The bend at the left end of the ribbon: flat paper rolled around a tube of the radius `tube`, that
 * climbs by `rise` on each half. What is right of `start` stays flat.
 */
function bendAt(start: number, tube: number, rise: number): Bend {
  const front: number = Math.PI / 2
  const roll: ([x, y]: Point, isBack: boolean) => Point = (
    [x, y]: Point,
    isBack: boolean,
  ): Point => {
    if (x >= start) return [x, y]
    const turned: number = (start - x) / tube
    const angle: number = isBack ? Math.max(turned, front) : Math.min(turned, front)
    if (angle > Math.PI) return [start + (angle - Math.PI) * tube, y - 2 * rise]
    return [start - tube * Math.sin(angle), y - rise * (1 - Math.cos(angle))]
  }
  return {
    fold: start - tube * front,
    behind: start - tube * Math.PI,
    point: roll,
    narrow: ([x]: Point): number =>
      x >= start ? 1 : Math.max(0.2, Math.abs(Math.cos((start - x) / tube))),
    shape: (points: Point[], isBack: boolean = false): Point[] =>
      points
        .flatMap(([ax, ay], i): Point[] => {
          const [bx, by]: Point = points[(i + 1) % points.length]
          const steps: number[] = [0]
          if (ax !== bx && Math.min(ax, bx) < start) {
            // Only the part that bends: the rest is straight
            const from: number = start - tube * (Math.PI + 1)
            for (let x: number = from; x <= start; x += tube / 12) steps.push((x - ax) / (bx - ax))
            steps.push((start - ax) / (bx - ax))
          }
          return steps
            .filter((t) => t >= 0 && t < 1)
            .sort((s, t) => s - t)
            .map((t) => [ax + (bx - ax) * t, ay + (by - ay) * t])
        })
        .map((point) => roll(point, isBack)),
  }
}

/** The measures of one of the two boxes, from its top left corner. */
interface Size {
  /** Where the paper of the nickname starts and ends. */
  name: { left: number; bottom: number }
  band: { top: number; bottom: number }
  /** How far from the middle the line between the teams is, at the top and at the bottom. */
  seam: { top: number; bottom: number }
  bend: { tube: number; rise: number }
  ribbon: { low: number; tip: number }
  medal: { y: number; radius: number }
  text: { top: number; left: number; side: number }
}

const SIZES: Record<"phone" | "desktop", Size> = {
  phone: {
    name: { left: 8, bottom: 43 },
    band: { top: 29, bottom: 66 },
    seam: { top: 5, bottom: -4.5 },
    bend: { tube: 13, rise: 8 },
    ribbon: { low: 74, tip: 81.5 },
    medal: { y: 104.5, radius: 26.5 },
    text: { top: 3, left: 24, side: 9 },
  },
  desktop: {
    name: { left: 11, bottom: 60 },
    band: { top: 47, bottom: 105 },
    seam: { top: 8.5, bottom: -6.5 },
    bend: { tube: 17, rise: 11.5 },
    ribbon: { low: 117, tip: 128 },
    medal: { y: 151, radius: 32.5 },
    text: { top: 9, left: 28, side: 9 },
  },
}

/**
 * The box at the top of the home page: the nickname, the ribbon of the two teams around it, and the
 * medal. From 130 px wide on a phone and 200 on a computer.
 */
export function drawWinsBox({
  width,
  id,
  grain,
  size,
  above = 24,
}: Options & {
  size: "phone" | "desktop"
  /** How far the papers go on above the box. */
  above?: number
}): WinsBoxDrawing {
  const { name, band, seam, bend: turn, ribbon, medal: coin, text }: Size = SIZES[size]
  const { top, bottom }: Size["band"] = band
  const ribbonWidth: number = size === "desktop" ? 46 : Math.min(40, Math.max(34, width * 0.172))
  /** Where the gold ribbon starts. The papers go on under it, since it swings: the one of the nickname to
   * its middle, where the medal hangs. */
  const end: number = width - ribbonWidth
  const under: number = end + 7
  const hangsAt: number = width - ribbonWidth / 2
  const middle: number = end / 2
  const seamAt: (y: number) => number = (y: number): number =>
    middle + seam.top + ((seam.bottom - seam.top) * (y - top)) / (bottom - top)
  const centre: Point = [seamAt((top + bottom) / 2), (top + bottom) / 2]
  const bend: Bend = bendAt(turn.tube, turn.tube, turn.rise)

  // The papers of the two teams go past the line between them, and each is cut along it
  const half: (isLeft: boolean, more: number) => Point[] = (
    isLeft: boolean,
    more: number,
  ): Point[] => {
    const [y0, y1]: [number, number] = [top - 30, bottom + 30]
    const far: number = isLeft ? -40 : width + 40
    return [
      [far, y0],
      [seamAt(y0) + more, y0],
      [seamAt(y1) + more, y1],
      [far, y1],
    ]
  }
  const blue: Point[] = rect(bend.fold, top, middle + 24, bottom)
  const red: Point[] = rect(middle - 24, top, under, bottom)
  const print: (corners: Point[], by: number) => Point[] = (
    corners: Point[],
    by: number,
  ): Point[] => [
    [corners[0][0], top + by],
    [corners[1][0], top + by],
    [corners[1][0], bottom - by],
    [corners[0][0], bottom - by],
  ]
  /** A band along the line between the teams, the colour of the paper. */
  const along: (from: number, to: number) => string = (from: number, to: number): string => {
    const [y0, y1]: [number, number] = [top + PRINT, bottom - PRINT]
    return path([
      [seamAt(y0) + from, y0],
      [seamAt(y0) + to, y0],
      [seamAt(y1) + to, y1],
      [seamAt(y1) + from, y1],
    ])
  }
  const rows: (from: (y: number) => number, to: (y: number) => number) => Point[] = (
    from: (y: number) => number,
    to: (y: number) => number,
  ): Point[] => [top + DOTS, bottom - DOTS].flatMap((y) => dotted([from(y), y], [to(y), y]))

  // The small dots that bend. The others are a pattern
  const bent: Point[] = []
  for (let column: number = 0; bend.fold < turn.tube - 0.9 - column * 1.8; column++)
    for (let y: number = top + PRINT + (column % 2) * 1.8; y < bottom - PRINT; y += 3.6)
      bent.push([turn.tube - 0.9 - column * 1.8, y])

  const blueDots: Point[] = rows(
    () => bend.fold,
    (y) => seamAt(y) - 0.6,
  )
  const blueInk: string = path(bend.shape(print(blue, PRINT)))
  const shade: number = turn.tube * 1.9
  const bluePaper: string = sheet(
    id,
    "liberal",
    bend.shape(outline(blue, ["scallops", "none", "scallops", "none"])),
    BLUE,
    3,
    dots(
      blueDots.map((dot) => bend.point(dot, false)),
      0.95,
      HOLES.liberal,
      blueDots.map(bend.narrow),
    ) +
      `<clipPath id="${id}-blue-ink"><path d="${blueInk}"/></clipPath>` +
      `<path fill="${INK.liberal}" d="${blueInk}"/><g clip-path="url(#${id}-blue-ink)">` +
      rays(centre, width + 60, RAYS.liberal, (points) => bend.shape(points)) +
      dots(
        bent.map((dot) => bend.point(dot, false)),
        0.62,
        RAYS.liberal,
        bent.map(bend.narrow),
      ) +
      `<path fill="url(#${id}-blue-dots)" d="${path(
        rect(turn.tube, top, middle + 24, bottom),
      )}"/></g>` +
      `<path fill="url(#${id}-colour)" d="${blueInk}"/>` +
      `<path fill="${BLUE.edges[4]}" d="${along(-3, 1)}"/>` +
      `<path fill="url(#${id}-bend)" d="${path(
        bend.shape(rect(bend.fold, top - 1.5, shade, bottom + 1.5)),
      )}"/>`,
  )
  const redInk: string = path(print(red, PRINT + 1.1))
  const redPaper: string = sheet(
    id,
    "fascist",
    outline(red, ["points", "none", "points", "none"]),
    RED,
    3,
    dots(
      rows(
        (y) => seamAt(y) + 0.6,
        () => under,
      ),
      0.95,
      HOLES.fascist,
    ) +
      `<path fill="${CREAM_LINE}" d="${path(print(red, PRINT))}"/>` +
      `<clipPath id="${id}-red-ink"><path d="${redInk}"/></clipPath>` +
      `<path fill="${INK.fascist}" d="${redInk}"/><g clip-path="url(#${id}-red-ink)">` +
      rays(centre, width + 60, RAYS.fascist) +
      `<path fill="url(#${id}-red-dots)" d="${redInk}"/></g>` +
      `<path fill="url(#${id}-colour)" d="${redInk}"/>` +
      `<path fill="${RED.edges[4]}" d="${along(-1, 3)}"/>`,
  )

  const back: Point[] = rect(bend.behind - 14, top, bend.fold, bottom)
  const backDots: Point[] = dotted([back[0][0], top + DOTS], [bend.fold, top + DOTS])
  const backPaper: string = sheet(
    id,
    "back",
    bend.shape(outline(back, ["scallops", "none", "none", "none"]), true),
    BLUE_BACK,
    2,
    `<path fill="#004a68" d="${path(
      bend.shape(rect(back[0][0], top + PRINT, bend.fold, bottom), true),
    )}"/>` +
      dots(
        backDots.map((dot) => bend.point(dot, true)),
        0.95,
        "#002b3d",
        backDots.map(bend.narrow),
      ) +
      `<path fill="url(#${id}-behind)" d="${path(
        bend.shape(rect(bend.behind, top - 1.5, bend.fold, bottom), true),
      )}"/>`,
  )

  const height: number = Math.ceil(coin.y + coin.radius + 3)
  const start: string = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(
    width,
  )}" height="${height}" viewBox="0 0 ${n(width)} ${height}" style="overflow:visible">`
  const svg: string =
    `${start}<defs>` +
    shared(id, grain) +
    halftone(`${id}-blue-dots`, RAYS.liberal, turn.tube) +
    halftone(`${id}-red-dots`, RAYS.fascist, 0) +
    gradient(
      `${id}-bend`,
      [
        [0, "#00131c", 0.45],
        [0.2, "#00131c", 0.2],
        [0.48, "#00131c", 0],
        [0.55, "#d8ffff", 0],
        [0.75, "#d8ffff", 0.06],
        [1, "#d8ffff", 0],
      ],
      [0, 0, shade, 0],
      true,
    ) +
    gradient(
      `${id}-behind`,
      [
        [0, "#00131c", 0.15],
        [1, "#00131c", 0.6],
      ],
      [0, 0, turn.tube, 0],
      true,
    ) +
    `<clipPath id="${id}-left"><path d="${path(half(true, 0.3))}"/></clipPath>` +
    `<clipPath id="${id}-right"><path d="${path(half(false, 0))}"/></clipPath></defs>` +
    backPaper +
    creamSheet(id, rect(name.left, -above, hangsAt, name.bottom), 0) +
    `<g clip-path="url(#${id}-left)">${bluePaper}</g><g clip-path="url(#${id}-right)">${redPaper}</g>` +
    `</svg>`

  const place: (left: number, right: number) => Place = (left: number, right: number): Place => ({
    left: Math.round(left),
    top: top + 1,
    width: Math.round(right - left),
    height: bottom - top,
  })
  return {
    svg,
    width,
    height,
    name: {
      left: text.left,
      top: text.top,
      width: Math.floor(end - text.left - 2),
      height: top - text.top,
    },
    liberal: place(text.side, middle - 2),
    fascist: place(middle + 3, end - 1),
    // What they share with the box is in its SVG
    ribbonSvg: `${start}${goldRibbon(id, end, width, ribbon.low, ribbon.tip, above)}</svg>`,
    medalSvg: `${start}${medal(id, hangsAt, coin.y, coin.radius, true)}</svg>`,
    medal: { x: hangsAt, y: coin.y },
    ring: { x: hangsAt, y: coin.y - ringAbove(coin.radius) },
  }
}

interface Banner {
  paper: Paper
  teeth: Teeth
  corners: Point[]
  /** The side under the medal: it has no edge. */
  inner: number
}

/** The two banners of My profile, with the medal between them. From 335 px wide, or the texts don't fit. */
export function drawBanners({ width, id, grain }: Options): BannersDrawing {
  const isWide: boolean = width >= 380
  const radius: number = isWide ? 49 : 45
  const notch: number = isWide ? 14 : 11
  const [top, bottom]: [number, number] = [20, 84]
  const [middle, low]: [number, number] = [width / 2, (top + bottom) / 2]
  const teams: Record<"liberal" | "fascist", Banner> = {
    liberal: {
      paper: BLUE,
      teeth: "scallops",
      corners: [
        [TEETH, top],
        [middle, top],
        [middle, bottom],
        [TEETH, bottom],
        [TEETH + notch, low],
      ],
      inner: 1,
    },
    fascist: {
      paper: RED,
      teeth: "points",
      corners: [
        [middle, top],
        [width - TEETH, top],
        [width - TEETH - notch, low],
        [width - TEETH, bottom],
        [middle, bottom],
      ],
      inner: 4,
    },
  }
  const banner: (team: "liberal" | "fascist") => string = (team: "liberal" | "fascist"): string => {
    const { paper, teeth, corners, inner }: Banner = teams[team]
    const by: (value: number) => number[] = (value: number): number[] =>
      corners.map((_, i) => (i === inner ? 0 : value))
    const around: Point[] = inset(corners, by(DOTS))
    const line: string = path(inset(corners, by(PRINT)))
    const ink: string = team === "fascist" ? path(inset(corners, by(PRINT + 1.1))) : line
    return sheet(
      id,
      team,
      outline(
        corners,
        corners.map((_, i) => (i === inner ? "none" : teeth)),
      ),
      paper,
      3,
      dots(
        around.flatMap((corner, i) =>
          i === inner ? [] : dotted(corner, around[(i + 1) % around.length]),
        ),
        0.95,
        HOLES[team],
      ) +
        (team === "fascist" ? `<path fill="${CREAM_LINE}" d="${line}"/>` : "") +
        `<clipPath id="${id}-${team}-ink"><path d="${ink}"/></clipPath><path fill="${INK[team]}" d="${ink}"/>` +
        `<g clip-path="url(#${id}-${team}-ink)">${rays([middle, low], width, RAYS[team])}` +
        `<path fill="url(#${id}-${team}-dots)" d="${ink}"/></g><path fill="url(#${id}-colour)" d="${ink}"/>`,
    )
  }
  const height: number = 104
  const text: number = notch + 10
  return {
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${n(
        width,
      )}" height="${height}" viewBox="0 0 ${n(width)} ${height}" style="overflow:visible"><defs>` +
      shared(id, grain) +
      halftone(`${id}-liberal-dots`, RAYS.liberal, 0) +
      halftone(`${id}-fascist-dots`, RAYS.fascist, 0) +
      `</defs>${banner("liberal")}${banner("fascist")}${medal(
        id,
        middle,
        low,
        radius,
        false,
      )}</svg>`,
    width,
    height,
    liberal: { left: text, top, width: middle - radius - text, height: bottom - top },
    fascist: { left: middle + radius, top, width: middle - radius - text, height: bottom - top },
    medal: { x: middle, y: low },
  }
}

/** The paper box of the nickname in My profile. */
export function drawNameBox({
  width,
  id,
  grain,
  height = 63,
}: Options & { height?: number }): Drawing {
  return {
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${n(
        width,
      )}" height="${height}" viewBox="0 0 ${n(
        width,
      )} ${height}" style="overflow:visible"><defs>${shared(id, grain)}</defs>` +
      creamSheet(id, rect(TEETH, TEETH, width - TEETH, height - 3), 0) +
      `</svg>`,
    width,
    height,
  }
}

/** The paper of the number of games played: its label on black, and the number between two ornaments. */
export function drawGamesPlayed({ width, id, grain }: Options): GamesDrawing {
  const height: number = 52
  const ink: string = "#27332e"
  const corners: Point[] = rect(TEETH, TEETH, width - TEETH, height - 3)
  const even: (by: number) => Point[] = (by: number): Point[] =>
    inset(
      corners,
      corners.map(() => by),
    )
  const around: Point[] = even(DOTS)
  const line: Point[] = even(LINE)
  const [[left, top], , [right, bottom]]: Point[] = line
  const split: number = left + 92
  const [middle, low]: [number, number] = [(split + right) / 2, (top + bottom) / 2]
  /** On the left of the number with -1, on its right with 1. */
  const ornament: (way: number, end: number) => string = (way: number, end: number): string =>
    `<path stroke="${ink}" stroke-width="1.5" d="${[-2.2, 2.2]
      .map((y) => `M${n(end)} ${n(low + y)}H${n(middle + way * 45)}`)
      .join("")}"/>` +
    `<path fill="${ink}" d="M${n(middle + way * 36 - 4.4)} ${n(low)}l4.4-5.4l4.4 5.4l-4.4 5.4z"/>`
  const place: (from: number, wide: number) => Place = (from: number, wide: number): Place => ({
    left: from,
    top,
    width: wide,
    height: bottom - top,
  })
  return {
    svg:
      `<svg xmlns="http://www.w3.org/2000/svg" width="${n(
        width,
      )}" height="${height}" viewBox="0 0 ${n(
        width,
      )} ${height}" style="overflow:visible"><defs>${shared(id, grain)}</defs>` +
      sheet(
        id,
        "games",
        outline(
          corners,
          corners.map(() => "points"),
        ),
        MINT,
        3,
        dots(
          around.flatMap((corner, i) => dotted(corner, around[(i + 1) % around.length])),
          0.85,
          ink,
        ) +
          `<path fill="url(#${id}-colour)" d="${path(rect(split, top, right, bottom))}"/>` +
          `<path fill="none" stroke="${ink}" stroke-width="1.4" d="${path(line)}"/>` +
          `<path fill="${ink}" d="${path(rect(left, top, split, bottom))}"/>` +
          ornament(-1, split + 14) +
          ornament(1, right - 14),
        { grains: 2 },
      ) +
      `</svg>`,
    width,
    height,
    label: place(left, split - left),
    count: place(middle - 30, 60),
  }
}
