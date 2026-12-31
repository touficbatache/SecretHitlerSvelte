/**
 * Takes the pictures of the README: `npm run dev` in one terminal, then `node scripts/pictures.mjs` in
 * another writes docs/pictures. With names, only those screens: `node scripts/pictures.mjs home game`.
 *
 * The screens are the previews of /design, with made-up players. Each one is written alone (.jpg), and in
 * its phone or computer with nothing around it (.webp). The pictures with several of them are put
 * together at the end. As .png, all of them would weigh about 100 MB.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"

import { chromium } from "@playwright/test"

const APP = process.env.APP ?? "http://127.0.0.1:5173"
const OUT = "docs/pictures"

/** An iPhone 17: 1206 x 2622 pixels, 3 for each one of the page. The status bar is 62 high. */
const PHONE = {
  name: "phone",
  width: 402,
  height: 874,
  scale: 3,
  insets: { top: 62, bottom: 34, left: 0, right: 0 },
  // The page goes under the status bar, which has to stay readable
  shade: "linear-gradient(#000 0, #000000f2 40px, #00000090 62px, #0000 92px)",
}
/** A MacBook Pro 14: the page fills its screen, up to the round corners. */
const COMPUTER = { name: "computer", width: 1512, height: 993, scale: 2 }

// "You" first. In the game, you are Hitler: with six players, Hitler knows who the fascist is
const SIX =
  "Alex:hitler,Emma:liberal_1,Mia:fascist_frog,Lily:liberal_2,Noah:liberal_3,Jack:liberal_4"
const EIGHT = `${SIX},Ryan:fascist_snake,Sophie:liberal_5`
const EIGHT_AS_LIBERAL =
  "Alex:liberal_6,Emma:liberal_1,Mia:liberal_2,Lily:hitler,Noah:liberal_3,Jack:fascist_frog,Ryan:liberal_5,Sophie:fascist_lizard"
const GAME = `table?players=${SIX}&president=Emma&offline=&liberal=2&fascist=3&draw=9&discard=0&react=Noah:liar`
const LIBERAL_SIX = EIGHT_AS_LIBERAL.split(",").slice(0, 6).join()
const VOTE = `gameplay?players=${LIBERAL_SIX}&president=Emma&offline=&liberal=4&fascist=3&phase=election_voting`
const PROFILE = "profile?name=Alex&wins=12,9"

const openReactions = (page) => page.getByRole("button", { name: "React", exact: true }).click()
const chooseNo = (page) => page.locator(".ballots > *").last().click()
const toTheEnd = (page) =>
  page.locator(".page").evaluate((element) => element.scrollTo(0, element.scrollHeight))
/** The reaction comes back again and again. This stops everything while it is at its largest. */
async function duringReaction(page) {
  // Looked at on every frame: between two of them there is less than a second
  await page.waitForFunction(() => document.querySelector(".reaction") === null)
  await page.waitForFunction(() => document.querySelector(".reaction") !== null)
  await page.waitForTimeout(700)
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 200))
  await page.evaluate(() => document.getAnimations().forEach((animation) => animation.pause()))
}

/**
 * The end of a game: its frame has round corners, and black around them. The ones at the bottom are those
 * of the screen. On a phone, it starts below a black status bar. In the app the corners are square (see
 * .rays in backgrounds.css).
 */
