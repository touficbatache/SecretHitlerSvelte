/**
 * Draws the stamped frames of the new look: `node scripts/frames.mjs` writes src/lib/design/art/frames.
 *
 * Each picture has no size of its own: it takes the size of what it goes round (100vw by 100vh in here),
 * and works out how many teeth and dots fit, so that they end evenly in the corners. Nothing is repeated
 * by the browser: repeated pieces leave hairlines between them when they don't end on a whole pixel of
 * the screen, at 80% zoom for example.
 *
 * All sizes are in px from the edge of the paper. Round the paper there is room for the thickness: 2px on
 * the left, on the right and at the top, and 10px at the bottom.
 */
import { writeFileSync } from "node:fs"

const OUT = "src/lib/design/art/frames"
const EDGE = 2
const BELOW = 10
/** How deep the points are. */
const DEPTH = 2.6

/* Of the paper: its bright edge at the top and on the left, the same at the bottom and on the right, both
   again a little further in, then its face. Of its sides: the colour of two lines out of three, then the third. */
const RED = {
  paper: ["#ff9268", "#c7573b", "#fc8059", "#e36343", "#f96d4a"],
  sides: ["#5c160c", "#751c0f"],
}
const BLUE = {
  paper: ["#92ffff", "#53adbb", "#7decf4", "#5fc5d5", "#68d8ea"],
  sides: ["#063442", "#074254"],
}
const CREAM = {
  light: ["#fff", 0.5, "#c98a2c", 0.13],
  paper: ["#fffaed", "#ccc2a6", "#fff6dc", "#e8ddbc", "#fff3cf"],
  sides: ["#92805c", "#baa375"],
}
const DARK = {
  paper: ["#f2eddd", "#b1a684", "#e6dcbe", "#c9bc96", "#ddcfa5"],
  sides: ["#121414", "#171919"],
}
const GREEN = {
  paper: ["#93ffe0", "#55a98b", "#7ee9c7", "#60c09e", "#6ad3ae"],
  sides: ["#26523e", "#30684f"],
}
const MINT = {
  light: ["#e4fff4", 0.4, "#00543a", 0.14],
  paper: ["#7ff0c8", "#53a486", "#74deb8", "#5fbb99", "#68cda8"],
  sides: ["#26523e", "#30684f"],
}
const GREY = {
  light: ["#fff", 0.12, "#000", 0.08],
  paper: ["#bcbab3", "#727067", "#a3a198", "#827f75", "#8f8c81"],
  sides: ["#3a3834", "#4a4742"],
}
const BLACK = {
  paper: ["#53544e", "#282823", "#43443d", "#2f302a", "#35362f"],
  sides: ["#10100c", "#14140f"],
}
const SCARLET = {
  light: ["#ff9a70", 0.3, "#5c0000", 0.2],
  paper: ["#ff4b2e", "#b12e1a", "#ee4228", "#c9351e", "#dd3a21"],
  sides: ["#540e0a", "#6b120d"],
}
const GOLD = {
  light: ["#fff", 0.4, "#a05a00", 0.12],
  paper: ["#fcefd3", "#c6ab6f", "#f9e1ab", "#e1c37e", "#f7d68b"],
  sides: ["#80541a", "#a36b21"],
}
const SILVER = {
  light: ["#fff", 0.5, "#8a7440", 0.12],
  paper: ["#f9f7f1", "#c0bbae", "#f4f0e4", "#dad5c6", "#f0eada"],
  sides: ["#746c60", "#948a7a"],
}
const TARGET = {
  light: ["#ff9a70", 0.25, "#5c0000", 0.15],
  paper: ["#d96e5f", "#a12615", "#d04c39", "#b72c18", "#c9301a"],
  sides: ["#5c160c", "#751c0f"],
}

/* The teeth: points that start `from` the corner, or scallops of the radius `from`, one every `step`,
   up to a side `long`: at least 1200, so that a file opened on its own is whole too */
const points = (from, step, long) => ({ kind: "points", from, step, long })
const scallops = (from, step, long) => ({ kind: "scallops", from, step, long })
const plain = (from, long) => ({ kind: "plain", from, long })

