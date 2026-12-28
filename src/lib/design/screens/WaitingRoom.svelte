<script lang="ts">
  /** Where the players meet before a game. What its buttons do is in routes/waitingRoom. */
  import { createEventDispatcher, type EventDispatcher, tick } from "svelte"

  import GameCode from "$lib/design/GameCode.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import MenuRow from "$lib/design/MenuRow.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import Window from "$lib/design/Window.svelte"

  interface WaitingPlayer {
    id: string
    name: string
    self: boolean
    isConnected: boolean
  }

  type Result = "copied" | "failed" | undefined

  export let code: string
  /** Streamer mode: the digits don't show. */
  export let isCodeHidden: boolean = false
  export let isCodeCopied: boolean = false
  /** What became of the link, for a moment after a tap on "Share link". */
  export let linkResult: Result = undefined
  export let players: readonly WaitingPlayer[]
  export let isOwner: boolean
  /** Who can start the game. */
  export let ownerName: string | undefined = undefined
  export let isPublic: boolean
  export let isSavingVisibility: boolean = false
  export let hideAvatars: boolean = false
  export let skipLongIntro: boolean = false
  export let isStarting: boolean = false
  export let startError: string = ""
  /** The question before leaving is open. */
  export let isLeaveAsked: boolean = false
  export let leaveError: string = ""
  export let isLeaving: boolean = false
  /** The question before a streamer makes the game public is open. */
  export let isPublicAsked: boolean = false
  /** The server closed the lobby, because nobody joined or left. */
  export let isClosed: boolean = false

  const dispatch: EventDispatcher<{
    rules: null
    askLeave: null
    leave: null
    copy: null
    share: null
    toggleVisibility: null
    makePublic: null
    start: null
    create: null
    home: null
  }> = createEventDispatcher<{
    rules: null
    askLeave: null
    leave: null
    copy: null
    share: null
    toggleVisibility: null
    makePublic: null
    start: null
    create: null
    home: null
  }>()

  const MOST_PLAYERS: number = 10
  const FEWEST_PLAYERS: number = 5

  /** Enough players are here: the others can only wait for the one who starts the game. */
  $: waitsForOwner = !isOwner && ownerName !== undefined && players.length >= FEWEST_PLAYERS

  let windowWidth: number
  let windowHeight: number
  /** On a computer, what can be changed is in a panel on the side, as in the game. */
  $: isWide = windowWidth >= 900
  /** The two buttons are in the corner, with their text. */
  $: hasCorner = windowWidth >= 1280
  $: iconSize = hasCorner ? 20 : 25
  /** The most that the height leaves. The other players have a text under their seats. */
  $: tallestSeat =
    windowHeight < 560
      ? windowHeight / 9.5
      : isOwner
      ? windowHeight / 8
      : 56 + (windowHeight - 560) * 0.18
  $: seatSize = isWide
    ? Math.min(96, (windowWidth - 480) / 7, tallestSeat)
    : windowHeight < 700
    ? 46
    : windowHeight < 740
    ? 54
    : 62

  $: emptyPlaces = Math.max(0, MOST_PLAYERS - players.length)

  // The switch moves once the server knows, or not at all if a streamer changes their mind
  let isPublicShown: boolean
  $: isPublicShown = isPublic

  async function toggleVisibility() {
    isPublicShown = isPublic
    // The switch takes this value first: it would miss one that comes right behind
    await tick()
    dispatch("toggleVisibility")
  }
</script>

<svelte:window bind:innerHeight={windowHeight} bind:innerWidth={windowWidth} />