const roundFrame = (top, topRadius, bottomRadius) => (page) =>
  page.evaluate(
    ([top, topRadius, bottomRadius]) => {
      const end = document.querySelector(".rays.end")
      const { width, height } = end.getBoundingClientRect()
      const styles = getComputedStyle(end)
      // The frame is larger on a large screen: its --z
      const zoom = parseFloat(styles.borderImageWidth) / 27
      // The corners of Apple's screens and windows: longer and softer than a quarter of a circle
      const outline = (insetInFrame) => {
        const inset = insetInFrame * zoom
        const inside = (radius) => Math.max(radius - inset, 4 * zoom)
        const corner = (x, y, radius, isTurned) => {
          const [a, b, c] = [
            [1.528665, 0, 1.088493, 0, 0.868407, 0, 0.631494, 0.074911],
            [0.372824, 0.16906, 0.16906, 0.372824, 0.074911, 0.631494],
            [0, 0.868407, 0, 1.088493, 0, 1.528665],
          ].map((points) => points.map((point) => point * radius))
          // Each one starts where the line before it ends, going round clockwise
          const at = (points) =>
            points
              .flatMap((_, k) => (k % 2 === 0 ? [[points[k], points[k + 1]]] : []))
              .map(([along, away]) =>
                isTurned
                  ? [x + Math.sign(width / 2 - x) * away, y + Math.sign(height / 2 - y) * along]
                  : [x + Math.sign(width / 2 - x) * along, y + Math.sign(height / 2 - y) * away],
              )
              .join(" ")
          const [start, ...rest] = at(a).split(" ")
          return `${start}C${rest.join(" ")}C${at(b)}C${at(c)}`
        }
        const [right, bottom] = [width - inset, height - inset]
        return `M${corner(right, top + inset, inside(topRadius), false)}L${corner(
          right,
          bottom,
          inside(bottomRadius),
          true,
        )}L${corner(inset, bottom, inside(bottomRadius), false)}L${corner(
          inset,
          top + inset,
          inside(topRadius),
          true,
        )}Z`
      }
      const line = (inset, colour, more = "") =>
        `<path d="${outline(inset)}" fill="none" stroke="${colour}" stroke-width="${
          2.4 * zoom
        }" ${more}/>`
      const dots = end.classList.contains("blue") ? "#005477" : "#9f0606"
      end.style.borderImage = "none"
      end.style.boxShadow = "none"
      end.insertAdjacentHTML(
        "afterbegin",
        `<style>
          .rays.end::before { clip-path: path("${outline(17.4)}") !important }
          .rays.end::after { clip-path: path("${outline(0)}") }
        </style>
        <svg style="position: absolute; z-index: -1; inset: 0" width="${width}" height="${height}">
          <path fill="#000" fill-rule="evenodd" d="M0 0H${width}V${height}H0Z${outline(0)}"/>
          <path fill="${styles.getPropertyValue("--band")}" fill-rule="evenodd" d="${outline(
          0,
        )}${outline(15)}"/>
          ${line(16.2, styles.getPropertyValue("--line"))}
          ${line(10, dots, 'class="dots" stroke-linecap="round"')}
        </svg>`,
      )
      // As far apart as the dots of the square frame, and a whole number of them
      const path = end.querySelector(".dots")
      const around = path.getTotalLength()
      path.setAttribute("stroke-dasharray", `0 ${around / Math.round(around / (3.33 * zoom))}`)
    },
    [top, topRadius, bottomRadius],
  )

/** What each one shows, and what to do before its picture. */
const SCREENS = {
  phone: {
    home: ["home?name=Alex&wins=12,9"],
    join: ["join"],
    vote: [VOTE, chooseNo],
    game: [GAME, openReactions, duringReaction],
    "liberals-win": [`ending?players=${EIGHT_AS_LIBERAL}`, roundFrame(62, 28, 62)],
    profile: [PROFILE],
    "profile-end": [PROFILE, toTheEnd],
    rules: ["rules"],
    "waiting-room": [`waitingRoom?players=${EIGHT}&public`],
  },
  computer: {
    home: ["home?name=Alex&wins=12,9"],
    join: ["join"],
    game: [GAME, duringReaction],
    "game-reactions": [GAME, openReactions, duringReaction],
    rules: ["rules"],
    profile: [PROFILE],
    "fascists-win": [`ending?team=fascist&players=${EIGHT}`, roundFrame(0, 31, 31)],
  },
}

/** [Its name, how many in a row, the screens with what is written under each] */
const TOGETHER = [
  [
    "phones-1",
    PHONE,
    4,
    {
      home: "Play online<br>with friends",
      game: "Deceive others,<br>play innocent",
      vote: "Make your<br>voice heard...",
      "liberals-win": "...and save<br>the world!",
    },
  ],
  [
    "phones-2",
    PHONE,
    4,
    {
      rules: "New here?<br>Learn how to play",
      join: "Join or watch<br>others play",
      profile: "Insights into<br>your play style",
      "profile-end": "Remember best<br>moments with friends",
    },
  ],
  [
    "computers",
    COMPUTER,
    2,
    {
      home: "Play online with friends",
      join: "Join or watch others play",
      game: "The whole table on one screen",
      rules: "New here? Learn how to play",
      profile: "Your stats and best moments",
      "fascists-win": "Or take over the world",
    },
  ],
]
const WIDTH = 2800

const TYPES = { jpg: "image/jpeg", otf: "font/otf", png: "image/png", webp: "image/webp" }
const typeOf = (path) => TYPES[path.split(".").at(-1)]
const read = (path) => `data:${typeOf(path)};base64,${readFileSync(path).toString("base64")}`
const TITLES = `<style>
  @font-face { font-family: "Title"; src: url("${read("static/eskapade_fraktur_w04_black.otf")}") }
  p { margin: 0; color: #f3d48d; font: 66px/1.12 "Title"; text-align: center; white-space: nowrap;
    text-shadow: 0 4px 5px #0009 }
</style>`
const alone = (device, name) => `${OUT}/${device.name}/${name}.jpg`
const framed = (device, name) => `${OUT}/${device.name}/framed/${name}.webp`

const only = process.argv.slice(2)
const browser = await chromium.launch()