/* thick: how thick the paper is. dots: colour, how far in, width, one every. centre: colour, how far in.
   lines: colour, how far in, width. rounds: the quarter circles in the corners of the centre: colour, radius,
   radius of the bend of the line around them. hole: where the hole in the middle starts. Its colour is --in, in
   frames.css, and has to be the one of centre. light: what the light does inside the
   first line, at the top and at the bottom; "glow" is for paper without a line, in its middle. */
const ON_DARK = ["#fff", 0.05, "#000", 0.12]
const FRAMES = {
  black: {
    ...BLACK,
    teeth: points(4.5, 4.8, 1200),
    thick: 4,
    dots: ["#0c0c0b", 5, 1.84, 2.556],
    centre: ["#141413", 8],
    lines: [["#3f4039", 9.8, 0.9]],
    rounds: ["#3f4039", 3, 5],
    hole: 13,
  },
  blue: {
    ...BLUE,
    teeth: scallops(3, 5.375, 2400),
    thick: 4,
    dots: ["#004e6e", 5.2, 1.9, 2.573],
    centre: ["#005477", 7.6],
    hole: 13,
  },
  "blue-banner": {
    ...BLUE,
    glow: ["#d8ffff", 0.45],
    teeth: scallops(3.4, 6.171, 1200),
    thick: 7,
    dots: ["#004e6e", 6.2, 2.1, 2.892],
    hole: 13,
  },
  "blue-deep": {
    ...BLUE,
    teeth: scallops(3, 5.375, 2400),
    thick: 4,
    dots: ["#004e6e", 5.2, 1.9, 2.573],
    centre: ["#003c55", 7.6],
    hole: 13,
  },
  "blue-icon": {
    ...BLUE,
    teeth: scallops(2.5, 4.667, 1200),
    thick: 4,
    dots: ["#004e6e", 4.8, 1.7, 2.6],
    centre: ["#005477", 7],
    hole: 13,
  },
  "blue-tag": {
    ...BLUE,
    teeth: scallops(1.8, 3.044, 1200),
    thick: 1.5,
    centre: ["#005477", 2.4],
    hole: 5,
  },
  cream: {
    ...CREAM,
    teeth: points(4.5, 5, 1200),
    thick: 6,
    dots: ["#3a3a36", 5.2, 1.9, 2.573],
    lines: [
      ["#2b2c2a", 8, 1.5],
      ["#a08f66", 10.8, 0.7],
    ],
    hole: 13,
  },
  "cream-thin": {
    ...CREAM,
    teeth: points(4.5, 5, 1200),
    thick: 5,
    dots: ["#3a3a36", 5.2, 1.9, 2.573],
    lines: [
      ["#2b2c2a", 8, 1.5],
      ["#a08f66", 10.8, 0.7],
    ],
    hole: 13,
  },
  dark: {
    ...DARK,
    teeth: points(4.5, 5, 1200),
    thick: 6,
    dots: ["#2b2c2a", 5.6, 1.9, 2.52],
    centre: ["#2b2c2a", 8.4],
    lines: [["#6d695c", 10.4, 1]],
    hole: 13,
  },
  digit: { ...CREAM, teeth: points(4, 4, 1200), thick: 4, lines: [["#2b2c2a", 4, 1]], hole: 5 },
  "gold-tag": {
    ...GOLD,
    teeth: points(4.7, 3.086, 1200),
    thick: 2.5,
    lines: [["#6b4a14", 2.9, 0.7]],
    hole: 5,
  },
  green: {
    ...GREEN,
    teeth: points(4.5, 5, 2400),
    thick: 4,
    dots: ["#1f4236", 5.2, 1.9, 2.573],
    centre: ["#1f4236", 7.6],
    hole: 13,
  },
  "green-sign": {
    ...GREEN,
    teeth: points(4.5, 5, 1200),
    thick: 4,
    dots: ["#1f4236", 5.2, 1.9, 2.573],
    centre: ["#1c2a25", 7.6],
    hole: 13,
  },
  grey: {
    ...GREY,
    teeth: scallops(3, 5.375, 1200),
    thick: 2,
    dots: ["#5f5d55", 5.4, 1.9, 2.547],
    lines: [
      ["#5f5d55", 8.4, 1.4],
      ["#5f5d55", 11.2, 0.6],
    ],
    hole: 13,
  },
  mint: {
    ...MINT,
    teeth: scallops(3, 5.375, 1200),
    thick: 7,
    dots: ["#1f2b26", 5.4, 1.9, 2.547],
    lines: [
      ["#1f2b26", 8.4, 1.4],
      ["#1f2b26", 11.2, 0.6],
    ],
    hole: 13,
  },
  panel: {
    ...DARK,
    teeth: points(5.75, 6.417, 2400),
    thick: 7,
    dots: ["#2b2c2a", 6.4, 2.2, 3.1],
    centre: ["#2b2c2a", 9.6],
    lines: [["#6d695c", 12.5, 1.2]],
    rounds: ["#ddcfa5", 5, 8.2],
    hole: 19,
  },
  red: {
    ...RED,
    teeth: points(4.5, 5, 2400),
    thick: 4,
    dots: ["#930606", 5.2, 1.9, 2.573],
    centre: ["#9d0606", 7.6],
    hole: 13,
  },
  "red-banner": {
    ...RED,
    glow: ["#ffc08a", 0.4],
    teeth: points(4, 6, 1200),
    thick: 7,
    dots: ["#930606", 6.2, 2.1, 2.892],
    hole: 13,
  },
  "red-deep": {
    ...RED,
    teeth: points(4.5, 5, 2400),
    thick: 4,
    dots: ["#930606", 5.2, 1.9, 2.573],
    centre: ["#700303", 7.6],
    hole: 13,
  },
  "red-icon": {
    ...RED,
    teeth: points(5, 4.4, 1200),
    thick: 4,
    dots: ["#930606", 4.8, 1.7, 2.036],
    centre: ["#9d0606", 7],
    hole: 13,
  },
  "red-tag": {
    ...RED,
    teeth: points(4.25, 3.214, 1200),
    thick: 1.5,
    centre: ["#9d0606", 2.4],
    hole: 5,
  },
  row: {
    ...DARK,
    teeth: plain(4, 1200),
    thick: 5,
    dots: ["#2b2c2a", 5.6, 1.9, 2.52],
    centre: ["#2b2c2a", 8.4],
    lines: [["#6d695c", 10.4, 1]],
    hole: 13,
  },
  scarlet: {
    ...SCARLET,
    teeth: points(4.5, 5, 1200),
    thick: 7,
    dots: ["#560505", 5.4, 1.9, 2.547],
    lines: [
      ["#fbf3b0", 8.4, 1.4],
      ["#fbf3b0", 11.2, 0.6],
    ],
    hole: 13,
  },
  "silver-tag": {
    ...SILVER,
    teeth: scallops(1.6, 3.089, 1200),
    thick: 2.5,
    lines: [["#55524a", 2.9, 0.7]],
    hole: 5,
  },
  "target-tag": {
    ...TARGET,
    teeth: points(5, 3, 1200),
    thick: 2.5,
    lines: [["#fbf3b0", 2.9, 0.75]],
    hole: 5,
  },
}

