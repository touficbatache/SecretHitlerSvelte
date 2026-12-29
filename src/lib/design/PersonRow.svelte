<script lang="ts">
  /** A player in a list, who opens when tapped: in the leaderboard, or among those you play with. */
  import Seat from "$lib/design/Seat.svelte"

  export let name: string | undefined = undefined
  /** What is over their name. */
  export let title: string | undefined = undefined
  export let text: string
  /** Their place in the leaderboard, with their win rate. */
  export let rank: number | undefined = undefined
  export let rate: string | undefined = undefined
  /** The player who looks. */
  export let isSelf: boolean = false
  /** On a computer, the name and the text are on one line. */
  export let isOneLine: boolean = false
</script>

<svelte:element
  this={name === undefined || isSelf ? "div" : "button"}
  class="person"
  class:one-line={isOneLine}
  class:self={isSelf}
  class:unknown={name === undefined}
  on:click
  role={name === undefined || isSelf ? undefined : "button"}
  type={name === undefined || isSelf ? undefined : "button"}
>
  {#if rank !== undefined}<span class="e rank">{rank}</span>{/if}
  <Seat size={46} />
  <span class="who">
    {#if title !== undefined}<small>{title}</small>{/if}
    {#if name !== undefined}<b
        ><bdi>{name}</bdi>{#if isSelf}<small>you</small>{/if}</b
      >{/if}
    <span>{text}</span>
  </span>
  {#if rate !== undefined}<span class="rate">{rate}</span>{/if}
  {#if title !== undefined && name !== undefined}
    <svg aria-hidden="true" height="17" viewBox="0 0 10 17" width="10">
      <path
        d="M1.6 1.6 8.2 8.5 1.6 15.4"
        fill="none"
        stroke="currentColor"
        stroke-linecap="round"
        stroke-linejoin="round"
        stroke-width="2.6"
      />
    </svg>
  {/if}
</svelte:element>

<style>
  .person {
    box-sizing: border-box;
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
    padding: 10px 9px;
    border: 0;
    border-radius: 4px;
    background: none;
    text-align: left;
    font: inherit;
    color: inherit;
  }
  button.person {
    cursor: pointer;
    -webkit-tap-highlight-color: transparent;
    touch-action: manipulation;
  }
  button.person:focus-visible {
    outline: 3px solid var(--focus);
    outline-offset: -3px;
  }
  @media (hover: hover) {
    button.person:hover {
      background: rgba(0, 0, 0, 0.25);
    }
  }
  .who {
    flex: 1 1 0%;
    display: grid;
    gap: 1px;
    min-width: 0;
    font-size: 16px;
    line-height: 1.25;
  }
  .who > b {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 20px;
    font-weight: inherit;
    line-height: 1.2;
  }
  .who > span {
    color: var(--sand);
  }
  .who small {
    font-size: 15px;
  }
  .who b small {
    margin-left: 8px;
  }
  svg {
    flex: none;
    color: var(--sand);
  }
  .unknown {
    opacity: 0.75;
  }
  .rank {
    flex: none;
    min-width: 22px;
    color: var(--amber);
    font-size: 26px;
    font-variant-numeric: lining-nums;
    text-align: center;
  }
  .self {
    background: rgba(240, 207, 134, 0.17);
  }
</style>