<Screen>
  <div class="room" class:guest={!isOwner}>
    <div class="table">
      <section class="code">
        <button
          aria-label="How to play"
          class={hasCorner ? "btn small dark" : "stamp"}
          on:click={() => dispatch("rules")}
          type="button"
        >
          <Icon name="help" size={iconSize} />{#if hasCorner}<span class="e">How to play</span>{/if}
        </button>
        <h1 class="e ts">Game code</h1>
        <button
          aria-label="Leave"
          class={hasCorner ? "btn small dark" : "stamp"}
          disabled={isStarting}
          on:click={() => dispatch("askLeave")}
          type="button"
        >
          <Icon name="leave" size={iconSize} />{#if hasCorner}<span class="e">Leave</span>{/if}
        </button>
        <GameCode {code} isHidden={isCodeHidden} />
        <div class="send">
          <button class="btn small" on:click={() => dispatch("copy")} type="button">
            <Icon name={isCodeCopied ? "check" : "copy"} size={20} /><span class="e"
              >{isCodeCopied ? "Code copied" : "Copy code"}</span
            >
          </button>
          <button class="btn small" on:click={() => dispatch("share")} type="button">
            <Icon name={linkResult === "copied" ? "check" : "link"} size={20} />
            <span class="e">
              {linkResult === "copied"
                ? "Link copied"
                : linkResult === "failed"
                ? "Couldn't copy"
                : "Share link"}
            </span>
          </button>
        </div>
      </section>

      <section class="players">
        <h2 class="ts">Players <span>{players.length}</span>/{MOST_PLAYERS}</h2>
        <div class="seats">
          {#each players as player (player.id)}
            <Seat
              isReconnecting={!player.isConnected}
              isSelf={player.self}
              name={player.name}
              plate={player.self ? "You" : undefined}
              size={seatSize}
            />
          {/each}
          {#each Array.from({ length: emptyPlaces }, (_, index) => index) as place (place)}
            <Seat isEmpty isNext={place === 0} size={seatSize} />
          {/each}
        </div>
      </section>
    </div>

    <div class="side" class:panel={isWide && isOwner} class:strip={!isWide}>
      <p class="waiting-text ts">
        {#if waitsForOwner}
          <span class="e">Waiting for {ownerName}...</span>
          <small>{ownerName} created this game and only they can start it.</small>
        {:else}
          <span class="e">Waiting for others to join...</span>
          <small>Min. required: {FEWEST_PLAYERS}/{MOST_PLAYERS} players</small>
        {/if}
      </p>
      {#if isOwner}
        <div class="rows">
          <MenuRow bind:on={hideAvatars} class="plain" icon="hide-avatars">
            Hide avatars in info
          </MenuRow>
          <MenuRow bind:on={skipLongIntro} class="plain" icon="skip-intro">Skip long intro</MenuRow>
          <MenuRow
            bind:on={isPublicShown}
            class="plain"
            disabled={isSavingVisibility}
            icon="public"
            on:click={toggleVisibility}
          >
            Visibility: {isPublic ? "public" : "private"}
          </MenuRow>
        </div>
        <div class="start">
          {#if startError !== ""}<p class="error" role="alert">{startError}</p>{/if}
          <button
            class="btn big mint"
            class:busy={isStarting}
            disabled={players.length < FEWEST_PLAYERS || isStarting}
            on:click={() => dispatch("start")}
            type="button"
          >
            {#if isStarting}
              <Icon name="spinner" size={24} /><span class="e">Starting game...</span>
            {:else}
              <span class="e">Start game</span>
            {/if}
          </button>
        </div>
      {:else}
        <div class="told">
          <MenuRow icon="public" isReadOnly>
            Game is {isPublic ? "public" : "private"}
          </MenuRow>
        </div>
      {/if}
    </div>
  </div>
</Screen>

{#if isClosed}
  <Over canDismiss={false} label="Lobby closed">
    <Window canClose={false} icon="hourglass" title="Lobby closed">
      <div class="question">
        <p>Nobody joined or left for an hour, so we closed it.</p>
        <div class="answers">
          <button class="btn small" on:click={() => dispatch("create")} type="button">
            <span class="e">Create game</span>
          </button>
          <button class="btn small dark" on:click={() => dispatch("home")} type="button">
            <span class="e">Home</span>
          </button>
        </div>
      </div>
    </Window>
  </Over>
{:else if isPublicAsked}
  <Over label="Streamer mode is on" on:close={() => (isPublicAsked = false)}>
    <Window canClose={false} icon="warning" title="Streamer mode is on">
      <div class="question">
        <p>Are you sure you want to make your game public?</p>
        <p>Anyone will be able to join.</p>
        <div class="answers">
          <button class="btn small dark" on:click={() => (isPublicAsked = false)} type="button">
            <span class="e">Cancel</span>
          </button>
          <button class="btn small" on:click={() => dispatch("makePublic")} type="button">
            <span class="e">Make public</span>
          </button>
        </div>
      </div>
    </Window>
  </Over>
{/if}

{#if isLeaveAsked && !isClosed}
  <Over
    label={isOwner ? "You created this game" : "You're about to leave this game"}
    on:close={() => (isLeaveAsked = false)}
  >
    <Window
      canClose={false}
      icon="warning"
      title={isOwner ? "You created this game" : "You're about to leave this game"}
    >
      <div class="question">
        {#if isOwner}
          <p>This game will be deleted and all players will be kicked out.</p>
        {/if}
        <p>Are you sure you want to continue?</p>
        {#if leaveError !== ""}
          <p class="error" role="alert">Couldn't leave the game: {leaveError}</p>
        {/if}
        <div class="answers">
          <button class="btn small dark" on:click={() => (isLeaveAsked = false)} type="button">
            <span class="e">Cancel</span>
          </button>
          <button class="btn small" on:click={() => dispatch("leave")} type="button">
            <span class="e">Leave{isOwner ? " & delete game" : ""}</span>
          </button>
        </div>
      </div>
    </Window>
  </Over>
{/if}

{#if isLeaving}
  <Over canDismiss={false} label="Leaving game...">
    <div class="panel leaving">
      <span class="waiting large" role="status">
        <Icon name="spinner" size={44} />Leaving game...
      </span>
    </div>
  </Over>
{/if}

<style>
  /* --g goes from 0 on the smallest phones (590px high) to 1px (780px or more) */
  .room {
    --g: clamp(0px, (100dvh - 590px) / 190, 1px);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    height: 100dvh;
  }
  .table {
    display: flex;
    flex-direction: column;
    justify-content: space-evenly;
    gap: calc(1px + 13 * var(--g));
    min-height: 0;
    padding: calc(10px + 6 * var(--g) + env(safe-area-inset-top)) max(16px, 50% - 220px)
      calc(8px + 6 * var(--g));
    overflow: hidden auto;
  }
  .code {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    row-gap: calc(8px + 6 * var(--g));
  }
  h1 {
    margin: 0;
    color: var(--amber);
    font-size: 31px;
    text-align: center;
    white-space: nowrap;
  }
  .code > :global(.digits),
  .send {
    grid-column: 1 / -1;
  }
  .code > :global(.digits) {
    gap: calc(8px + 5 * var(--g));
  }
  /* as wide together as the two buttons under them */
  .code :global(.digit) {
    height: calc(46px + 6 * var(--g));
    max-width: none;
  }
  .send {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .send .btn {
    min-height: calc(42px + 8 * var(--g));
    padding-inline: 8px;
    font-size: calc(19px + 3 * var(--g));
    white-space: nowrap;
  }
  .players > h2 {
    margin: 0 0 calc(6px + 8 * var(--g));
    font-size: calc(16px + 2 * var(--g));
    line-height: 20px;
    text-align: center;
  }
  .players > h2 > span {
    color: var(--amber);
  }
  .seats {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: calc(6px + 6 * var(--g)) 0;
    margin: 0 -6px;
  }
  .seats :global(.seat > .name) {
    max-width: min(68px, 100%);
  }
  /* as high as with a name, so that nothing moves when somebody sits down */
  .seats :global(.seat > .place) {
    margin-bottom: 26px;
  }
  .waiting-text {
    margin: 0;
    font-size: calc(21px + 4 * var(--g));
    text-align: center;
  }
  .waiting-text .e {
    color: var(--amber);
  }
  .waiting-text small {
    display: block;
    text-wrap: balance;
    margin-top: calc(1px + 3 * var(--g));
    font-size: calc(13px + 2 * var(--g));
    line-height: 18px;
  }

  .side {
    padding: calc(18px + 10 * var(--g)) max(24px, 50% - 200px)
      calc(14px + 10 * var(--g) + env(safe-area-inset-bottom));
  }
  .rows {
    margin-top: calc(4px + 5 * var(--g));
  }
  .rows :global(.row) {
    min-height: calc(38px + 10 * var(--g));
    padding: 0;
    border-top: 1.5px dotted rgba(205, 191, 152, 0.3);
    font-size: calc(16px + 1.5 * var(--g));
  }
  .start {
    display: grid;
    gap: 8px;
    margin: calc(4px + 6 * var(--g)) -4px 0;
  }
  .start .btn {
    min-height: calc(50px + 13 * var(--g));
  }
  .start p {
    margin: 0;
    text-align: center;
  }
  .told {
    display: flex;
    justify-content: center;
    margin-top: calc(6px + 6 * var(--g));
  }
  .told :global(.row) {
    gap: 12px;
    width: auto;
    padding: 0;
    white-space: nowrap;
  }

  .question {
    display: grid;
    gap: 12px;
    padding-top: 16px;
    text-align: center;
    text-wrap: balance;
  }
  .question p {
    margin: 0;
    line-height: 1.4;
  }
  .answers {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 12px;
    margin-top: 6px;
  }
  .leaving {
    display: grid;
    justify-items: center;
  }

  /* the smallest phones: the code takes the place of its title, between the two buttons */
  @media (max-height: 620px) and (max-width: 899px) {
    h1 {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
    }
    .code > :global(.digits) {
      grid-row: 1;
      grid-column: 2;
      gap: 6px;
      margin: 0 12px;
    }
    .code :global(.digit) {
      height: 40px;
      max-width: 32px;
      font-size: 21px;
    }
    .code > .stamp:last-of-type {
      grid-column: 3;
    }
    .code > .stamp {
      width: 44px;
      height: 44px;
    }
  }

  /* narrow phones: "Couldn't copy" has to fit in the frame too */
  @media (max-width: 389px) {
    .send .btn {
      gap: 6px;
      font-size: min(19px + 3 * var(--g), 15px + (100vw - 320px) * 0.09);
    }
  }
  /* a phone on its side: too low for the players above the settings, so the whole page scrolls */
  @media (max-width: 899px) and (max-height: 545px) and (orientation: landscape) {
    .room {
      height: auto;
      min-height: 100dvh;
    }
    .table {
      overflow: visible;
    }
  }

  @media (min-width: 900px) {
    .room {
      grid-template-rows: minmax(0, 1fr);
      grid-template-columns: minmax(0, 1fr) clamp(340px, 30vw, 430px);
      gap: 28px;
      padding: 28px;
    }
    .table {
      gap: 16px;
      padding: 0 max(8px, 50% - 380px);
    }
    .code {
      align-self: center;
      row-gap: 18px;
      width: min(100%, 436px);
    }
    h1 {
      font-size: 44px;
    }
    .code > :global(.digits) {
      gap: 12px;
    }
    .code :global(.digit) {
      height: 76px;
      max-width: 62px;
      font-size: 38px;
    }
    .send {
      gap: 14px;
    }
    .send .btn {
      min-height: 54px;
      font-size: 24px;
    }
    .players > h2 {
      margin-bottom: 18px;
      font-size: 21px;
    }
    .seats {
      gap: 18px 0;
      margin: 0;
    }
    .seats :global(.seat > .name) {
      max-width: min(110px, 100% - 6px);
      font-size: 16px;
      line-height: 22px;
    }
    .seats :global(.seat > .place) {
      margin-bottom: 30px;
    }
    .waiting-text {
      font-size: clamp(23px, 1.95vw, 30px);
    }
    .waiting-text small {
      margin-top: 6px;
      font-size: 17px;
      line-height: 22px;
    }
    .side {
      display: flex;
      flex-direction: column;
      min-height: 0;
      padding: 32px 30px 34px;
    }
    .rows {
      margin-top: 22px;
    }
    .rows :global(.row) {
      min-height: 64px;
      font-size: clamp(17px, 1.35vw, 19px);
    }
    .start {
      margin: auto 0 0;
    }
    /* the other players have nothing to change: no panel */
    .guest {
      grid-template-rows: minmax(0, 1fr) auto;
      grid-template-columns: minmax(0, 1fr);
    }
    .guest .side {
      padding: 0 0 12px;
    }
    .told {
      margin-top: 14px;
    }
  }
  /* the text under the players takes some of their height: everything is smaller in a low window */
  @media (min-width: 900px) and (min-height: 560px) {
    .guest {
      gap: calc(14px + 14 * var(--g));
      padding-block: calc(20px + 8 * var(--g));
    }
    .guest .table {
      gap: calc(8px + 8 * var(--g));
    }
    .guest .code {
      row-gap: calc(10px + 8 * var(--g));
    }
    .guest h1 {
      font-size: calc(36px + 8 * var(--g));
    }
    .guest .code :global(.digit) {
      height: calc(56px + 20 * var(--g));
      max-width: calc(50px + 12 * var(--g));
      font-size: calc(30px + 8 * var(--g));
    }
    .guest .send .btn {
      min-height: calc(46px + 8 * var(--g));
    }
    .guest .players > h2 {
      margin-bottom: calc(10px + 8 * var(--g));
    }
    .guest .seats {
      row-gap: calc(8px + 10 * var(--g));
    }
    .guest .side {
      padding-bottom: calc(12 * var(--g));
    }
    .guest .told {
      margin-top: calc(8px + 6 * var(--g));
    }
  }
  @media (min-width: 1280px) {
    .code {
      grid-template-columns: minmax(0, 1fr);
    }
    .code > .btn {
      position: absolute;
      left: 28px;
      top: 28px;
    }
    .code > .btn ~ .btn {
      left: 206px;
    }
  }
  /* a phone on its side */
  @media (min-width: 900px) and (max-height: 559px) {
    .room {
      gap: 16px;
      padding: 12px 16px;
    }
    .table {
      gap: 6px;
    }
    .code {
      row-gap: 8px;
    }
    h1 {
      font-size: 28px;
    }
    .code :global(.digit) {
      height: 42px;
      max-width: 36px;
      font-size: 22px;
    }
    .send .btn {
      min-height: 42px;
      font-size: 19px;
    }
    .players > h2 {
      margin-bottom: 6px;
      font-size: 16px;
    }
    .seats {
      gap: 4px 0;
    }
    .seats :global(.seat > .name) {
      font-size: 13px;
      line-height: 18px;
    }
    .side {
      padding: 20px 24px 24px;
    }
    .waiting-text small {
      margin-top: 2px;
      font-size: 14px;
    }
    .rows {
      margin-top: 8px;
    }
    .rows :global(.row) {
      min-height: 42px;
    }
    .start .btn {
      min-height: 52px;
    }
    .guest .side {
      padding: 0;
    }
    /* the text under the players would hide the second row: the whole page scrolls */
    .guest {
      height: auto;
      min-height: 100dvh;
    }
    .guest .table {
      overflow: visible;
    }
  }
</style>