async function takeScreen(device, name, [address, ...steps]) {
  const { width, height, scale, insets, shade } = device
  const page = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: scale })
  await page.clock.install()
  if (insets !== undefined) {
    const session = await page.context().newCDPSession(page)
    await session.send("Emulation.setSafeAreaInsetsOverride", { insets })
  }
  await page.goto(`${APP}/design/${address}`)
  // Not "networkidle": the page of a game keeps a connection open
  await page.waitForFunction(() => document.querySelector(".new-look") !== null)
  await page.evaluate(() => document.fonts.ready)
  // What comes in when a page opens, such as the wins on the home page
  await page.waitForTimeout(2500)
  for (const step of steps) await step(page)
  // The end of a game has its own black bar
  if (shade !== undefined && (await page.locator(".rays.end").count()) === 0) {
    await page.evaluate((background) => {
      const strip = document.createElement("div")
      strip.style.cssText = `position: fixed; inset: 0 0 auto; height: 92px; z-index: 2147483647; pointer-events: none; background: ${background}`
      document.body.append(strip)
    }, shade)
  }
  await page.screenshot({ path: alone(device, name), quality: 92 })
  await page.close()
}

/** The picture of the phone has a hole of 1206 x 2622 for the screen, 72 from its left and 69 from its top. */
function phone(screen) {
  return `<div style="position: relative; width: 1350px; height: 2760px">
    <img src="${screen}" style="position: absolute; left: 72px; top: 69px; width: 1206px; height: 2622px; border-radius: 170px">
    <img src="${read("scripts/pictures/iphone-17.png")}" style="position: absolute; inset: 0">
  </div>`
}

/**
 * The picture of the computer has a hole of 3024 x 1986, and nothing in its margins, which are cut. Its
 * camera is left out: it would cover the bar of the home page.
 */
function computer(screen) {
  const camera = "linear-gradient(#000 0 0) 1855px 285px / 150px 80px no-repeat"
  return `<div style="position: relative; width: 3664px; height: 2245px; overflow: hidden">
    <img src="${screen}" style="position: absolute; left: 320px; top: 46px; width: 3024px; height: 1986px; border-radius: 60px">
    <img src="${read(
      "scripts/pictures/macbook-pro-14.png",
    )}" style="position: absolute; left: -98px; top: -231px; mask: ${camera}, linear-gradient(#000 0 0); mask-composite: exclude; -webkit-mask-composite: xor">
  </div>`
}

/** Draws this HTML, and nothing around it. */
async function draw(html, path) {
  const page = await browser.newPage({ viewport: { width: 3700, height: 2760 } })
  await page.setContent(
    `<body style="margin: 0"><div id="all" style="width: max-content">${html}</div>`,
  )
  await page.evaluate(() => Promise.all([...document.images].map((image) => image.decode())))
  await page.evaluate(() => document.fonts.ready)
  const picture = await page.locator("#all").screenshot({ omitBackground: true })
  const saved = await page.evaluate(
    async ([png, type]) => {
      const image = new Image()
      image.src = `data:image/png;base64,${png}`
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = image.width
      canvas.height = image.height
      canvas.getContext("2d").drawImage(image, 0, 0)
      return canvas.toDataURL(type, 0.92).split(",")[1]
    },
    [picture.toString("base64"), typeOf(path)],
  )
  writeFileSync(path, Buffer.from(saved, "base64"))
  await page.close()
}

async function takeAll(device) {
  mkdirSync(`${OUT}/${device.name}/framed`, { recursive: true })
  const wanted = Object.entries(SCREENS[device.name]).filter(
    ([name]) => only.length === 0 || only.includes(name),
  )
  const frame = device === PHONE ? phone : computer
  // A few at a time: more of them slow each other down
  const takeNext = async () => {
    for (let next = wanted.shift(); next !== undefined; next = wanted.shift()) {
      const [name, screen] = next
      await takeScreen(device, name, screen)
      await draw(frame(read(alone(device, name))), framed(device, name))
      console.log(`${device.name}: ${name}`)
    }
  }
  await Promise.all([takeNext(), takeNext(), takeNext(), takeNext()])
}

await takeAll(PHONE)
await takeAll(COMPUTER)

await Promise.all(
  TOGETHER.map(async ([name, device, columns, screens]) => {
    const pictures = Object.entries(screens).map(([screen, title]) => {
      const path = framed(device, screen)
      return existsSync(path)
        ? `<div><img src="${read(
            path,
          )}" style="width: 100%; display: block; margin-bottom: 44px"><p>${title}</p></div>`
        : undefined
    })
    if (pictures.includes(undefined)) return
    const space = device === PHONE ? 70 : 100
    await draw(
      `${TITLES}<div style="box-sizing: border-box; width: ${WIDTH}px; padding: ${space}px; display: grid; grid-template-columns: repeat(${columns}, minmax(0, 1fr)); gap: ${space}px; background: radial-gradient(#4a4037, #1d1a17)">${pictures.join(
        "",
      )}</div>`,
      `${OUT}/${name}.jpg`,
    )
    console.log(name)
  }),
)
await browser.close()
