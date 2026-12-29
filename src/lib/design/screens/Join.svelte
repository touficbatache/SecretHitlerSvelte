<script context="module" lang="ts">
  /** The two lists of public games. */
  export type ListName = "join" | "watch"
</script>

<script lang="ts">
  /** Join with a code, or choose a public game. What its buttons do is in routes/joinGame. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import CodeField from "$lib/design/CodeField.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import Icon from "$lib/design/Icon.svelte"
  import PublicGameTicket, { type PublicGame } from "$lib/design/PublicGameTicket.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
  import TornTicket from "$lib/design/TornTicket.svelte"

  export let code: string = ""
  export let error: string = ""
  export let isJoining: boolean = false
  /** In streamer mode: the code isn't shown while it is typed. Those of the public games are. */
  export let isCodeHidden: boolean = false
  /** Undefined while the public games are loading, which doesn't prevent joining with a code. */
  export let joinable: PublicGame[] | undefined
  export let watchable: PublicGame[] | undefined
  /** The public games couldn't be loaded. */
  export let isLoadFailed: boolean = false
  /** New lists are on their way: those that are there stay until then. */
  export let isRefreshing: boolean = false
  /** The list that is shown whole, in place of the page. */
  export let openList: ListName | undefined = undefined

  const dispatch: EventDispatcher<{
    back: null
    join: string
    watch: string
    create: null
    refresh: null
    open: ListName
  }> = createEventDispatcher<{
    back: null
    join: string
    watch: string
    create: null
    refresh: null
    open: ListName
  }>()

  interface List {
    name: ListName
    title: string
    action: "Join" | "Watch"
    games: PublicGame[] | undefined
  }

  let lists: List[]
  $: lists = [
    { name: "join", title: "Join & play", action: "Join", games: joinable },
    { name: "watch", title: "Watch", action: "Watch", games: watchable },
  ]
  $: opened = lists.find((list) => list.name === openList)
  $: hasNoGames = joinable?.length === 0 && watchable?.length === 0

  let windowWidth: number
  /** The code and the two lists side by side. Narrower, the lists are one above the other. */
  $: hasThreeColumns = $isDesktop && windowWidth >= 1260
  $: mostShown = hasThreeColumns ? 3 : 2
</script>

<svelte:window bind:innerWidth={windowWidth} />

