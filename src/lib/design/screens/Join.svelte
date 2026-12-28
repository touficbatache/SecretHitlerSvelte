<script lang="ts">
  /** Join with a code, or choose a public game. What its buttons do is in routes/joinGame. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import CodeField from "$lib/design/CodeField.svelte"
  import GameRow from "$lib/design/GameRow.svelte"
  import Icon, { type IconName } from "$lib/design/Icon.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"

  interface ListedGame {
    code: string
    /** "5 players", "3m ago". */
    facts: string[]
  }

  export let code: string = ""
  export let error: string = ""
  export let isJoining: boolean = false
  /** In streamer mode: the code isn't shown while it is typed. */
  export let isCodeHidden: boolean = false
  /** Undefined while the public games are loading, which doesn't prevent joining with a code. */
  export let joinable: ListedGame[] | undefined
  export let watchable: ListedGame[] | undefined
  /** The public games couldn't be loaded. */
  export let isLoadFailed: boolean = false

  const dispatch: EventDispatcher<{
    back: null
    join: string
    watch: string
    create: null
    refresh: null
  }> = createEventDispatcher<{
    back: null
    join: string
    watch: string
    create: null
    refresh: null
  }>()

  const FIRST_GAMES: number = 2
  let expanded: Partial<Record<ListName, boolean>> = {}

  type ListName = "join" | "watch"
  let lists: { name: ListName; title: string; icon: IconName; games: ListedGame[] | undefined }[]
  $: lists = [
    { name: "join", title: "Join & play", icon: "play", games: joinable },
    { name: "watch", title: "Watch", icon: "watch", games: watchable },
  ]
</script>

<Screen>
  <button aria-label="Back" class="stamp back" on:click={() => dispatch("back")} type="button">
    <Icon name="back" size={22} />
  </button>
  <div class="columns">
    <form
      class="panel"
      on:submit|preventDefault={() => code.length === 6 && !isJoining && dispatch("join", code)}
    >
      <h1 class="e ts">Join game</h1>
      <hr class="dots" />
      <p>Enter game code</p>
      <CodeField bind:value={code} disabled={isJoining} isHidden={isCodeHidden} label="Game code" />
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
    </form>

    <section class="panel" aria-labelledby="public-games">
      <h2 class="e ts" id="public-games">Public games</h2>
      <hr class="dots" />
      {#each lists as { name, title, icon, games } (name)}
        <h3 class="list-head">
          <Icon name={icon} />{title}
          {#if games !== undefined}({games.length}){/if}
          <button
            aria-label="Refresh"
            class="stamp small"
            on:click={() => dispatch("refresh")}
            type="button"
          >
            <Icon name="refresh" size={19} />
          </button>
        </h3>
        {#if games === undefined}
          <div aria-label="Loading the public games" class="no-games" role="status">
            <Icon name="spinner" size={32} />
          </div>
        {:else if games.length === 0}
          <div class="no-games">
            <p>
              {isLoadFailed
                ? "Couldn't load the public games, but you can:"
                : "No one's playing right now, but you can:"}
            </p>
            <button class="btn small" on:click={() => dispatch("create")} type="button">
              <span class="e">Create a game</span>
            </button>
          </div>
        {:else}
          <ul class="games">
            {#each expanded[name] ? games : games.slice(0, FIRST_GAMES) as game (game.code)}
              <GameRow
                action={name === "join" ? "Join" : "Watch"}
                code={game.code}
                disabled={isJoining}
                facts={game.facts}
                isCodeHidden={name === "join"}
                on:click={() => dispatch(name, game.code)}
              />
            {/each}
          </ul>
          {#if games.length > FIRST_GAMES}
            <button
              class="btn small dark more"
              on:click={() => (expanded[name] = !expanded[name])}
              type="button"
            >
              <span class="e">{expanded[name] ? "See less" : "See more"}</span>
            </button>
          {/if}
        {/if}
      {/each}
    </section>
  </div>
</Screen>

<style>
  .back {
    position: absolute;
    left: 20px;
    top: 16px;
  }
  .columns {
    display: grid;
    grid-template-columns: minmax(0, 480px);
    justify-content: center;
    align-content: start;
    gap: 26px;
    padding: 82px 20px calc(32px + env(safe-area-inset-bottom));
  }
  .panel {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    align-content: start;
    padding: 20px 22px 26px;
  }
  h1,
  h2 {
    font-size: 32px;
    text-align: center;
  }
  form > p {
    margin: 0;
    text-align: center;
  }
  form > .btn {
    margin-top: 6px;
  }
  .more {
    justify-self: center;
  }
  .list-head:not(:first-of-type) {
    margin-top: 12px;
  }

  /* the panels reach the corner of the button "Back" */
  @media (min-width: 900px) and (max-width: 1171px) {
    .columns.columns {
      padding-top: 90px;
    }
  }
  @media (min-width: 900px) {
    .columns {
      grid-template-columns: minmax(0, 440px) minmax(0, 520px);
      align-items: start;
      align-content: center;
      min-height: 100dvh;
      gap: 40px;
      padding-block: 40px;
    }
    .back {
      left: 30px;
      top: 28px;
    }
  }
</style>
