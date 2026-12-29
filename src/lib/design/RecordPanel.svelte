<script lang="ts">
  /** How many games a player won and lost in each team, and their wins in a row. */
  import dove from "$lib/design/art/wins-dove.webp"
  import skull from "$lib/design/art/wins-skull.webp"
  import Seat from "$lib/design/Seat.svelte"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import { allGames, gamesIn, type PlayerRecord, type Score, winRate } from "$lib/stats"

  export let title: string
  /** Undefined while it loads. */
  export let record: PlayerRecord | undefined

  interface Row {
    name: string
    detail?: string
    icon?: string
    colour: "blue" | "red"
    score: Score | undefined
  }

  let rows: Row[]
  $: rows = [
    { name: "Liberal", icon: dove, colour: "blue", score: record?.liberal },
    {
      name: "Fascist",
      detail: "with Hitler",
      icon: skull,
      colour: "red",
      score: record?.fascist,
    },
    { name: "Hitler", colour: "red", score: record?.hitler },
  ]
  $: all = record && allGames(record)

  function scoreIn(score: Score): string {
    return gamesIn(score) === 0 ? "never yet" : `${score.won} won, ${score.lost} lost`
  }

  function rateOf(score: Score): string {
    const rate: number | undefined = winRate(score)
    return rate === undefined ? "–" : `${rate}%`
  }
</script>

<div>
  <h2 class="e ts">{title}<small>win rate</small></h2>
  <ul class="box panel record slim" role="list">
    {#each rows as { name, detail, icon, colour, score }}
      <li>
        <span class="mark">
          {#if icon !== undefined}<img alt="" src={icon} />{:else}
            <Seat character="hitler" colour="red" size={34} />
          {/if}
        </span>
        <span class="what"
          ><b>{name}</b>{#if detail !== undefined}<small>{detail}</small>{/if}</span
        >
        <span class="score"
          >{#if score !== undefined}{scoreIn(score)}{:else}<Shimmer />{/if}</span
        >
        <span class="rate"
          >{#if score !== undefined}{rateOf(score)}{:else}<Shimmer />{/if}</span
        >
        <span aria-hidden="true" class="bar {colour}"
          ><i style:width="{(score && winRate(score)) ?? 0}%" /></span
        >
      </li>
    {/each}
    <li class="all">
      <span class="what"><b>All games</b></span>
      <span class="score"
        >{#if all !== undefined}{scoreIn(all)}{:else}<Shimmer />{/if}</span
      >
      <span class="rate"
        >{#if all !== undefined}{rateOf(all)}{:else}<Shimmer />{/if}</span
      >
    </li>
  </ul>
</div>
<div class="streaks">
  <p class="panel slim">
    <b
      >{#if record !== undefined}{record.streak}{:else}<Shimmer />{/if}</b
    >
    <span>{record?.streak === 1 ? "win" : "wins"} in a row now</span>
  </p>
  <p class="panel slim">
    <b
      >{#if record !== undefined}{record.bestStreak}{:else}<Shimmer />{/if}</b
    >
    <span>in a row at best</span>
  </p>
</div>

<style>
  ul {
    margin: 0;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-columns: 34px minmax(0, 1fr) auto 63px;
    align-items: center;
    gap: 9px 10px;
    padding: 12px 0 13px;
  }
  li + li {
    border-top: 2px dotted rgba(205, 191, 152, 0.28);
  }
  .mark {
    display: grid;
    place-items: center;
  }
  .mark > img {
    width: auto;
    height: 27px;
  }
  .what {
    display: grid;
    line-height: 1.15;
  }
  b {
    font-size: 19px;
    font-weight: inherit;
  }
  .score {
    color: var(--sand);
    font-size: 16px;
    white-space: nowrap;
  }
  .bar {
    grid-column: 1 / -1;
  }
  .bar.blue > i {
    background: #4fc1d8;
  }
  .bar.red > i {
    background: #f0593f;
  }
  .all {
    grid-template-columns: minmax(0, 1fr) auto 63px;
    padding-block: 14px;
  }
  .streaks {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 14px;
  }
  .streaks > p {
    display: grid;
    justify-items: center;
    gap: 3px;
    padding: 13px 8px 12px;
    text-align: center;
    font-size: 16px;
  }
  .streaks b {
    color: var(--amber);
    font-size: 32px;
    line-height: 1;
  }
  /* the smallest phones */
  @media (max-width: 359px) {
    li {
      grid-template-columns: 30px minmax(0, 1fr) auto 52px;
      column-gap: 6px;
    }
    .all {
      grid-template-columns: minmax(0, 1fr) auto 52px;
    }
    b {
      font-size: 17px;
    }
    .score {
      font-size: 13.5px;
    }
    .record .rate.rate {
      font-size: 19px;
    }
    .streaks > p {
      padding-inline: 2px;
      font-size: 14px;
    }
  }
</style>
