<script lang="ts">
  /**
   * The bar under the boards during an election: the government to elect, everybody's ballots, and at
   * the bottom what belongs to the player who looks, the two ballots or what they voted. It keeps its
   * height from the first vote to the result, so the boards above don't move.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { ballotFace, hasElectionSucceeded } from "$lib/ballots"
  import CountDown from "$lib/components/CountDown.svelte"
  import { knownCharacter } from "$lib/design/candidates"
  import Card from "$lib/design/Card.svelte"
  import { type Character, teamOf } from "$lib/design/characters"
  import Icon from "$lib/design/Icon.svelte"
  import { type ElectionWords, electionWords } from "$lib/design/move_words"
  import type { ReconnectingWords } from "$lib/design/reconnecting"
  import Seat from "$lib/design/Seat.svelte"
  import { fitWidth } from "$lib/fit_width"
  import type { GameData } from "$lib/game_data"
  import { nameInText } from "$lib/nickname"
  import type { Player } from "$lib/player"
  import type { ShownReaction } from "$lib/reactions"
  import { playersToWaitFor } from "$lib/turn"

  export let gameData: GameData
  /** Who the game waits for, in place of the text under the title. */
  export let reconnecting: ReconnectingWords | undefined = undefined
  export let watching: boolean = false
  /** The vote is on its way. */
  export let isSending: boolean = false
  /** What the players say, by their id. */
  export let reactions: ReadonlyMap<string, ShownReaction> = new Map()

  const dispatch: EventDispatcher<{ info: null; leave: null; vote: boolean }> =
    createEventDispatcher<{ info: null; leave: null; vote: boolean }>()

  /** The pause after a vote, in seconds. */
  const PAUSE_SECONDS: number = 6

  $: players = gameData.players
  $: self = watching ? undefined : players.self
  $: colour = self?.membership === undefined ? "" : self.membership === "liberal" ? "blue" : "red"

  $: government = [
    players.all.find((player) => player.isPresident),
    players.all.find((player) => player.isChancellor),
  ].filter((player): player is Player => player !== undefined)
  // You are at the bottom
  $: voters = players.all.filter(
    (player) => player.id !== self?.id && !government.some(({ id }) => id === player.id),
  )
  $: perRow = voters.length > 3 ? 4 : 3

  let innerWidth: number = 0
  let innerHeight: number = 0
  let width: number = 0
  $: isWide = innerWidth >= 900 && innerWidth > innerHeight
  $: rows = 1 + Math.ceil(voters.length / perRow)
  $: size = Math.round(
    isWide
      ? // In the panel of a computer, the seals take what the rest leaves, up to what fits side by side
        Math.max(35, Math.min((innerHeight - 415 - rows * 30) / rows, 74, (width / perRow) * 0.74))
      : // On a phone, they are smaller on a short one, and with many players
        Math.max(47, Math.min(64, 64 - (780 - innerHeight) * 0.074)) - (voters.length > 4 ? 10 : 0),
  )

  /** The largest drawing, and its words. It gets smaller where there is less room. */
  $: reactionSizes =
    size < 60
      ? `--largest: ${isWide ? 53 : 56}px; --words: 13px`
      : `--largest: ${isWide ? 70 : 71}px; --words: ${isWide ? 16 : 15}px`

  $: isOpen = gameData.subStatus === "election_voting"
  $: sentVote = self?.vote()
  $: canVote = isOpen && self !== undefined && !self.isExecuted && sentVote === undefined

  // The ballot stays picked until the vote shows in the game, so a vote that failed can be sent again
  let picked: boolean | undefined
  $: if (!canVote) picked = undefined

  let says: ElectionWords
  $: says = electionWords({
    result: isOpen
      ? undefined
      : {
          hasSucceeded: hasElectionSucceeded(gameData.currentSession, players.alive().length),
          ja: players.all.filter((player) => player.vote() === true).length,
          nein: players.all.filter((player) => player.vote() === false).length,
          fails: gameData.electionTracker,
        },
    missing: playersToWaitFor(gameData).map((player) => nameInText(player.name)),
    canVote,
    vote: typeof sentVote === "boolean" ? sentVote : undefined,
    isExecuted: self?.isExecuted === true,
  })

  function characterOf(player: Player): Character | undefined {
    return player.self
      ? (player.assetReference as Character | undefined)
      : knownCharacter(player, players)
  }

  function colourOf(player: Player): "cream" | "blue" | "red" {
    const character: Character | undefined = characterOf(player)
    if (character === undefined) return "cream"
    return teamOf(character) === "liberal" ? "blue" : "red"
  }
