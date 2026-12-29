<script context="module" lang="ts">
  /** Each drawing, with the width and height it is drawn at. */
  // eslint-disable-next-line @typescript-eslint/typedef -- its keys are the type RulesDrawingName
  const SIZES = {
    liberal: [26, 28],
    fascist: [26, 28],
    hitler: [26, 28],
    roles: [318, 146],
    "who-knows": [318, 148],
    "liberals-win": [318, 234],
    "fascists-win": [318, 292],
    government: [318, 112],
    votes: [318, 118],
    legislation: [318, 254],
    policies: [318, 136],
    "term-limits": [318, 156],
    tracker: [318, 178],
    "policy-peek": [92, 84],
    investigation: [92, 84],
    "special-election": [92, 84],
    execution: [92, 84],
    veto: [318, 168],
  } satisfies Record<string, [number, number]>

  export type RulesDrawingName = keyof typeof SIZES
</script>

<script lang="ts">
  /**
   * A drawing of How to play (Rules.svelte), made from the pieces of the game. Nobody has to see it:
   * the text beside it says the same. It is laid out in pixels, then scaled to the width it gets.
   */
  import type { Action } from "svelte/action"

  import Card, { type CardKind } from "$lib/design/Card.svelte"
  import Pile from "$lib/design/Pile.svelte"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import Tracker from "$lib/design/Tracker.svelte"

  export let name: RulesDrawingName
  /** What it shows comes in the order it is read, as in the intro. */
  export let comesIn: boolean = false

  $: [width, height] = SIZES[name]
  $: isBare = width < 318
  $: isPair = name === "who-knows" || name === "term-limits" || name === "veto"

  const VOTES: { cards: CardKind[]; y: number }[] = [
    { cards: ["ballot-ja", "ballot-ja", "ballot-ja", "ballot-nein", "ballot-nein"], y: 17 },
    { cards: ["ballot-ja", "ballot-ja", "ballot-nein", "ballot-nein"], y: 74 },
  ]
  const PEEKED: { kind: CardKind; x: number; y: number; turn: number }[] = [
    { kind: "policy-fascist", x: 6, y: 16, turn: -9 },
    { kind: "policy-liberal", x: 29, y: 12, turn: 0 },
    { kind: "policy-fascist", x: 52, y: 16, turn: 9 },
  ]
  // The policies of the draw pile
  const LIBERAL: number[] = [0, 1, 2, 3, 4, 5]
  const FASCIST: number[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
  const VETOED: CardKind[] = ["policy-fascist", "policy-fascist", "policy-liberal"]

  const scaled: Action<HTMLElement> = (place) => {
    const observer: ResizeObserver = new ResizeObserver(([{ contentRect }]) =>
      place.style.setProperty("--scale", `${contentRect.width / width}`),
    )
    observer.observe(place)
    return { destroy: () => observer.disconnect() }
  }
</script>

<div
  aria-hidden="true"
  class="drawing of-{name}"
  class:comes-in={comesIn}
  style="--width: {width}; --height: {height}"
  use:scaled
>
  <div class="paper" class:framed={!isBare && !isPair}>
    {#if isPair}
      <span class="half framed" />
      <span class="half framed second" />
    {/if}

    {#if name === "liberal"}
      <Seat character="liberal_3" colour="blue" size={26} />
    {:else if name === "fascist"}
      <Seat character="fascist_lizard" colour="red" size={26} />
    {:else if name === "hitler"}
      <Seat character="hitler" colour="red" size={26} />
    {:else if name === "roles"}
      <div class="at" style="--x: 28; --y: 17; --turn: -5deg">
        <RoleCard character="liberal_3" />
      </div>
      <div class="at" style="--x: 119.5; --y: 13"><RoleCard character="fascist_lizard" /></div>
      <div class="at" style="--x: 211; --y: 17; --turn: 5deg"><RoleCard character="hitler" /></div>
    {:else if name === "who-knows"}
      <span class="at says gold ts" style="--x: 0; --y: 9; --w: 154">5 or 6 players</span>
      <div class="at" style="--x: 13; --y: 37; --w: 46">
        <Seat character="fascist_lizard" colour="red" size={46} />
      </div>
      <div class="at" style="--x: 95; --y: 37; --w: 46">
        <Seat character="hitler" colour="red" size={46} />
      </div>
      <span class="at says ts" style="--x: 2; --y: 86; --w: 68">Fascist</span>
      <span class="at says ts" style="--x: 84; --y: 86; --w: 68">Hitler</span>
      <span class="at says sand ts" style="--x: 0; --y: 108; --w: 154">know each other</span>

      <span class="at says gold ts" style="--x: 164; --y: 9; --w: 154">7 or more</span>
      <div class="at" style="--x: 170; --y: 37; --w: 40">
        <Seat character="fascist_lizard" colour="red" size={40} />
      </div>
      <div class="at" style="--x: 202; --y: 43; --w: 40">
        <Seat character="fascist_snake" colour="red" size={40} />
      </div>
      <div class="at" style="--x: 263; --y: 37; --w: 46">
        <Seat character="hitler" colour="red" size={46} />
      </div>
      <span class="at says ts" style="--x: 170; --y: 86; --w: 74">Fascists</span>
      <span class="at says ts" style="--x: 252; --y: 86; --w: 68">Hitler</span>
      <span class="at says sand ts" style="--x: 164; --y: 107; --w: 154"
        >only fascists know<br />who Hitler is</span
      >
      <svg class="arrows" viewBox="0 0 318 148">
        <path d="M66 60h22M80.3 64.7l7.7-4.7-7.7-4.7M73.7 55.3L66 60l7.7 4.7" />
        <path d="M246 60h13M251.3 64.7l7.7-4.7-7.7-4.7" />
      </svg>
    {:else if name === "liberals-win"}
      <div class="at" style="--x: 12; --y: 14; --w: 294">
        <span class="board liberal"><i /><i /><i /><i /><i /></span>
      </div>
      <span class="at says large gold ts or">or</span>
      <div class="at killed"><Seat character="hitler" colour="red" isExecuted size={54} /></div>
      <span class="at says large ts caption">Hitler is<br />executed</span>
      <span class="at says ts legend">Hitler executed</span>
    {:else if name === "fascists-win"}
      <div class="at" style="--x: 12; --y: 14; --w: 294">
        <span class="board fascist p56"><i /><i /><i /><i /><i /><i /></span>
      </div>
      <span class="at says large gold ts" style="--x: 0; --y: 130; --w: 318">or</span>
      <div class="at cut">
        <span class="board fascist p56"><i /><i /><i /></span>
      </div>
      <span class="at says gold plus ts" style="--x: 170; --y: 192; --w: 26">+</span>
      <div class="at" style="--x: 220; --y: 170; --w: 60">
        <Seat character="hitler" colour="red" plate="Chancellor" size={60} />
      </div>
      <span class="at says ts" style="--x: 8; --y: 264; --w: 160">3 policies enacted</span>
      <span class="at says ts" style="--x: 188; --y: 264; --w: 124">Hitler elected</span>
    {:else if name === "government"}
      <div class="at" style="--x: 44; --y: 17; --w: 60"><Seat plate="President" size={60} /></div>
      <div class="at" style="--x: 214; --y: 17; --w: 60"><Seat plate="Chancellor" size={60} /></div>
      <span class="at says ts" style="--x: 114; --y: 24; --w: 90">chooses</span>
      <svg class="arrows" viewBox="0 0 318 112">
        <path d="M124 48h70M186.3 52.7l7.7-4.7-7.7-4.7" />
      </svg>
    {:else if name === "votes"}
      {#each VOTES as { cards, y }}
        {#each cards as kind, index}
          <div class="at" style="--x: {12 + index * 39}; --y: {y}">
            <Card {kind} width="37px" />
          </div>
        {/each}
      {/each}
      <span class="line" />
      <span class="at says sand ts" style="--x: 166; --y: 78; --w: 44">a tie</span>
      <span class="at says left passed ts" style="--x: 247; --y: 20; --w: 66">Elected</span>
      <span class="at says left failed ts" style="--x: 247; --y: 78; --w: 66">Failed</span>
      <span class="at sign yes" style="--x: 218; --y: 17" />
      <span class="at sign no" style="--x: 218; --y: 75" />
    {:else if name === "legislation"}
      <div class="at" style="--x: 30; --y: 32; --w: 56"><Seat plate="President" size={56} /></div>
      <div class="at" style="--x: 124; --y: 20"><Card kind="policy-liberal" width="52px" /></div>
      <div class="at" style="--x: 186; --y: 20"><Card kind="policy-fascist" width="52px" /></div>
      <div class="at" style="--x: 248; --y: 20">
        <Card chosen={false} kind="policy-fascist" width="52px" />
        <span class="tag grey">DISCARD</span>
      </div>
      <svg class="arrows" viewBox="0 0 318 254">
        <path d="M150 110v30M145.3 132.3l4.7 7.7 4.7-7.7" />
        <path d="M212 110v30M207.3 132.3l4.7 7.7 4.7-7.7" />
      </svg>
      <span class="at says left sand ts" style="--x: 232; --y: 114; --w: 84"
        >passes 2,<br />in secret</span
      >
      <div class="at" style="--x: 30; --y: 166; --w: 56"><Seat plate="Chancellor" size={56} /></div>
      <div class="at" style="--x: 124; --y: 152">
        <Card kind="policy-liberal" width="52px" />
        <span class="tag gold">ENACT</span>
      </div>
      <div class="at" style="--x: 186; --y: 152">
        <Card chosen={false} kind="policy-fascist" width="52px" />
        <span class="tag grey">DISCARD</span>
      </div>
    {:else if name === "policies"}
      <div class="at" style="--x: 24; --y: 13"><Pile count={17} name="Draw" width="52px" /></div>
      {#each LIBERAL as index}
        <div class="at" style="--x: {108 + index * 13}; --y: 16">
          <Card kind="policy-liberal" width="30.6px" />
        </div>
      {/each}
      {#each FASCIST as index}
        <div class="at" style="--x: {108 + index * 9.5}; --y: 75">
          <Card kind="policy-fascist" width="30.6px" />
        </div>
      {/each}
      <span class="at says left liberals ts" style="--x: 246; --y: 28; --w: 72">6 liberal</span>
      <span class="at says left failed ts" style="--x: 246; --y: 87; --w: 72">11 fascist</span>
    {:else if name === "term-limits"}
      {#each [0, 164] as x, index}
        <span class="at says gold ts" style="--x: {x}; --y: 9; --w: 154"
          >{index === 0 ? "5 or fewer alive" : "6 or more alive"}</span
        >
        <div class="at past" style="--x: {x + 13}; --y: 40; --w: 50">
          <Seat plate="President" size={50} />
        </div>
        <div class="at" style="--x: {x + 86}; --y: 40; --w: 50">
          <Seat plate="Chancellor" size={50} />
        </div>
        <span class="at sign {index === 0 ? 'yes' : 'no'}" style="--x: {x + 53}; --y: 34" />
        <span class="at sign no" style="--x: {x + 126}; --y: 34" />
        <span class="at says sand ts" style="--x: {x}; --y: 105; --w: 154">last elected</span>
        <span class="at says ts" style="--x: {x}; --y: 126; --w: 154"
          >{index === 0 ? "Chancellor blocked" : "Both are blocked"}</span
        >
      {/each}
    {:else if name === "tracker"}
      <div class="at" style="--x: 12; --y: 16; --w: 294"><Tracker fails={3} /></div>
      <div class="at" style="--x: 74; --y: 74"><Card kind="policy-back" width="52px" /></div>
      <div class="at" style="--x: 190; --y: 74"><Card kind="policy-fascist" width="52px" /></div>
      <svg class="arrows" viewBox="0 0 318 178">
        <path d="M140 112h36M168.3 116.7l7.7-4.7-7.7-4.7" />
      </svg>
      <span class="at says sand ts" style="--x: 50; --y: 154; --w: 102">top policy</span>
      <span class="at says sand ts" style="--x: 141; --y: 154; --w: 150">automatically enacted</span
      >
    {:else if name === "policy-peek"}
      {#each PEEKED as { kind, x, y, turn }}
        <div class="at" style="--x: {x}; --y: {y}; --turn: {turn}deg">
          <Card {kind} width="34px" />
        </div>
      {/each}
    {:else if name === "investigation"}
      <div class="at" style="--x: 5; --y: 12; --w: 50"><Seat size={50} /></div>
      <div class="at" style="--x: 48; --y: 20; --turn: 8deg">
        <Card kind="member-fascist" width="40px" />
      </div>
    {:else if name === "special-election"}
      <div class="at centred"><Seat plate="President" size={54} /></div>
    {:else if name === "execution"}
      <div class="at centred"><Seat isExecuted size={54} /></div>
    {:else if name === "veto"}
      <span class="at says gold ts" style="--x: 0; --y: 9; --w: 154">President agrees</span>
      {#each VETOED as kind, index}
        <div class="at" style="--x: {12 + index * 25}; --y: 38">
          <Card chosen={false} {kind} width="43px" />
        </div>
      {/each}
      <span class="at tag grey wide" style="--x: 9.5; --y: 87; --w: 98">DISCARDED</span>
      <span class="at token" style="--x: 120; --y: 49; --w: 26" />
      <span class="at says large ts" style="--x: 113; --y: 80; --w: 40">+1</span>
      <span class="at says sand ts" style="--x: 0; --y: 122; --w: 154"
        >nothing enacted,<br />tracker moves</span
      >

      <span class="at says gold ts" style="--x: 164; --y: 9; --w: 154">President refuses</span>
      <div class="at" style="--x: 192; --y: 38">
        <Card chosen={false} kind="policy-fascist" width="43px" />
      </div>
      <div class="at" style="--x: 248; --y: 38">
        <Card kind="policy-fascist" width="43px" />
        <span class="tag gold">ENACT</span>
      </div>
      <span class="at says sand ts" style="--x: 164; --y: 122; --w: 154"
        >Chancellor has<br />to enact one</span
      >
    {/if}
  </div>
</div>

<style>
  .drawing {
    position: relative;
    flex: none;
    width: 100%;
    max-width: calc(var(--width) * 1px);
    aspect-ratio: var(--width) / var(--height);
  }
  .paper {
    position: absolute;
    left: 0;
    top: 0;
    width: calc(var(--width) * 1px);
    height: calc(var(--height) * 1px);
    transform: scale(var(--scale, 1));
    transform-origin: 0 0;
  }
  .framed {
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.26);
    box-shadow: inset 0 0 0 1.5px rgba(205, 191, 152, 0.2);
  }
  /* two drawings side by side */
  .half {
    position: absolute;
    inset: 0 164px 0 0;
  }
  .second {
    inset: 0 0 0 164px;
  }

  /* --x, --y and --w: where a piece is on the drawing, and its width */
  .at {
    position: absolute;
    left: calc(var(--x) * 1px);
    top: calc(var(--y) * 1px);
    width: calc(var(--w) * 1px);
    transform: rotate(var(--turn, 0deg));
  }
  .centred {
    left: 0;
    top: 12px;
    width: 100%;
  }
  .at > .tag {
    position: absolute;
    left: 50%;
    bottom: -6px;
    z-index: 1;
    transform: translateX(-50%);
  }
  .at > .tag.gold {
    min-width: 54px;
  }
  .tag.wide {
    height: 25px;
    font-size: 11.5px;
  }
  /* the last President, who isn't in office any more */
  .past :global(.laurel) {
    display: none;
  }

  .says {
    font-size: 14px;
    line-height: 18px;
    text-align: center;
    white-space: nowrap;
  }
  .left {
    text-align: left;
  }
  .large {
    font-size: 16px;
    line-height: 21px;
  }
  .plus {
    font-size: 26px;
    line-height: 30px;
  }
  .gold:not(.tag) {
    color: var(--amber);
  }
  .sand {
    color: var(--sand);
    font-size: 13.5px;
  }
  .passed {
    color: #7fd6b3;
  }
  .failed {
    color: #ff9d7c;
  }
  .liberals {
    color: #9fe3ee;
  }

  .arrows {
    position: absolute;
    inset: 0;
    fill: none;
    stroke: var(--amber);
    stroke-width: 3;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .line {
    position: absolute;
    inset: 58px 14px auto;
    border-top: 1.5px dotted rgba(205, 191, 152, 0.3);
  }
  /* a tick or a cross in a circle */
  .sign {
    width: 24px;
    height: 24px;
    z-index: 2;
    border: 2px solid var(--text);
    border-radius: 50%;
    background: #2f8f6d;
  }
  .sign.no {
    background: #c0311c;
  }
  .sign::before,
  .sign::after {
    content: "";
    position: absolute;
    left: 50%;
    top: 50%;
    width: 13px;
    height: 3px;
    margin: -1.5px -6.5px;
    border-radius: 2px;
    background: #fff;
    transform: rotate(45deg);
  }
  .sign::after {
    transform: rotate(-45deg);
  }
  .sign.yes::before {
    width: 6.5px;
    margin: 0.7px -6px;
  }
  .sign.yes::after {
    margin: -1.2px -4.5px;
    transform: rotate(-48deg);
  }

  /* the left half of a board, which goes on in the dark */
  .cut {
    --x: 0;
    --y: 148;
    --w: 158;
    height: 122px;
    overflow: hidden;
    -webkit-mask-image: linear-gradient(90deg, #000 88%, transparent);
    mask-image: linear-gradient(90deg, #000 88%, transparent);
  }
  .cut > .board {
    position: absolute;
    left: 12px;
    top: 8px;
    width: 277px;
  }

  @keyframes come-in {
    from {
      opacity: 0;
      translate: 0 -6px;
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .comes-in > .paper > *,
    .comes-in > .paper > :first-child :global(.board > i) {
      animation: come-in 0.35s ease-out var(--when, 0s) backwards;
    }
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(1)) {
    --when: 0.47s;
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(2)) {
    --when: 0.64s;
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(3)) {
    --when: 0.81s;
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(4)) {
    --when: 0.98s;
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(5)) {
    --when: 1.15s;
  }
  .comes-in > .paper > :first-child :global(.board > i:nth-child(6)) {
    --when: 1.32s;
  }
  .comes-in:is(.of-liberals-win, .of-fascists-win) > .paper > :nth-child(n + 2) {
    --when: 2s;
  }
  .comes-in.of-fascists-win > .paper > :is(.plus, .plus ~ *) {
    --when: 2.8s;
  }
  .comes-in.of-government > .paper > :nth-child(n + 2) {
    --when: 0.8s;
  }
  /* After the other drawing of the same page */
  .comes-in.of-votes > .paper {
    animation: come-in 0.35s ease-out 2s backwards;
  }
  .comes-in.of-votes > .paper > * {
    animation: none;
  }
  .comes-in.of-legislation > .paper > :nth-child(n + 5) {
    --when: 1.8s;
  }
  .comes-in.of-legislation > .paper > :nth-child(n + 7) {
    --when: 2.6s;
  }

  .of-liberals-win .or {
    --x: 0;
    --y: 134;
    --w: 318;
  }
  .killed {
    --x: 65;
    --y: 160;
    --w: 54;
  }
  .caption {
    --x: 146;
    --y: 170;
    --w: 120;
    text-align: left;
  }
  .legend {
    display: none;
    --x: 0;
    --y: 264;
    --w: 318;
  }
  /* The two ways to win are side by side: they fill their column, at the same height */
  @media (min-width: 768px) {
    .of-liberals-win,
    .of-fascists-win {
      max-width: none;
    }
    .of-liberals-win {
      --height: 292 !important;
    }
    .killed {
      --x: 132;
      --y: 172;
    }
    .caption {
      display: none;
    }
    .legend {
      display: block;
    }
  }
</style>
