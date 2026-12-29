<script lang="ts">
  /**
   * What the player looks at while the app loads: the two teams on each side of a seam, one sentence of How
   * to play at a time, and a bar that fills up. app.html shows what needs no download, and this one takes over:
   * see "Opening the app" in docs/new-look.md. open_app.ts shows it and takes it away.
   */
  import "$lib/design/new_look.css"
  import { onDestroy, onMount, tick } from "svelte"
  import type { Readable } from "svelte/store"

  import logo from "$lib/design/art/logo.svg"
  import type { Character } from "$lib/design/characters"
  import { picturesLoaded } from "$lib/design/pictures"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import { TIPS } from "$lib/design/tips"

  /** How much is loaded, from 0 to 1. */
  export let progress: Readable<number>

  const CREWS: { side: "left" | "right"; roles: Character[] }[] = [
    { side: "left", roles: ["liberal_6", "liberal_5", "liberal_1"] },
    { side: "right", roles: ["hitler", "fascist_snake", "fascist_frog"] },
  ]
  const TIP_MS: number = 6000
  /** A little longer than the two halves take to open (see the styles). */
  const LOGO_MS: number = 360

  let page: HTMLElement
  let logoImage: HTMLImageElement
  let isVisible: boolean = false
  let isLeaving: boolean = false
  /** The page behind can be used from then on: nothing says that it is loading any more. */
  let isOver: boolean = false
  let tip: number = Math.floor(Math.random() * TIPS.length)
  let tipTimer: ReturnType<typeof setInterval> | undefined

  let setPictures: () => void
  /** Resolves once its own pictures are there. It can't be seen before `show`. */
  export const pictures: Promise<void> = new Promise((resolve) => (setPictures = resolve))

  onMount(async () => {
    await picturesLoaded(page)
    setPictures()
  })
  onDestroy(() => clearInterval(tipTimer))

  /** `startedFor`: for how long app.html has been showing the same scene, in ms. */
  export async function show(startedFor: number = 0): Promise<void> {
    isVisible = true
    await tick()
    for (const move of page.getAnimations({ subtree: true })) {
      const { delay, iterations } = { ...move.effect?.getTiming() }
      const name: string = "animationName" in move ? String(move.animationName) : ""
      // What was there goes on from where it is. What is new comes in now, or when it was going to
      if (name.startsWith("scene-")) move.currentTime = startedFor
      else if (iterations === 1) move.currentTime = Math.min(startedFor, delay ?? 0)
    }
    tipTimer = setInterval(() => (tip = (tip + 1) % TIPS.length), TIP_MS)
  }

  /** Opens in the middle. Resolves once the page behind it is all there is to see. */
  export async function leave(): Promise<void> {
    isOver = true
    // The browser draws the page behind first, or the movement would jump
    await nextFrame()
    await nextFrame()
    isLeaving = true
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await page.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" }).finished
      return
    }
    await tick()
    const place: HTMLElement | undefined = logoOfPage()
    moveLogo(place)
    // Not those that never end
    const moves: Animation[] = page
      .getAnimations({ subtree: true })
      .filter((move) => move.effect?.getComputedTiming().iterations === 1)
    await Promise.allSettled(moves.map((move) => move.finished))
    if (place !== undefined) place.style.opacity = ""
  }

  const nextFrame: () => Promise<void> = () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => resolve())
      // There are no frames while the app is in the background
      setTimeout(resolve, 100)
    })

  /** To its place on the page, where only this one shows meanwhile. */
  function moveLogo(place: HTMLElement | undefined): void {
    if (place === undefined) {
      logoImage.animate({ opacity: [1, 0] }, { duration: 200, fill: "forwards" })
      return
    }
    const from: DOMRect = logoImage.getBoundingClientRect()
    const to: DOMRect = place.getBoundingClientRect()
    const move: string = `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${
      to.width / from.width
    })`
    place.style.opacity = "0"
    logoImage.animate(
      { transform: ["none", move] },
      { duration: LOGO_MS, easing: "cubic-bezier(0.4, 0, 0.2, 1)", fill: "forwards" },
    )
  }

  /** The logo on the page behind, if it has one that can be seen. */
  function logoOfPage(): HTMLElement | undefined {
    return [...document.querySelectorAll<HTMLElement>('main img[alt="Secret Hitler"]')].find(
      (image) => {
        const { width, top, bottom }: DOMRect = image.getBoundingClientRect()
        return width > 0 && top >= 0 && bottom <= window.innerHeight
      },
    )
  }