</script>

<svelte:window bind:innerHeight bind:innerWidth />

<section
  aria-label="Election"
  bind:clientWidth={width}
  class="picking strip election {colour}"
  class:dotted={self?.membership === undefined}
  class:rows={rows > 2}
  style="--rows: 1; --per-row: {perRow}; {reactionSizes}"
>
  <header>
    <button
      aria-label="Game info"
      class="stamp {colour}"
      on:click={() => dispatch("info")}
      title="Game info"
      type="button"
    >
      <Icon name="info" />
    </button>
    <h2 class="banner sign {says.look}"><span class="ts">{says.title}</span></h2>
    <button
      aria-label={watching ? "Stop watching" : "Leave for now"}
      class="stamp {colour}"
      on:click={() => dispatch("leave")}
      title={watching ? "Stop watching" : "Leave for now"}
      type="button"
    >
      <Icon name="leave" />
    </button>
  </header>

  <div class="what">
    {#if reconnecting !== undefined}
      <p class="ts" role="status" use:fitWidth={reconnecting.who + reconnecting.rest}>
        <Icon name="spinner" size={17} /><b>{reconnecting.who}</b>{reconnecting.rest}
      </p>
    {:else}
      <p class="ts" role="status" use:fitWidth={says.text + (says.who ?? "")}>
        {says.text}{#if says.who !== undefined}{" "}<b>{says.who}</b>{/if}
      </p>
    {/if}
  </div>

  <!-- Safari doesn't call a list without bullets a list -->
  <ul aria-label="Government" class="government" role="list">
    {#each government as player (player.id)}
      <li>
        <Seat
          ballot={ballotFace(player.vote())}
          character={characterOf(player)}
          colour={colourOf(player)}
          isReconnecting={!player.isConnected}
          isSelf={player.id === self?.id}
          name={player.name}
          plate={player.isPresident ? "President" : "Chancellor"}
          reaction={reactions.get(player.id)}
          {size}
        />
      </li>
    {/each}
  </ul>
  <ul aria-label="Voters" class="voters" role="list">
    {#each voters as player (player.id)}
      <li>
        <Seat
          ballot={ballotFace(player.vote())}
          character={characterOf(player)}
          colour={colourOf(player)}
          isExecuted={player.isExecuted}
          isReconnecting={!player.isConnected}
          name={player.name}
          reaction={reactions.get(player.id)}
          {size}
        />
      </li>
    {/each}
  </ul>

  <div class="yours">
    {#if self !== undefined}
      <div class="you">
        <Seat
          ballot={ballotFace(sentVote)}
          character={characterOf(self)}
          colour={colourOf(self)}
          isExecuted={self.isExecuted}
          isSelf
          name={self.name}
          size={innerHeight < 600 ? 43 : 52}
        />
      </div>
    {/if}
    {#if canVote}
      <div aria-label="Your ballots" class="ballots" role="group">
        <Card
          button
          chosen={picked}
          disabled={isSending}
          kind="ballot-ja"
          on:click={() => (picked = true)}
          width="var(--ballot)"
        />
        <Card
          button
          chosen={picked === undefined ? undefined : !picked}
          disabled={isSending}
          kind="ballot-nein"
          on:click={() => (picked = false)}
          width="var(--ballot)"
        />
      </div>
      <button
        class="btn mint"
        class:busy={isSending}
        disabled={picked === undefined || isSending}
        on:click={() => picked !== undefined && dispatch("vote", picked)}
        type="button"
      >
        <span class="e">Vote</span>
      </button>
    {:else}
      {#if watching && isOpen}
        <p class="note watching ts"><Icon name="watch" />Watching</p>
      {:else}
        <p class="note ts" role="status">
          {says.note}{#if says.detail !== undefined}<small>{says.detail}</small>{/if}
        </p>
      {/if}
      {#if gameData.pendingTransition !== undefined}
        <CountDown
          classContainer="left"
          classNumber="seconds"
          from={PAUSE_SECONDS}
          isStill
          until={gameData.pendingTransition.at}
        />
      {/if}
    {/if}
  </div>
</section>

<style>
  /* --g goes from 0 on the shortest phones to 1px (see picking.css). --q: 1px on a phone 390 wide */
  .election.election {
    --q: calc(var(--W) / 390);
    --ballot: calc(92.4 * var(--q));
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-bottom: calc(1px + 5 * var(--g) + max(0px, var(--home) - 14px));
  }
  .election > header {
    align-self: stretch;
    justify-content: space-between;
    height: auto;
    padding: calc(12px + 10 * var(--g)) 8px 0;
  }
  .what {
    width: 100%;
    margin-top: calc(4px + 3 * var(--g));
  }
  .what > p {
    display: block;
    width: max-content;
    max-width: 100%;
    margin: 0 auto;
    font-size: calc(15px + 1.5 * var(--g));
    line-height: 20px;
    text-align: center;
  }
  .what b {
    font-weight: inherit;
    color: var(--amber);
  }
  .what :global(.i) {
    display: inline-block;
    margin-right: 7px;
    vertical-align: -3px;
  }

  ul {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    width: 100%;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .government {
    margin-top: calc(8px + 11 * var(--g));
  }
  .voters {
    gap: calc(5px + 6 * var(--g)) 0;
    margin-top: calc(8px + 6 * var(--g));
  }
  li {
    display: flex;
    justify-content: center;
    flex: 0 0 min(92% / var(--per-row), 104px);
    min-width: 0;
  }
  .government > li {
    flex-basis: min(42%, 122px);
  }
  .election :global(.seat > .name) {
    max-width: 116px;
    font-size: 14px;
    line-height: 17px;
  }
  /* The room above a coin, for a reaction */
  .election li {
    --above: calc(8px + 6 * var(--g));
  }
  .rows .voters > li {
    --above: calc(5px + 6 * var(--g));
  }
  .voters :global(.seat > .name) {
    max-width: calc(var(--W) * 0.225);
  }

  .yours {
    display: flex;
    align-items: center;
    gap: calc(8 * var(--q));
    box-sizing: border-box;
    width: 100%;
    height: calc(78px + 10 * var(--g));
    margin-top: calc(4px + 6 * var(--g));
    padding: 4px calc(4 * var(--q)) 0 0;
    border-top: 1.5px dotted rgba(191, 234, 240, 0.35);
  }
  .red > .yours {
    border-color: rgba(249, 217, 176, 0.35);
  }
  .dotted > .yours {
    border-color: rgba(205, 191, 152, 0.35);
  }
  .you {
    flex: none;
    width: calc(64 * var(--q));
  }
  .you :global(.seat > .name) {
    margin-top: 5px;
    font-size: 13px;
  }
  .ballots {
    display: flex;
    flex: none;
    gap: calc(8 * var(--q));
  }
  .yours > .btn {
    flex: 1;
    width: auto;
    min-width: 0;
    min-height: calc(64 * var(--q));
    padding: 0;
    font-size: calc(25 * var(--q));
  }
  .note {
    flex: 1;
    margin: 0 0 0 calc(12 * var(--q));
    font-size: min(16px, 16 * var(--q));
    line-height: 1.3;
    text-wrap: balance;
  }
  .note > small {
    display: block;
    margin-top: 2px;
    font-size: 0.875em;
    color: var(--amber);
    text-wrap: wrap;
    white-space: pre-line;
  }
  .watching {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
  }
  .yours > :global(.left) {
    position: relative;
    flex: none;
    box-sizing: border-box;
    width: 38px;
    height: 38px;
    margin-right: 12px;
    border: 2px solid var(--amber);
    border-radius: 50%;
    color: var(--amber);
  }
  .yours > :global(.left > .seconds) {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    font-size: 20px;
    line-height: 1;
  }

  /* A computer: in the panel on the right, over your role card */
  @media (min-width: 900px) and (orientation: landscape) {
    .election.election {
      justify-content: center;
      padding-bottom: 128px;
    }
    .election > header {
      justify-content: center;
      padding-top: 0;
    }
    li {
      flex-basis: calc(94% / var(--per-row));
    }
    .government > li {
      flex-basis: 38%;
    }
    .yours {
      margin-top: calc(4px + 10 * var(--g));
    }
  }
</style>