<!-- One page or the other, so that each starts at its top -->
{#key openList}
  <Screen>
    <div class:desktop={$isDesktop} class:three={hasThreeColumns}>
      <header>
        <button aria-label="Back" class="stamp" on:click={() => dispatch("back")} type="button">
          <Icon name="back" size={22} />
        </button>
        <h1 class="e ts">{opened?.title ?? "Join game"}</h1>
        <button
          aria-busy={isRefreshing}
          aria-label="Refresh"
          class="stamp"
          class:refreshing={isRefreshing}
          on:click={() => dispatch("refresh")}
          type="button"
        >
          <Icon name="refresh" size={22} />
        </button>
      </header>

      {#if opened !== undefined}
        <div class="whole">
          {#if error !== ""}<p class="error" role="alert">Error: {error}</p>{/if}
          {#if opened.games === undefined}
            <div aria-label="Loading the public games" class="wait" data-loading role="status">
              <Icon name="spinner" size={32} />
            </div>
          {:else if opened.games.length === 0}
            <p class="nobody">
              {isLoadFailed
                ? "Couldn't load the public games"
                : `No game to ${opened.name} right now`}
            </p>
          {:else}
            <ul class="games">
              {#each opened.games as game (game.code)}
                <PublicGameTicket
                  action={opened.action}
                  disabled={isJoining}
                  {game}
                  on:click={() => opened && dispatch(opened.name, game.code)}
                />
              {/each}
            </ul>
          {/if}
        </div>
      {:else}
        <div class="columns">
          <form
            class="enter"
            class:panel={$isDesktop}
            on:submit|preventDefault={() =>
              code.length === 6 && !isJoining && dispatch("join", code)}
          >
            {#if $isDesktop}
              <h2 class="title"><span class="e ts">Enter game code</span></h2>
            {/if}
            <div class="field-and-button">
              <CodeField
                bind:value={code}
                disabled={isJoining}
                isHidden={isCodeHidden}
                label="Game code"
              />
              {#if error !== ""}<p class="error" role="alert">Error: {error}</p>{/if}
              <button
                class="btn"
                class:busy={isJoining}
                disabled={code.length < 6 || isJoining}
                type="submit"
              >
                {#if isJoining}<Icon name="spinner" size={22} />{/if}
                <span class="e">{isJoining ? "Joining..." : "Join"}</span>
              </button>
            </div>
          </form>

          {#if hasNoGames}
            <section aria-labelledby="public-games" class="list empty" class:panel={$isDesktop}>
              <h2 class="title" id="public-games"><span class="e ts">Public games</span></h2>
              {#if isLoadFailed}
                <div class="nothing">
                  <span class="torn"><TornTicket paper="#242521" width={236} /></span>
                  <div>
                    <h3 class="e ts">Couldn't load the public games</h3>
                    <p>Check your connection.</p>
                  </div>
                  <button class="btn" on:click={() => dispatch("refresh")} type="button">
                    <span class="e">Try again</span>
                  </button>
                </div>
              {:else}
                <div class="nothing">
                  <span aria-hidden="true" class="fan">
                    <span class="panel ticket cream">
                      <Icon name="watch" size={44} /><b class="e ts">Watch</b>
                    </span>
                    <span class="panel ticket green">
                      <Icon name="players" size={54} /><b class="e ts">Join</b>
                    </span>
                  </span>
                  <div>
                    <h3 class="e ts">No one's playing right now</h3>
                    <p>Start one, and others can join it or watch it from here.</p>
                  </div>
                  <button class="btn big" on:click={() => dispatch("create")} type="button">
                    <span class="lines e">Create game</span>
                  </button>
                </div>
              {/if}
            </section>
          {:else}
            {#each lists as { name, title, action, games } (name)}
              <section aria-labelledby="games-to-{name}" class="list" class:panel={$isDesktop}>
                <h2 class="title" id="games-to-{name}"><span class="e ts">{title}</span></h2>
                {#if games === undefined}
                  <div
                    aria-label="Loading the public games"
                    class="wait"
                    data-loading
                    role="status"
                  >
                    <Icon name="spinner" size={32} />
                  </div>
                {:else if games.length === 0}
                  <p class="nobody">No game to {name} right now</p>
                {:else}
                  <ul class="games">
                    {#each games.slice(0, mostShown) as game (game.code)}
                      <PublicGameTicket
                        {action}
                        disabled={isJoining}
                        {game}
                        on:click={() => dispatch(name, game.code)}
                      />
                    {/each}
                  </ul>
                  {#if games.length > mostShown}
                    <button
                      class="panel ticket rest {name === 'join' ? 'green' : 'cream'}"
                      on:click={() => dispatch("open", name)}
                      type="button"
                    >
                      <span class="e ts">See {games.length - mostShown} more</span>
                      <svg
                        aria-hidden="true"
                        fill="none"
                        height="12.5"
                        stroke="currentColor"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2.6"
                        viewBox="0 0 9 15"
                        width="7.5"
                      >
                        <path d="M1.500 1.500l6 6-6 6" />
                      </svg>
                    </button>
                  {/if}
                {/if}
              </section>
            {/each}
          {/if}
        </div>
      {/if}
    </div>
  </Screen>
{/key}

<style>
  header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: calc(14px + env(safe-area-inset-top)) 16px 10px;
  }
  h1 {
    flex: 1;
    margin: 0;
    color: var(--amber);
    font-size: min(33px, 9vw);
    line-height: 1.05;
    text-align: center;
    white-space: nowrap;
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 480px);
    justify-content: center;
    gap: 8px;
    padding: 2px 18px calc(24px + env(safe-area-inset-bottom));
  }
  .field-and-button {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 12px;
  }
  .enter p,
  .whole > .error {
    margin: 0;
    text-align: center;
  }
  .list {
    min-width: 0;
  }

  /* two lines and a diamond on each side */
  .title {
    display: flex;
    align-items: center;
    gap: 16px;
    height: 44px;
    margin: 0;
    padding: 0;
    color: var(--amber);
    font-size: 25px;
    font-weight: inherit;
    line-height: 1;
    white-space: nowrap;
  }
  .title::before,
  .title::after {
    content: "";
    flex: 1;
    height: 10px;
    --line: rgba(205, 191, 152, 0.62);
    background: linear-gradient(var(--line), var(--line)) 0 3px/100% 1.5px no-repeat,
      linear-gradient(var(--line), var(--line)) 0 6.5px/100% 1.5px no-repeat;
  }
  .title > span {
    display: flex;
    align-items: center;
    gap: 12px;
  }
  .title > span::before,
  .title > span::after {
    content: "";
    width: 7px;
    height: 7px;
    background: rgba(205, 191, 152, 0.8);
    transform: rotate(45deg);
  }

  .games {
    position: relative;
    z-index: 2;
    grid-template-columns: minmax(0, 1fr);
    gap: 9px;
  }
  /* the tickets that aren't shown, under the last one */
  .ticket.rest.rest {
    z-index: 1;
    align-items: center;
    justify-content: center;
    gap: 10px;
    width: calc(100% - 20px);
    height: 65px;
    min-height: 0;
    margin: -14px 10px 0;
    /* in the middle of the part that isn't under the ticket */
    padding: 10px 0 5px;
    background: linear-gradient(#1f201d, #1f201d) 8px 8px / calc(100% - 16px) calc(100% - 16px)
      no-repeat;
    color: var(--say);
    font-size: 21px;
    line-height: 1;
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  /* on the middle of the small letters, which is lower than the middle of the line */
  .rest > svg {
    overflow: visible;
    transform: translateY(2px);
  }
  @media (hover: hover) {
    .rest:hover {
      filter: brightness(1.12);
    }
  }
  .rest:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: 3px;
  }
  .refreshing :global(.i) {
    animation: turn 0.8s linear infinite;
  }
  @keyframes turn {
    to {
      rotate: 1turn;
    }
  }
  .wait {
    display: grid;
    place-items: center;
    padding: 24px 0;
  }
  .nobody {
    display: grid;
    place-items: center;
    min-height: 86px;
    margin: 0;
    color: var(--mute);
    font-size: 16.5px;
    text-align: center;
  }

  /* one list, whole */
  .whole {
    display: grid;
    grid-template-columns: minmax(0, 480px);
    justify-content: center;
    gap: 14px;
    padding: 14px 18px calc(32px + env(safe-area-inset-bottom));
  }

  /* no public games */
  .nothing {
    display: grid;
    justify-items: center;
    gap: 20px;
    padding: 26px 0 10px;
    text-align: center;
  }
  .nothing h3 {
    margin: 0 0 7px;
    color: var(--amber);
    font-size: 26px;
    font-weight: inherit;
    line-height: 1.1;
  }
  .nothing p {
    max-width: 300px;
    margin: 0 auto;
    font-size: 16.5px;
    line-height: 1.35;
    text-wrap: balance;
  }
  .nothing .btn {
    max-width: 390px;
    margin-top: 4px;
  }
  .torn {
    margin: -12px 0 -14px;
    filter: drop-shadow(0 4px 5px rgba(0, 0, 0, 0.5));
  }
  .fan {
    position: relative;
    width: 280px;
    height: 140px;
  }
  .fan > .ticket.ticket {
    position: absolute;
    left: 50%;
    top: 50%;
    display: grid;
    align-content: center;
    place-items: center;
    gap: 5px;
    box-sizing: border-box;
    width: 136px;
    height: 104px;
    min-height: 0;
    margin: -52px -68px;
    padding: 0 0 2px 8px;
    color: var(--ring);
    transform: translate(61px, 5px) rotate(7deg);
  }
  .fan > .ticket.green {
    padding: 0 4px 2px 0;
    transform: translate(-61px, 0) rotate(-7deg);
  }
  .fan b {
    font-size: 21px;
    font-weight: inherit;
    line-height: 1;
  }
  .fan :global(.i) {
    height: 38px;
  }

  /* on a computer: panels side by side, under the title */
  .desktop > header {
    position: absolute;
    inset: 0 0 auto;
    padding: 28px 30px 0;
  }
  .desktop h1 {
    font-size: 40px;
  }
  .desktop > .columns {
    grid-template-columns: repeat(2, minmax(0, 410px));
    align-content: center;
    align-items: start;
    gap: 28px;
    box-sizing: border-box;
    min-height: 100dvh;
    padding: 104px 20px 40px;
  }
  .desktop .enter {
    grid-row: span 2;
  }
  .desktop .enter,
  .desktop .list {
    box-sizing: border-box;
    padding: 22px 26px 30px;
  }
  .desktop .title {
    height: 52px;
    margin-bottom: 8px;
    font-size: 29px;
  }
  .desktop .field-and-button {
    gap: 26px;
    padding: 14px 0 6px;
  }
  .desktop .enter .btn {
    min-height: 72px;
  }
  .desktop .games {
    gap: 13px;
  }
  .desktop .ticket.rest {
    height: 68px;
    font-size: 22px;
  }
  .desktop .nothing {
    gap: 24px;
    padding: 0 0 16px;
  }
  .desktop > .whole {
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
    max-width: 1190px;
    margin: 0 auto;
    padding: 124px 20px 48px;
  }
  .desktop > .whole > .games {
    grid-template-columns: repeat(auto-fit, minmax(350px, 370px));
    justify-content: center;
    gap: 16px 20px;
  }

  .three > .columns {
    grid-template-columns: repeat(3, minmax(0, 410px));
    align-items: stretch;
  }
  .three .enter,
  .three .list {
    min-height: 440px;
  }
  .three .enter {
    display: flex;
    flex-direction: column;
    grid-row: auto;
  }
  /* in the middle of what is left under its title, a little higher */
  .three .list {
    display: flex;
    flex-direction: column;
  }
  .three .list > .nobody,
  .three .list > .wait {
    flex: 1;
    padding: 0 0 52px;
  }
  .three .field-and-button {
    margin: auto 0;
    padding: 0 0 26px;
  }
  .three .empty {
    grid-column: 2 / 4;
    min-height: 508px;
  }
  .three .nothing {
    flex: 1;
    align-content: center;
  }
  @media (max-width: 1325px) {
    .three .enter,
    .three .list {
      padding-inline: 20px;
    }
  }
</style>