const n = (value) => String(Math.round(value * 1000) / 1000).replace(/^(-?)0\./, "$1.")

/** Stretches a row of teeth or dots a little, so that a whole number of them fits on the side. */
function fit(name, from, step) {
  const rule = (side, lost) => {
    const count = `tan(atan2(100${side} - ${n(lost + 2 * from)}px,${n(step)}px))`
    return `scaleX(calc(${count}/max(1,round(${count}))))`
  }
  return `.${name}x{transform:${rule("vw", 2 * EDGE)}}.${name}y{transform:${rule(
    "vh",
    EDGE + BELOW,
  )}}`
}

/* A row along each side. It goes on after the other corner: the picture cuts it `spare` px after the last
   tooth, under what is drawn in that corner. `inset` is how far in it starts, `from` how far along. */
const cut = (from, spare) => [EDGE + from - spare, BELOW + from - spare]
const atTop = (row, name, inset, from, spare) =>
  `<svg x="${n(-cut(from, spare)[0])}"><g transform="translate(${n(
    cut(from, spare)[0] + EDGE + from,
  )} ${n(EDGE + inset)})"><use href="#${row}" class="${name}x"/></g></svg>`
const atBottom = (row, name, inset, from, spare) =>
  `<svg x="${n(
    -cut(from, spare)[0],
  )}" height="200%"><svg y="50%" overflow="visible"><g transform="matrix(1 0 0 -1 ${n(
    cut(from, spare)[0] + EDGE + from,
  )} ${n(-BELOW - inset)})"><use href="#${row}" class="${name}x"/></g></svg></svg>`
