<script lang="ts">
  /**
   * The start of a game: your secret role, then how to win, how to lose and what a round is like, and
   * at the end 3, 2, 1. The short one only has the role. routes/intro says when each page comes.
   */
  import CountDown from "$lib/components/CountDown.svelte"
  import Card from "$lib/design/Card.svelte"
  import { type Character, roleName } from "$lib/design/characters"
  import RoleCard from "$lib/design/RoleCard.svelte"
  import RulesDrawing, { type RulesDrawingName } from "$lib/design/screens/RulesDrawing.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import type { Player, PlayerRole } from "$lib/player"
  import type { IntroFascist } from "$lib/teams"

  /** From 1. Undefined while the last seconds are counted. */
  export let page: number | undefined
  /** How much of each page has gone by, from 0 to 1. */
  export let progress: readonly number[] = []
  export let player: Player | undefined
  export let fascists: readonly IntroFascist[] = []
  /** The game goes without the explanations: only the role. */
  export let isShort: boolean = false
  /** When the intro ends, on the server's clock. */
  export let until: number | undefined = undefined
  /** Until then. */
  export let seconds: number | undefined = undefined

  interface Page {
    title: string
    text?: string
    drawings: RulesDrawingName[]
    hint: string
  }

  const ROLE_HINTS: Record<PlayerRole, string> = {
    liberal: "Most players are liberals too, but you don't know who.",
    fascist: "Act like a liberal, and protect Hitler.",
    hitler: "Act like a liberal, so that they trust you.",
  }

  /** The pages after the role. */
  function pagesFor(role: PlayerRole): Page[] {
    const isLiberal: boolean = role === "liberal"
    const isHitler: boolean = role === "hitler"
    return [
      {
        title: "How you win",
        text: isLiberal
          ? "Enact 5 liberal policies, or execute Hitler."
          : `Enact 6 fascist policies, or ${
              isHitler ? "be" : "get Hitler"
            } elected Chancellor once there are 3.`,
        drawings: [isLiberal ? "liberals-win" : "fascists-win"],
        hint: isLiberal
          ? "Some fascist policies let the President execute a player."
          : isHitler
          ? "If they trust you, they will vote for you."
          : "Get there without being found out.",
      },
      {
        title: "How you lose",
        text: isLiberal
          ? "6 fascist policies are enacted, or Hitler is elected Chancellor once there are 3."
          : `5 liberal policies are enacted, or ${isHitler ? "you are" : "Hitler is"} executed.`,
        drawings: [isLiberal ? "fascists-win" : "liberals-win"],
        hint: isLiberal
          ? "Find out who Hitler is before it's too late."
          : `Don't let them guess who ${isHitler ? "you are" : "Hitler is"}.`,
      },
      {
        title: "Each round, a vote",
        text: "The President chooses a Chancellor, then everyone votes.",
        drawings: ["government", "votes"],
        hint: "Ja is yes, nein is no. If it fails, the next player becomes President.",
      },
      {
        title: "Then, a policy",
        text: "If elected, the President draws 3 policies. They discard one each, and enact the last.",
        drawings: ["legislation"],
        hint: isLiberal
          ? "They can lie about the policies they had. Listen well."
          : "Nobody else sees those policies. You can lie about them.",
      },
    ]
  }

  $: character = player?.assetReference as Character | undefined
  $: role = player?.role ?? "liberal"
  $: shown = page === undefined || page === 1 ? undefined : pagesFor(role)[page - 2]
  $: hint = shown?.hint ?? (isShort ? undefined : ROLE_HINTS[role])

  // Hitler isn't in their own list
  $: mates =
    role === "liberal"
      ? []
      : fascists.filter(({ picture }) => role !== "hitler" || picture !== character)
  $: isUnknown = mates.some(({ name }) => name === undefined)
  $: matesTitle =
    role === "fascist"
      ? "Your team"
      : isUnknown
      ? "They know you, but you don't know them"
      : "Your fascist knows you too"

  let innerWidth: number = 390
  $: seatSize = Math.min(68, Math.floor((innerWidth - 60) / Math.max(1, mates.length)) - 8)

  function characterOf({ picture }: IntroFascist): Character {
    return picture as Character
  }
</script>

<svelte:window bind:innerWidth />

