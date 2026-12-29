<script lang="ts">
  /** The players somebody has played with, themselves included, by how often they win. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import "$lib/design/stats.css"
  import AccountFrame from "$lib/design/AccountFrame.svelte"
  import PersonRow from "$lib/design/PersonRow.svelte"
  import { ENOUGH_GAMES, rankingOf, scoreText, type Stats, winRate } from "$lib/stats"

  export let isPage: boolean = false
  /** Of the player who looks. */
  export let name: string
  export let stats: Stats
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  const dispatch: EventDispatcher<{ back: null; close: null; player: string }> =
    createEventDispatcher<{ back: null; close: null; player: string }>()

  $: ranking = rankingOf(stats, name)

  function open(id: string | undefined) {
    if (id !== undefined) dispatch("player", id)
  }
</script>

<AccountFrame hasBack {isPage} on:back on:close {takesFocus} title="Leaderboard">
  <div class="stats">
    <p class="lead ts">
      Everyone you've played with, by how often they win in your games together.
    </p>
    {#if ranking.ranked.length > 0}
      <ol class="panel people slim" role="list">
        {#each ranking.ranked as { id, name, score }, index}
          <li>
            <PersonRow
              isOneLine
              isSelf={id === undefined}
              {name}
              on:click={() => open(id)}
              rank={index + 1}
              rate="{winRate(score)}%"
              text={scoreText(score)}
            />
          </li>
        {/each}
      </ol>
    {/if}
    {#if ranking.others.length > 0}
      <div class="few">
        <h2 class="e ts">Not enough games yet</h2>
        <p class="lead ts">They join the list after {ENOUGH_GAMES} games with you.</p>
      </div>
      <ul class="panel people slim" role="list">
        {#each ranking.others as { id, name, score }}
          <li>
            <PersonRow isOneLine {name} on:click={() => open(id)} text={scoreText(score)} />
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</AccountFrame>

<style>
  .lead {
    padding: 0 6px;
    font-size: 17px;
    line-height: 1.35;
    text-align: center;
    text-wrap: balance;
  }
  .few > h2 {
    justify-content: center;
    margin: 6px 4px 8px;
  }
</style>