const atLeft = (row, name, inset, from, spare) =>
  `<svg y="${n(-cut(from, spare)[1])}"><g transform="matrix(0 1 1 0 ${n(EDGE + inset)} ${n(
    cut(from, spare)[1] + EDGE + from,
  )})"><use href="#${row}" class="${name}y"/></g></svg>`
const atRight = (row, name, inset, from, spare) =>
  `<svg y="${n(
    -cut(from, spare)[1],
  )}"><svg x="100%" overflow="visible"><g transform="matrix(0 1 -1 0 ${n(-EDGE - inset)} ${n(
    cut(from, spare)[1] + EDGE + from,
  )})"><use href="#${row}" class="${name}y"/></g></svg></svg>`

/** Something drawn from the corner of the paper, in the corners asked for: "tl", "tr", "bl", "br". */
function inCorners(drawing, corners) {
  const place = {
    tl: `<g transform="translate(${EDGE} ${EDGE})">${drawing}</g>`,
    tr: `<svg x="100%" overflow="visible"><g transform="matrix(-1 0 0 1 ${-EDGE} ${EDGE})">${drawing}</g></svg>`,
    bl: `<svg y="100%" overflow="visible"><g transform="matrix(1 0 0 -1 ${EDGE} ${-BELOW})">${drawing}</g></svg>`,
    br: `<svg x="100%" y="100%" overflow="visible"><g transform="matrix(-1 0 0 -1 ${-EDGE} ${-BELOW})">${drawing}</g></svg>`,
  }
  return corners.map((corner) => place[corner]).join("")
}

/** A line all round, from `inset` to `inset + width`. */
const ring = (colour, inset, width, corner = 0) => {
  const at = inset + width / 2
  return `<rect fill="none" stroke="${colour}" stroke-width="${n(width)}" x="${n(
    EDGE + at,
  )}" y="${n(EDGE + at)}"${corner ? ` rx="${n(corner)}"` : ""} style="width:calc(100% - ${n(
    2 * (EDGE + at),
  )}px);height:calc(100% - ${n(EDGE + BELOW + 2 * at)}px)"/>`
}

const CORNERS = ["tl", "tr", "bl", "br"]
/** A quarter circle in a corner, `inset` px in. */
const quarter = (inset, radius) =>
  `M${n(inset)} ${n(inset)}h${n(radius)}a${n(radius)} ${n(radius)} 0 0 1-${n(radius)} ${n(radius)}Z`

/** A line all round that bends around a quarter circle in each corner of the centre. The square corners of
    the line are covered, so that its straight sides and its bends are never two pieces side by side. */
function bentLine([centre, inset], [colour, at, width], [, , bend]) {
  // The bend is cut along the outer edge of the line
  const near = at - width / 2
  const far = (radius) => n(inset + Math.sqrt(radius ** 2 - (near - inset) ** 2))
  const [inner, outer] = [bend - width / 2, bend + width / 2]
  const line = `M${far(inner)} ${n(near)}A${n(inner)} ${n(inner)} 0 0 1 ${n(near)} ${far(
    inner,
  )}V${far(outer)}A${n(outer)} ${n(outer)} 0 0 0 ${far(outer)} ${n(near)}Z`
  return (
    ring(colour, near, width) +
    inCorners(
      `<path fill="${centre}" d="${quarter(inset, bend)}"/><path fill="${colour}" d="${line}"/>`,
      CORNERS,
    )
  )
}

/** The light on the paper, inside its first line, or around its middle when it has none. The edge stays
    bright, so nothing shows where the light ends. */
