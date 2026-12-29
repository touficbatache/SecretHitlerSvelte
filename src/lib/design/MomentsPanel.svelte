<script lang="ts">
  /** What happens once in a while in a game: won as Hitler elected, executed Hitler, executed. */
  import Seat from "$lib/design/Seat.svelte"
  import Shimmer from "$lib/design/Shimmer.svelte"
  import type { PlayerRecord } from "$lib/stats"

  /** Undefined while it loads. */
  export let record: PlayerRecord | undefined
  /** The player who looks. */
  export let isSelf: boolean = true

  $: who = isSelf ? "you" : "they"
  $: elected = record?.electedAsHitler
  $: executedHitler = record?.executedHitler
  $: executed = record?.timesExecuted

  const times: (count: number | undefined) => string = (count) => (count === 1 ? "time" : "times")
</script>

<div>
  <h2 class="e ts">Best moments</h2>
  <ul class="box moments panel slim" role="list">
    <li class:zero={elected === 0}>
      <Seat character="hitler" colour="red" plate="Chancellor" size={58} />
      <b
        >{#if elected !== undefined}{elected}{:else}<Shimmer />{/if}</b
      >
      <span>{elected === 1 ? "win" : "wins"} by election as Hitler</span>
    </li>
    <li class:zero={executedHitler === 0}>
      <span aria-hidden="true" class="clash">
        <Seat size={46} />
        {#if isSelf}<span class="gold tag you">YOU</span>{/if}
        <svg class="pow" height="35" viewBox="0 0 48 48" width="35">
          <path
            d="M44.3 28.1L35.3 30.4L39.6 40.9L29.4 35.8L26.4 44.6L21.4 36.7L12.7 44.0L14.4 32.8L5.2 32.6L11.1 25.5L1.5 19.4L12.7 17.6L10.0 8.7L18.6 12.2L21.4 1.1L26.6 11.3L34.2 6.0L33.6 15.2L44.9 14.4L36.9 22.5Z"
            fill="#fff3cf"
            stroke="#1c1a18"
            stroke-linejoin="round"
            stroke-width="2"
          />
          <path
            d="M38.6 27.0L31.8 28.4L35.2 36.2L27.7 32.2L25.7 38.8L22.2 32.8L15.9 38.4L17.4 30.1L10.5 30.2L15.1 25.0L7.8 20.7L16.2 19.6L14.0 13.1L20.3 15.8L22.1 7.6L25.8 15.2L31.3 11.1L30.6 17.9L39.0 17.1L32.9 23.0Z"
            fill="#f0593f"
          />
          <path
            d="M32.4 25.7L28.4 26.5L30.4 31.0L26.1 28.5L25.0 32.5L23.0 28.9L19.3 32.3L20.3 27.4L16.2 27.6L19.0 24.6L14.7 22.1L19.6 21.5L18.2 17.7L21.9 19.5L22.9 14.6L25.0 19.1L28.2 16.6L27.7 20.6L32.6 20.1L29.0 23.4Z"
            fill="#ffc64d"
          />
        </svg>
        <Seat character="hitler" colour="red" size={46} />
        <span class="gone red tag">EXECUTED</span>
      </span>
      <b
        >{#if executedHitler !== undefined}{executedHitler}{:else}<Shimmer />{/if}</b
      >
      <span>{times(executedHitler)} {who} executed Hitler</span>
    </li>
    <li class:zero={executed === 0}>
      <Seat isExecuted size={58} />
      <b
        >{#if executed !== undefined}{executed}{:else}<Shimmer />{/if}</b
      >
      <span>{times(executed)} {who} were executed</span>
    </li>
  </ul>
</div>

<style>
  .panel.box.moments {
    grid-template-columns: minmax(0, 1fr) 118px minmax(0, 1fr);
    margin: 0;
    padding: 20px 12px 18px;
    list-style: none;
  }
  li {
    display: grid;
    grid-template-rows: 74px 30px 1fr;
    gap: 5px;
    place-items: start center;
    min-width: 0;
    padding: 0 5px;
    text-align: center;
    font-size: 15px;
    line-height: 1.22;
  }
  li + li {
    border-left: 2px dotted rgba(205, 191, 152, 0.28);
  }
  b {
    color: var(--amber);
    font-size: 29px;
    font-weight: inherit;
    line-height: 1;
  }
  .zero {
    opacity: 0.6;
  }
  .clash {
    position: relative;
    display: flex;
    align-self: center;
    margin-top: -2px;
  }
  .clash > :global(.seat:first-child) {
    transform: rotate(12deg) translateX(-2px);
  }
  .clash > :global(.seat:not(:first-child)) {
    transform: rotate(20deg) translate(4px, 1px);
  }
  .clash > .tag {
    position: absolute;
    z-index: 3;
    top: 38px;
    min-width: 0;
    height: 18px;
    padding: 0;
    transform: translateX(-50%);
  }
  .clash > .you {
    left: 18px;
    width: 38px;
  }
  .clash > .gone {
    left: 71px;
    width: 63px;
    font-size: 9.4px;
  }
  .pow {
    position: absolute;
    z-index: 2;
    left: 50%;
    top: 50%;
    transform: translate(-46%, -88%);
    filter: drop-shadow(0 2px 2px rgba(0, 0, 0, 0.5));
  }
  @media (max-width: 359px) {
    .panel.box.moments {
      padding-inline: 8px;
    }
    li {
      padding-inline: 2px;
      font-size: 13.5px;
    }
  }
</style>
