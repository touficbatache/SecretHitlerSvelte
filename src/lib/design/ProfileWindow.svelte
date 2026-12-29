<script lang="ts">
  /**
   * My profile: the player's nickname, which they can change, their wins, the way to their games, and
   * their statistics.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import "$lib/design/stats.css"
  import AccountFrame from "$lib/design/AccountFrame.svelte"
  import GamesPlayed from "$lib/design/GamesPlayed.svelte"
  import MomentsPanel from "$lib/design/MomentsPanel.svelte"
  import NicknameBox from "$lib/design/NicknameBox.svelte"
  import PersonRow from "$lib/design/PersonRow.svelte"
  import RecordPanel from "$lib/design/RecordPanel.svelte"
  import WinsBanners from "$lib/design/WinsBanners.svelte"
  import {
    allGames,
    type Companion,
    counted,
    ENOUGH_GAMES,
    favouritesOf,
    gamesIn,
    type Stats,
  } from "$lib/stats"
  import type { Wins } from "$lib/wins"

  export let isPage: boolean = false
  export let name: string
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined
  export let areWinsLoading: boolean = false
  /** Whether they have a game that isn't finished: the way to it is the game history. */
  export let hasGames: boolean = false
  /** Undefined while they load. */
  export let stats: Stats | "failed" | undefined
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  type Action = "editName" | "history" | "leaderboard" | "create" | "retry" | "close"
  const dispatch: EventDispatcher<{ choose: Action; player: string }> = createEventDispatcher<{
    choose: Action
    player: string
  }>()

  $: known = stats === "failed" ? undefined : stats
  $: isNew = known !== undefined && gamesIn(allGames(known.record)) === 0

  interface Favourite {
    title: string
    player: Companion | undefined
    text: string
  }

  let favourites: Favourite[]
  $: favourites = known === undefined ? [] : favouritesFrom(known)

  function favouritesFrom({ players }: Stats): Favourite[] {
    const { mostPlayed, teammate, opponent } = favouritesOf(players)
    return [
      {
        title: "Most played with",
        player: mostPlayed,
        text: `${counted(mostPlayed ? gamesIn(mostPlayed.theirs) : 0, "game")} together`,
      },
      {
        title: "Best teammate",
        player: teammate,
        text: teammate
          ? `${counted(teammate.together.won, "win")} in ${gamesIn(
              teammate.together,
            )} games as a team`
          : `After ${ENOUGH_GAMES} games on the same team`,
      },
      {
        title: "Toughest opponent",
        player: opponent,
        text: opponent
          ? `beat you ${counted(opponent.against.lost, "time")} out of ${gamesIn(opponent.against)}`
          : `After ${ENOUGH_GAMES} games against each other`,
      },
    ]
  }
</script>

<AccountFrame
  {isPage}
  isWide={!isNew && stats !== "failed"}
  on:close={() => dispatch("choose", "close")}
  {takesFocus}
  title="My profile"
>
  <div class="stats">
    <NicknameBox {name} on:click={() => dispatch("choose", "editName")} />
    <WinsBanners isLoading={areWinsLoading} {wins} />
    {#if !isNew && stats !== "failed"}
      <GamesPlayed count={known && gamesIn(allGames(known.record))} />
    {/if}
    {#if isNew}
      <p class="lead ts">Your wins, losses and best moments show up here after your first game.</p>
      <button class="btn" on:click={() => dispatch("choose", "create")} type="button">
        <span class="e">Create game</span>
      </button>
    {/if}
    {#if !isNew || hasGames}
      <button class="btn dark thin" on:click={() => dispatch("choose", "history")} type="button">
        <span class="e">Show game history</span>
      </button>
    {/if}
    {#if !isNew}
      {#if stats === "failed"}
        <div class="failed" role="alert">
          <p class="lead ts">Couldn't load your statistics.</p>
          <button class="btn dark thin" on:click={() => dispatch("choose", "retry")} type="button">
            <span class="e">Try again</span>
          </button>
        </div>
      {:else}
        <RecordPanel record={known?.record} title="Your record" />
      {/if}
    {/if}
  </div>
  {#if !isNew && stats !== "failed"}
    <div class="stats">
      <MomentsPanel record={known?.record} />
      {#if favourites.length > 0}
        <div>
          <h2 class="e ts">Who you play with</h2>
          <ul class="panel people slim" role="list">
            {#each favourites as { title, player, text }}
              <li>
                <PersonRow
                  name={player?.name}
                  on:click={() => player && dispatch("player", player.id)}
                  {text}
                  {title}
                />
              </li>
            {/each}
          </ul>
          <button
            class="btn more thin"
            on:click={() => dispatch("choose", "leaderboard")}
            type="button"
          >
            <span class="e">Show leaderboard</span>
          </button>
        </div>
      {/if}
    </div>
  {/if}
</AccountFrame>

<style>
  .lead {
    padding: 0 6px;
    font-size: 17px;
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }
  .failed {
    display: grid;
    gap: 14px;
  }
  .more {
    width: 100%;
    margin-top: 16px;
  }
</style>