function lightOn(inset, [top, topStrength, bottom, bottomStrength]) {
  const stop = (at, colour, strength) =>
    `<stop offset="${at}" stop-color="${colour}" stop-opacity="${strength}"/>`
  return `<linearGradient id="l" x2="0" y2="1">${stop(0, top, topStrength)}${stop(
    0.45,
    top,
    0,
  )}${stop(0.45, bottom, 0)}${stop(1, bottom, bottomStrength)}</linearGradient>${area("l", inset)}`
}
const glowOn = ([colour, strength]) =>
  `<radialGradient id="l"><stop stop-color="${colour}" stop-opacity="${strength}"/><stop offset="1" stop-color="${colour}" stop-opacity="0"/></radialGradient>${area(
    "l",
    0,
  )}`
const area = (fill, inset) =>
  `<rect fill="url(#${fill})" x="${n(EDGE + inset)}" y="${n(
    EDGE + inset,
  )}" style="width:calc(100% - ${n(2 * (EDGE + inset))}px);height:calc(100% - ${n(
    EDGE + BELOW + 2 * inset,
  )}px)"/>`

/** The paper's teeth `inset` px in: light at the top and on the left, dark at the bottom and on the right.
    The lower left corner is light on the left and dark below. */
function edges({ kind, from }, inset, light, dark, isFace) {
  if (kind === "plain") {
    const shape = (colour) => ring(colour, inset, from, from / 2 - inset)
    if (isFace) return shape(light)
    const under = 3.4 + (inset ? 0.6 : 0)
    return (
      shape(light) +
      `<g transform="translate(0 ${n(
        -BELOW - under,
      )})"><svg y="100%"><svg y="-100%" overflow="visible"><g transform="translate(0 ${n(
        BELOW + under,
      )})">${shape(dark)}</g></svg></svg></g>` +
      `<g transform="translate(${
        -EDGE - 3
      } 0)"><svg x="100%" y="7"><svg x="-100%" y="-7" overflow="visible"><g transform="translate(${
        EDGE + 3
      } 0)">${shape(dark)}</g></svg></svg></g>`
    )
  }
  if (kind === "points") {
    const args = ["t", "t", inset, from, 1.5]
    const corner = `<path d="M${n(inset)} ${n(inset)}H${n(from)}V${n(from)}H${n(inset)}Z"/>`
    const foot = `<path d="M${n(inset)} ${n(inset)}H${n(from)}V${n(inset ? 4 : 3.4)}H${n(
      inset,
    )}Z"/>`
    return (
      `<g fill="${dark}">${atRight(...args)}${atBottom(...args)}${inCorners(corner, ["br"])}</g>` +
      `<g fill="${light}">${atTop(...args)}${atLeft(...args)}${inCorners(corner, [
        "tl",
        "tr",
        "bl",
      ])}</g>` +
      (isFace ? "" : `<g fill="${dark}">${inCorners(foot, ["bl"])}</g>`)
    )
  }
  const args = ["t", "t", from, from, 1]
  const width = 2 * (from - inset)
  const corner = `<circle cx="${n(from)}" cy="${n(from)}" r="${n(from - inset)}" stroke="none"/>`
  const foot = `<path d="M${n(inset)} ${n(from)}a${n(width / 2)} ${n(width / 2)} 0 0 1 ${n(
    width,
  )} 0Z"/>`
  return (
    `<g stroke-width="${n(width)}" stroke="${dark}" fill="${dark}">${atRight(...args)}${atBottom(
      ...args,
    )}${inCorners(corner, ["br"])}</g>` +
    `<g stroke-width="${n(width)}" stroke="${light}" fill="${light}">${atTop(...args)}${atLeft(
      ...args,
    )}${inCorners(corner, ["tl", "tr", "bl"])}</g>` +
    (isFace ? "" : `<g fill="${dark}">${inCorners(foot, ["bl"])}</g>`)
  )
}