<Screen>
  <div class="intro">
    {#if page === undefined}
      <div class="count">
        <CountDown classContainer="" classNumber="intro-number" isStill {until} />
      </div>
    {:else}
      {#if !isShort}
        <div aria-label="Page {page} of {progress.length}" class="bars" role="img">
          {#each progress as share}<i><b style:transform="scaleX({share})" /></i>{/each}
        </div>
      {/if}
      <div class="head" class:lone={isShort}>
        <h1 class="e ts">
          {#if shown !== undefined}{shown.title}
          {:else if character !== undefined}
            You are {role === "hitler" ? "" : "a "}{roleName(character)}
          {/if}
        </h1>
        {#if shown?.text !== undefined}<p class="ts">{shown.text}</p>{/if}
      </div>

      <div class="middle">
        {#key page}
          {#if shown !== undefined}
            <div class="drawings" class:two={shown.drawings.length > 1}>
              {#each shown.drawings as name (name)}<RulesDrawing comesIn {name} />{/each}
            </div>
          {:else}
            <div class="who" class:alone={mates.length === 0}>
              <div class="cards">
                {#if character !== undefined}
                  <RoleCard {character} width="var(--W)" />
                {/if}
                {#if player?.membership !== undefined}
                  <Card kind="member-{player.membership}" width="var(--W)" />
                {/if}
              </div>
              {#if mates.length > 0}
                <div class="mates">
                  <p class="ts">{matesTitle}</p>
                  <div class="seats">
                    {#each mates as mate (mate.picture)}
                      <span class="mate" style="--s: {seatSize}px">
                        <Seat
                          character={characterOf(mate)}
                          colour="red"
                          isNameHidden={mate.name === undefined}
                          name={mate.name ?? ""}
                          size={seatSize}
                        />
                        {#if mate.picture === "hitler"}<span class="red tag">HITLER</span>{/if}
                      </span>
                    {/each}
                  </div>
                </div>
              {/if}
            </div>
          {/if}
        {/key}
      </div>

      <footer class="strip {role === 'liberal' ? 'blue' : 'red'}">
        <div class="foot">
          <div class="say" class:short={isShort}>
            {#if hint !== undefined}<p class="hint ts">{hint}</p>{/if}
            {#if page === 1}<p class="hide ts">Don't show your screen to anyone</p>{/if}
          </div>
          <p class="timer ts" role="timer">
            {#if seconds !== undefined}<span>Game starts in</span> <b>{seconds}</b>{/if}
          </p>
        </div>
      </footer>
    {/if}
  </div>
</Screen>

<style>
  .intro {
    --high: max(540px, 100vh);
    box-sizing: border-box;
    display: grid;
    grid-template: auto auto minmax(0, 1fr) auto / minmax(0, 1fr);
    height: 100vh;
    min-height: 540px;
    text-align: center;
  }
  @supports (height: 100dvh) {
    .intro {
      --high: max(540px, 100dvh);
      height: 100dvh;
    }
  }
  h1,
  p {
    margin: 0;
  }

  /* how much of each page has gone by */
  .bars {
    grid-row: 1;
    display: flex;
    gap: 6px;
    padding: calc(16px + env(safe-area-inset-top)) 20px 0;
  }
  .bars > i {
    flex: 1;
    height: 5px;
    border-radius: 3px;
    background: rgba(243, 232, 204, 0.2);
    overflow: hidden;
  }
  .bars b {
    display: block;
    height: 100%;
    border-radius: 3px;
    background: var(--amber);
    transform-origin: 0 50%;
    transition: transform 0.1s linear;
  }

  .head {
    grid-row: 2;
    padding: 18px 20px 0;
  }
  .lone {
    padding-top: calc(40px + env(safe-area-inset-top));
  }
  h1 {
    color: var(--amber);
    font-size: min(38px, 9.7vw);
    line-height: 1.05;
  }
  .head > p {
    max-width: 350px;
    margin: 8px auto 0;
    font-size: min(19px, 4.9vw);
    line-height: 1.3;
    text-wrap: balance;
  }

  .middle {
    grid-row: 3;
    display: grid;
    align-items: center;
    min-height: 0;
    padding: 14px 18px 18px;
  }
  @keyframes page-in {
    from {
      opacity: 0;
      transform: translateY(10px);
    }
  }
  @media (prefers-reduced-motion: no-preference) {
    .middle > * {
      animation: page-in 0.35s ease-out;
    }
  }
  .who {
    --W: min(45vw, var(--high) * 0.27);
    display: grid;
    justify-items: center;
    gap: min(28px, var(--high) * 0.033);
  }
  .alone {
    --W: min(47vw, var(--high) * 0.31);
  }
  .cards {
    isolation: isolate;
    display: flex;
    justify-content: center;
  }
  .cards > :global(.card) {
    transform: rotate(-5deg);
  }
  .cards > :global(.card + .card) {
    z-index: -1;
    margin-left: calc(var(--W) * -0.12);
    transform: rotate(6deg);
  }
  .mates {
    display: grid;
    gap: 12px;
  }
  .mates > p {
    color: var(--sand);
    font-size: 17px;
  }
  .seats {
    display: flex;
    justify-content: center;
    gap: min(22px, 3vw);
  }
  .mate {
    position: relative;
  }
  .mate > .tag {
    position: absolute;
    left: 50%;
    top: calc(var(--s) - 12px);
    transform: translateX(-50%);
  }
  .drawings {
    /* what the title, the text and the strip leave */
    --room: calc(var(--high) - 330px);
    display: grid;
    justify-items: center;
    gap: 12px;
    width: 100%;
  }
  .drawings.drawings > :global(.drawing) {
    max-width: min(440px, var(--room) * var(--width) / var(--height));
  }
  .drawings.two > :global(.drawing) {
    max-width: min(440px, (var(--room) - 12px) * 1.38);
  }

  footer {
    grid-row: 4;
  }
  .foot {
    display: grid;
    gap: 12px;
    padding: 14px 24px calc(20px + env(safe-area-inset-bottom));
  }
  /* The same height on every page */
  .say {
    display: grid;
    align-content: center;
    min-height: 80px;
  }
  .say.short {
    min-height: 0;
  }
  .hint {
    font-size: min(19px, 4.9vw);
    line-height: 1.3;
    text-wrap: balance;
  }
  .hide {
    margin-top: 6px;
    font-size: 16px;
    opacity: 0.85;
  }
  .timer {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 12px;
    min-height: 42px;
    font-size: 18px;
  }
  .timer > b {
    min-width: 1.15em;
    color: var(--amber);
    font-size: 42px;
    font-weight: inherit;
    font-variant-numeric: lining-nums tabular-nums;
    line-height: 1;
    text-align: left;
  }

  /* 3, 2, 1 */
  .count {
    grid-row: 1 / -1;
    display: grid;
    place-items: center;
    color: var(--amber);
    font: var(--weight) min(200px, 45vw) / 1 var(--title-font);
  }
  .count > :global([role="timer"]) {
    display: grid;
    justify-items: center;
  }
  .count :global(.intro-number) {
    grid-area: 1/1;
  }

  /* a low phone */
  @media (max-height: 700px) {
    .head {
      padding-top: 12px;
    }
    .say:not(.short) {
      min-height: 56px;
    }
    .foot {
      gap: 6px;
      padding-block: 10px calc(12px + env(safe-area-inset-bottom));
    }
    .drawings {
      --room: calc(var(--high) - 288px);
    }
    .timer {
      min-height: 32px;
    }
    .timer > b {
      font-size: 32px;
    }
  }

  @media (min-width: 900px) and (orientation: landscape) {
    .bars {
      justify-self: center;
      width: 520px;
      padding-top: 26px;
    }
    h1 {
      font-size: 52px;
    }
    .head > p {
      max-width: 760px;
      margin-top: 10px;
      font-size: 23px;
    }
    .middle {
      justify-items: center;
      padding: 16px 40px 22px;
    }
    .who {
      --W: min(250px, var(--high) * 0.31);
      grid-auto-flow: column;
      align-items: center;
      gap: 70px;
    }
    .mates {
      gap: 18px;
    }
    .mates > p {
      max-width: 330px;
      margin: 0 auto;
      font-size: 21px;
      text-wrap: balance;
    }
    .seats {
      zoom: 1.35;
    }
    .drawings {
      --room: calc(var(--high) - 320px);
    }
    .drawings.drawings > :global(.drawing) {
      max-width: min(560px, var(--room) * var(--width) / var(--height));
    }
    .two {
      grid-template-columns: repeat(2, min(470px, 44vw));
      align-items: center;
      justify-content: center;
      gap: 32px;
    }
    .drawings.two > :global(.drawing) {
      max-width: none;
    }
    .foot {
      box-sizing: border-box;
      display: flex;
      align-items: center;
      justify-content: space-between;
      width: min(1040px, 100% - 80px);
      margin: 0 auto;
      padding: 18px 0 24px;
      text-align: left;
    }
    .say:not(.short) {
      min-height: 58px;
    }
    .hint {
      font-size: 23px;
    }
    .hide {
      font-size: 18px;
    }
    .timer {
      min-height: 56px;
      font-size: 22px;
      white-space: nowrap;
    }
    .timer > b {
      font-size: 56px;
    }
    .count {
      font-size: 260px;
    }
  }
</style>
