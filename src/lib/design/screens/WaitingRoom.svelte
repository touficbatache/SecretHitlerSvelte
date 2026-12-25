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

  const dispatch: EventDispatcher<{
    rules: null
    askLeave: null
    leave: null
    copy: null
    share: null
    toggleVisibility: null
    makePublic: null
    start: null
  }> = createEventDispatcher<{
    rules: null
    askLeave: null
    leave: null
    copy: null
    share: null
    toggleVisibility: null
    makePublic: null
    start: null
  }>()

  const MOST_PLAYERS: number = 10
  const FEWEST_PLAYERS: number = 5

  let windowWidth: number
  let windowHeight: number
  /** On a computer, what can be changed is in a panel on the side, as in the game. */
  $: isWide = windowWidth >= 900
  $: seatSize = isWide
    ? Math.min(96, (windowWidth - 480) / 7, windowHeight / 8)
    : windowHeight < 620
    ? 40
    : windowHeight < 740
    ? 48
    : 56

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
      <header>
        <button class="btn small dark" on:click={() => dispatch("rules")} type="button">
          <Icon name="help" size={20} /><span class="e">How to play</span>
        </button>
        <button
          class="btn small dark"
          disabled={isStarting}
          on:click={() => dispatch("askLeave")}
          type="button"
        >
          <Icon name="leave" size={20} /><span class="e">Leave</span>
        </button>
      </header>

      <section class="code">
        <div class="code-head">
          <h1 class="e ts">Game code</h1>
          <button
            aria-label="Copy"
            class="stamp small"
            on:click={() => dispatch("copy")}
            type="button"
          >
            <Icon name={isCodeCopied ? "check" : "copy"} size={19} />
          </button>
          <button class="btn small" on:click={() => dispatch("share")} type="button">
            <span class="e">
              {linkResult === "copied"
                ? "Link copied"
                : linkResult === "failed"
                ? "Couldn't copy"
                : "Share link"}
            </span>
          </button>
        </div>
        <GameCode {code} isHidden={isCodeHidden} isLarge />
      </section>

      <section class="players">
        <h2 class="ts">Players {players.length}/{MOST_PLAYERS}</h2>
        <div class="seats">
          {#each players as player (player.id)}
            <Seat
              isReconnecting={!player.isConnected}
              isSelf={player.self}
              name={player.name}
              size={seatSize}
            />
          {/each}
          {#each Array.from({ length: emptyPlaces }, (_, index) => index) as place (place)}
            <Seat isEmpty name="..." size={seatSize} />
          {/each}
        </div>
      </section>

      <p class="waiting-text ts">
        <span class="e">Waiting for others to join...</span>
        <small>Min. required: {FEWEST_PLAYERS}/{MOST_PLAYERS} players</small>
      </p>
    </div>

    <div class="side" class:dotted={!isWide} class:panel={isWide && isOwner} class:strip={!isWide}>
      {#if isOwner}
        <h2 class="e ts settings-title">Settings</h2>
        <hr class="dots settings-title" />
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
            class="btn big"
            class:busy={isStarting}
            disabled={players.length < FEWEST_PLAYERS || isStarting}
            on:click={() => dispatch("start")}
            type="button"
          >
            {#if isStarting}
              <Icon name="spinner" size={24} /><span class="e">Starting game...</span>
            {:else}
              <span class="lines e">Start game</span>
            {/if}
          </button>
        </div>
      {:else}
        <div class="told">
          <MenuRow icon="public" isReadOnly on={isPublic}>
            Game is {isPublic ? "public" : "private"}
          </MenuRow>
        </div>
      {/if}
    </div>
  </div>
</Screen>

{#if isPublicAsked}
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

{#if isLeaveAsked}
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
  /* --g goes from 0 on the smallest phones (568px high) to 1px (780px or more) */
  .room {
    --g: clamp(0px, (100dvh - 568px) * 0.0047, 1px);
    display: grid;
    grid-template-rows: minmax(0, 1fr) auto;
    grid-template-columns: minmax(0, 1fr);
    height: 100dvh;
  }
  .table {
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    gap: calc(6px + 10 * var(--g));
    min-height: 0;
    padding: calc(8px + 10 * var(--g) + env(safe-area-inset-top)) max(16px, 50% - 240px)
      calc(8px + 10 * var(--g));
    overflow: hidden auto;
  }
  header {
    display: flex;
    justify-content: space-between;
  }
  .code-head {
    display: flex;
    align-items: center;
    gap: 12px;
    margin-bottom: calc(6px + 6 * var(--g));
  }
  h1 {
    flex: 1;
    font-size: 26px;
    white-space: nowrap;
  }
  .code :global(.digit) {
    height: calc(42px + 14 * var(--g));
    max-width: 52px;
  }
  .players > h2 {
    margin-bottom: calc(4px + 6 * var(--g));
    font-size: 17px;
    line-height: 20px;
    text-align: center;
  }
  .seats {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: calc(4px + 8 * var(--g)) 0;
    margin: 0 -11px;
  }
  .seats :global(.seat > .name) {
    max-width: min(64px, 100%);
    margin-top: 5px;
  }
  .waiting-text {
    margin: 0;
    font-size: 21px;
    text-align: center;
  }
  .waiting-text small {
    display: block;
    margin-top: 2px;
    color: var(--sand);
    font-size: 14px;
    line-height: 18px;
  }

  .side {
    padding: calc(20px + 4 * var(--g)) max(20px, 50% - 220px)
      calc(14px + 10 * var(--g) + env(safe-area-inset-bottom));
  }
  .side .settings-title {
    display: none;
  }
  .rows :global(.row) {
    min-height: calc(38px + 8 * var(--g));
    font-size: 17px;
  }
  .start {
    display: grid;
    gap: 8px;
    margin-top: calc(6px + 8 * var(--g));
  }
  .start .btn {
    min-height: calc(54px + 10 * var(--g));
  }
  .start p {
    margin: 0;
    text-align: center;
  }
  .told {
    display: flex;
    justify-content: center;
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

  @media (max-height: 620px) and (max-width: 899px) {
    .waiting-text {
      font-size: 19px;
    }
    .code-head {
      margin-bottom: 4px;
    }
    .code-head .btn,
    header .btn {
      min-height: 38px;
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
      justify-content: space-evenly;
      gap: 16px;
      padding: 0 max(8px, 50% - 380px);
    }
    header {
      position: absolute;
      left: 28px;
      top: 28px;
      gap: 14px;
    }
    .code {
      align-self: center;
      width: min(100%, 436px);
      margin-top: 56px;
    }
    h1 {
      font-size: 34px;
    }
    .code :global(.digit) {
      height: 72px;
      max-width: 66px;
      font-size: 36px;
    }
    .players > h2 {
      margin-bottom: 16px;
      font-size: 20px;
    }
    .seats {
      gap: 18px 0;
      margin: 0;
    }
    .seats :global(.seat > .name) {
      max-width: 110px;
      font-size: 16px;
      line-height: 22px;
    }
    .waiting-text {
      font-size: 28px;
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
      padding: 26px 28px 30px;
    }
    .side .settings-title {
      display: block;
    }
    .rows {
      margin-top: 14px;
    }
    .rows :global(.row) {
      min-height: 60px;
      font-size: clamp(17px, 1.35vw, 19px);
    }
    .start {
      margin-top: auto;
    }
    /* the other players have nothing to change: no panel */
    .guest {
      grid-template-rows: minmax(0, 1fr) auto;
      grid-template-columns: minmax(0, 1fr);
      gap: 0;
    }
    .guest .side {
      padding: 0;
    }
  }
</style>