function frame({
  paper,
  sides,
  teeth,
  thick,
  dots,
  centre,
  lines = [],
  rounds,
  hole,
  light: shine = ON_DARK,
  glow,
}) {
  const [light, dark, lightIn, darkIn, face] = paper
  const { kind, from, step, long } = teeth
  const count = Math.ceil(long / step)
  // How far in a row of points goes: under the face, but not into the hole
  const inside = Math.min(DEPTH + 4, hole - 1.4)
  const row =
    kind === "points"
      ? `<path id="t" d="M-1.5 ${n(inside)}V0H0${`l${n(step / 2)} ${DEPTH} ${n(
          step / 2,
        )}-${DEPTH}`.repeat(count)}V${n(inside)}Z"/>`
      : `<path id="t" fill="none" stroke-linecap="round" stroke-dasharray=".001 ${n(
          step - 0.001,
        )}" d="M0 0H${long}"/>`
  // The sides of the paper: its outline again and again, half a px lower each time. Only what shows,
  // and not with <use>: Safari misplaces what has its own <svg> in it
  const outline =
    kind === "plain"
      ? ring("currentColor", 0, from, from / 2)
      : kind === "points"
      ? ["atLeft", "atRight", "atBottom"]
          .map((side) => ({ atLeft, atRight, atBottom }[side]("t", "t", 0, from, 1.5)))
          .join("") +
        inCorners(`<path d="M0 0H${n(from)}V${n(from)}H0Z"/>`, ["tl", "tr", "bl", "br"])
      : `<g stroke="currentColor" stroke-width="${n(2 * from)}">${atLeft(
          "t",
          "t",
          from,
          from,
          1,
        )}${atRight("t", "t", from, from, 1)}${atBottom("t", "t", from, from, 1)}</g>` +
        inCorners(`<circle cx="${n(from)}" cy="${n(from)}" r="${n(from)}"/>`, [
          "tl",
          "tr",
          "bl",
          "br",
        ]) +
        ring("currentColor", from, Math.min(4, hole - from - thick))
  const layers = Array.from({ length: thick * 2 }, (_, index) => thick * 2 - index)
    .map(
      (k) =>
        `<g transform="translate(0 ${n(k / 2)})" color="${
          sides[k % 3 === 1 ? 1 : 0]
        }" fill="currentColor">${outline}</g>`,
    )
    .join("")
  const body = kind === "points" ? DEPTH + 1.8 : kind === "plain" ? from - 0.5 : from
  let drawing = layers
  drawing +=
    edges(teeth, 0, light, dark) +
    edges(teeth, 0.6, lightIn, darkIn) +
    edges(teeth, 1.3, face, face, true)
  // Not up to the hole when the centre has its own colour: its edge would show there, as a line
  drawing += ring(face, body, (centre ? centre[1] + 1 : hole) - body)
  if (centre) drawing += ring(centre[0], centre[1], hole - centre[1])
  if (rounds) drawing += bentLine(centre, lines[0], rounds)
  drawing += glow ? glowOn(glow) : lightOn(centre?.[1] ?? lines[0][1], shine)
  // Over the light, and a little over the paper: they are one piece with it
  if (rounds)
    drawing += inCorners(
      `<path fill="${rounds[0]}" d="M${n(centre[1] - 0.4)} ${n(centre[1] - 0.4)}h${n(
        rounds[1] + 0.4,
      )}v.4a${n(rounds[1])} ${n(rounds[1])} 0 0 1-${n(rounds[1])} ${n(rounds[1])}h-.4Z"/>`,
      CORNERS,
    )
  if (dots) {
    const [colour, inset, width] = dots
    const args = ["d", "d", inset, inset, width / 2 + 0.2]
    drawing += `<g stroke="${colour}" stroke-width="${n(width)}">${atTop(...args)}${atBottom(
      ...args,
    )}${atLeft(...args)}${atRight(...args)}</g>`
  }
  if (!rounds)
    for (const [colour, at, width] of lines) drawing += ring(colour, at - width / 2, width)
  const css =
    (kind === "plain" ? "" : fit("t", from, step)) + (dots ? fit("d", dots[1], dots[3]) : "")
  const dotRow = dots
    ? `<path id="d" fill="none" stroke-linecap="round" stroke-dasharray=".001 ${n(
        dots[3] - 0.001,
      )}" d="M0 0H${long}"/>`
    : ""
  return `<svg xmlns="http://www.w3.org/2000/svg"><style>${css}</style><defs>${
    kind === "plain" ? "" : row
  }${dotRow}</defs>${drawing}</svg>\n`
}

for (const [name, options] of Object.entries(FRAMES))
  writeFileSync(`${OUT}/${name}.svg`, frame(options))