</script>

<div
  bind:this={page}
  aria-hidden={isOver ? "true" : undefined}
  aria-label="Loading"
  class="new-look two-teams loading-screen"
  class:leaving={isLeaving}
  class:visible={isVisible}
  role="status"
  style="--p: {$progress}"
>
  <div aria-hidden="true" class="scene">
    {#each ["blue", "red"] as colour}
      <div class="half {colour}">
        <div class="beams" />
        <div class="spots" />
      </div>
    {/each}
    <div class="shade" />
    <div class="seam"><i /></div>
    <div class="crews">
      {#each CREWS as { side, roles }}
        <div class="crew {side}">
          {#each roles as character, index}
            <div class="turn c{index}">
              <RoleCard {character} width="var(--card)"><i class="dim" /></RoleCard>
            </div>
          {/each}
        </div>
      {/each}
    </div>
    <div class="floor">
      <div class="bed"><div class="strip" /></div>
      <div class="rule ts">
        {#each TIPS as text, index}
          <p
            class:long={text.length > 95}
            class:next={index === (tip + 1) % TIPS.length}
            class:on={index === tip}
          >
            {text}
          </p>
        {/each}
      </div>
      <div class="bar">
        <div class="well"><div class="gold" /></div>
        <div class="head" />
      </div>
    </div>
  </div>
  <img bind:this={logoImage} class="logo" alt="" height="308" src={logo} width="438" />
</div>

<style>
  /* The two halves, the seam, the strip, the bar and the logo have their styles in app.html, which shows them
     first. This one is just under the bar that keeps the iPhone from blurring the top of the app */
  .loading-screen {
    --away: cubic-bezier(0.5, 0, 0.8, 0.4);
    --room: calc(var(--stage) + 8px - var(--logo-top) - 172 * var(--l));
    --card: min(37.5vw, var(--room));
    --crew-top: calc(var(--stage) + 8px - 0.75 * var(--room) - 18px);
    --crew-side: max(6vw, 25vw - 0.5 * var(--card) - 12px);
    --spots: 160vw;
    --rule-top: calc(20px + 7 * var(--g));
    --rule-height: calc(78px + 4 * var(--g));
    --rule-width: min(100vw - 28px, 640px);
    --rule-size: max(18px + 1.5 * var(--g), min(3.2vw, 25px));
    z-index: 2147483646;
    line-height: 1.32;
    opacity: 0;
  }
  /* The cards go on each side of the logo */
  @media (orientation: landscape) {
    .loading-screen {
      --card: calc(292 * var(--u));
      --crew-top: calc(var(--stage) + 8px - 402 * var(--u));
      --crew-side: calc(112 * var(--u) + 0.2 * (100vw - 1440 * var(--u)));
      --spots: calc(1080 * var(--u));
      --rule-top: calc(25 * var(--f));
      --rule-height: calc(66 * var(--f));
      --rule-width: min(100vw - 48px, 900 * var(--f));
      --rule-size: calc(25 * var(--f));
    }
  }
  .visible {
    opacity: 1;
  }
  .leaving {
    background: none;
    pointer-events: none;
  }
  .loading-screen:not(.visible) :global(*) {
    animation: none;
  }
  .spots {
    position: absolute;
    left: calc(50vw - 0.5 * var(--spots));
    top: calc(var(--middle) - 0.5 * var(--spots));
    width: var(--spots);
    height: var(--spots);
    mask: url($lib/design/art/end/dots.svg) 0 0/100% 100% no-repeat;
    opacity: 0.6;
    animation: fade 0.3s 0.16s linear backwards;
  }
  .blue > .spots {
    background: #44aac3;
  }
  .red > .spots {
    background: #d43829;
  }
  @keyframes fade {
    from {
      opacity: 0;
    }
  }

  /* ---------- the cards ---------- */
  .crews {
    position: absolute;
    z-index: 2;
    inset: 0 0 calc(var(--floor) - 8px);
    overflow: hidden;
  }
  /* --s: the right side is the left one in a mirror */
  .crew {
    --s: 1;
    position: absolute;
    top: var(--crew-top);
    left: var(--crew-side);
    width: var(--card);
    animation: rise 0.6s 0.34s var(--soft) backwards;
    transition: translate 0.3s var(--away);
  }
  .right {
    --s: -1;
    left: auto;
    right: var(--crew-side);
    animation-delay: 0.44s;
  }
  @keyframes rise {
    from {
      translate: 0 calc(100dvh - var(--crew-top) + 40px);
    }
  }
  /* Three places: in front, in the middle and at the back. A card is 7 seconds in each. The front one goes
     behind the two others, and each of them comes one place closer when it is its turn. */
  .turn {
    --front: rotate(calc(var(--s) * -3deg));
    --middle-place: translate(calc(var(--s) * var(--card) * -0.0685), calc(var(--card) * -0.1164))
      rotate(calc(var(--s) * -10deg));
    --back: translate(calc(var(--s) * var(--card) * 0.089), calc(var(--card) * -0.2055))
      rotate(calc(var(--s) * 8deg));
    --out: translate(calc(var(--s) * var(--card) * -0.63), calc(var(--card) * -0.178))
      rotate(calc(var(--s) * -14deg));
    position: absolute;
    inset: 0;
    animation: deal 21s infinite both;
  }
  .dim {
    position: absolute;
    z-index: 2;
    inset: 0;
    border-radius: inherit;
    background: #1a1206;
    opacity: 0;
    animation: dim 21s infinite both;
  }
  .c0 {
    z-index: 4;
    transform: var(--front);
  }
  .c1 {
    z-index: 2;
    transform: var(--middle-place);
  }
  .c2 {
    z-index: 1;
    transform: var(--back);
  }
  .c1 .dim {
    opacity: 0.3;
  }
  .c2 .dim {
    opacity: 0.5;
  }
  /* One of the two sides moves every 3.5 seconds */
  .left .c0,
  .left .c0 .dim {
    animation-delay: 1.8s;
  }
  .left .c1,
  .left .c1 .dim {
    animation-delay: -12.2s;
  }
  .left .c2,
  .left .c2 .dim {
    animation-delay: -5.2s;
  }
  .right .c0,
  .right .c0 .dim {
    animation-delay: 5.3s;
  }
  .right .c1,
  .right .c1 .dim {
    animation-delay: -8.7s;
  }
  .right .c2,
  .right .c2 .dim {
    animation-delay: -1.7s;
  }
  @keyframes deal {
    0% {
      z-index: 4;
      transform: var(--front);
      animation-timing-function: cubic-bezier(0.4, 0, 0.6, 1);
    }
    1.905% {
      z-index: 4;
      transform: var(--out);
      animation-timing-function: step-end;
    }
    1.91% {
      z-index: 1;
      transform: var(--out);
      animation-timing-function: cubic-bezier(0.16, 0.84, 0.3, 1);
    }
    5% {
      z-index: 1;
      transform: var(--back);
      animation-timing-function: step-end;
    }
    33.333% {
      z-index: 2;
      transform: var(--back);
      animation-timing-function: cubic-bezier(0.16, 0.84, 0.3, 1);
    }
    36.667% {
      z-index: 2;
      transform: var(--middle-place);
      animation-timing-function: step-end;
    }
    66.667% {
      z-index: 3;
      transform: var(--middle-place);
      animation-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
    }
    70% {
      z-index: 3;
      transform: var(--front);
      animation-timing-function: step-end;
    }
    70.005%,
    100% {
      z-index: 4;
      transform: var(--front);
    }
  }
  @keyframes dim {
    0%,
    1.905% {
      opacity: 0;
    }
    5%,
    33.333% {
      opacity: 0.5;
    }
    36.667%,
    66.667% {
      opacity: 0.3;
    }
    70%,
    100% {
      opacity: 0;
    }
  }

  /* ---------- the sentence and the bar ---------- */
  .bed > .strip {
    height: 100%;
    padding: 0;
  }
  .rule {
    position: absolute;
    left: calc(50% - 0.5 * var(--rule-width));
    top: var(--rule-top);
    display: grid;
    place-content: center;
    width: var(--rule-width);
    height: var(--rule-height);
    font-size: var(--rule-size);
    text-align: center;
    text-wrap: balance;
    animation: fade 0.3s 0.3s linear backwards;
  }
  p {
    grid-area: 1/1;
    align-self: center;
    margin: 0;
    opacity: 0;
    translate: 0 -6px;
    transition: opacity 0.2s linear, translate 0.2s linear;
  }
  /* three lines on the smallest phones too */
  p.long {
    font-size: calc(var(--rule-size) * 0.88);
  }
  p.next {
    translate: 0 8px;
    transition: none;
  }
  p.on {
    opacity: 1;
    translate: 0;
    transition: opacity 0.35s 0.2s linear, translate 0.45s 0.2s var(--soft);
  }
  .gold {
    --holes: radial-gradient(circle, rgba(74, 49, 10, 0.75) 0.9px, rgba(74, 49, 10, 0) 1.3px);
    position: absolute;
    inset: 3px;
    width: calc((100% - 6px) * var(--p));
    border-radius: 2px;
    background: var(--holes) 0 1px/5px 5px repeat-x,
      var(--holes) 0 calc(100% - 1px) / 5px 5px repeat-x,
      linear-gradient(#ffe9ac, #e9c062 45%, #c58f35);
    transition: width 0.45s var(--soft);
  }
  .head {
    --wide: calc(40 * var(--f));
    position: absolute;
    left: calc(100% * var(--p) - 0.5 * var(--wide));
    top: calc(50% - 0.55 * var(--wide));
    width: var(--wide);
    height: calc(1.075 * var(--wide));
    background: url($lib/design/art/loading-star.svg) 0 0/100% 100%;
    filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.6));
    animation: fade 0.3s 0.45s linear backwards;
    transition: left 0.45s var(--soft);
  }

  /* ---------- it opens on the page ---------- */
  .half {
    transition: translate 0.3s var(--away);
  }
  .shade {
    transition: opacity 0.2s linear;
  }
  .seam {
    transition: opacity 0.12s linear;
  }
  .floor {
    transition: opacity 0.22s 0.08s linear;
  }
  .leaving .blue {
    translate: -105% 0;
  }
  .leaving .red {
    translate: 105% 0;
  }
  .leaving .crew {
    translate: calc(var(--s) * -1 * (var(--crew-side) + var(--card) + 90px)) 0;
  }
  .leaving .shade,
  .leaving .seam,
  .leaving .floor {
    opacity: 0;
  }
  @media (orientation: landscape) {
    .floor {
      transition: translate 0.3s var(--away);
    }
    .leaving .floor {
      opacity: 1;
      translate: 0 105%;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .crew,
    .turn,
    .dim,
    p,
    .gold,
    .head {
      animation: none;
      transition: none;
    }
    .leaving .blue,
    .leaving .red,
    .leaving .crew,
    .leaving .floor {
      translate: none;
    }
  }
</style>
