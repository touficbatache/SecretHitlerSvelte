<script lang="ts">
  /** What a player sees when the President executes them. Then they can only watch the game. */
  import "$lib/design/new_look.css"
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Overlay from "$lib/components/Overlay.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import { fitWidth } from "$lib/fit_width"

  export let name: string

  const dispatch: EventDispatcher<{ close: null; leave: null }> = createEventDispatcher<{
    close: null
    leave: null
  }>()

  let innerWidth: number = 0
  let innerHeight: number = 0
  // 176px in the mockup, 844px high. What is under it needs its room on a small phone
  $: size = Math.round(
    Math.min(200, innerWidth * 0.45, Math.max(96, 110 + (innerHeight - 568) * 0.239)),
  )
</script>

<svelte:window bind:innerHeight bind:innerWidth />

<Overlay classes="new-look absolute inset-0" windowClasses="absolute inset-0">
  <div class="quilt executed">
    <div class="news">
      <h1 class="e ts">You were executed</h1>
      <!-- An unknown head: the others don't know who it was -->
      <div class="medal"><Seat isExecuted {size} /></div>
      <p class="who ts" dir="auto" use:fitWidth={name}>{name}</p>
      <div class="why ts">
        <p>You were not Hitler, so the game goes on.</p>
        <p>Other players still don't know if you're a liberal or a fascist.</p>
        <p>Your role stays secret until the end.</p>
      </div>
    </div>
    <div class="strip dotted">
      <h2 class="e ts">You can still watch</h2>
      <p class="ts">You can't talk, vote or be elected until the end of the game.</p>
      <div class="acts">
        <button class="btn dark" on:click={() => dispatch("leave")} type="button">
          <span class="e">Leave</span>
        </button>
        <button class="btn" on:click={() => dispatch("close")} type="button">
          <span class="e">Keep watching</span>
        </button>
      </div>
    </div>
  </div>
</Overlay>

<style>
  /* --k goes from 0 on the shortest phones to 1px on a normal one */
  .executed {
    --k: clamp(0px, (100vh - 553px) * 0.00344, 1px);
    display: flex;
    flex-direction: column;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    overflow: hidden auto;
    text-align: center;
  }
  @supports (height: 100dvh) {
    .executed {
      --k: clamp(0px, (100dvh - 553px) * 0.00344, 1px);
    }
  }
  h1,
  h2,
  p {
    margin: 0;
    font-weight: inherit;
  }
  .news {
    flex: 1 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
    box-sizing: border-box;
    padding: calc(18px + 40 * var(--k) + env(safe-area-inset-top, 0px)) 20px 14px;
    background: radial-gradient(circle at 50% 46%, rgba(200, 40, 20, 0.3), transparent 62%),
      rgba(0, 0, 0, 0.35);
  }
  h1 {
    color: var(--amber);
    font-size: min(33px, 8.6vw);
    line-height: 1.15;
  }
  .medal {
    margin-top: calc(16px + 38 * var(--k));
  }
  .who {
    margin-top: calc(10px + 14 * var(--k));
    max-width: 100%;
    font-size: calc(21px + 4 * var(--k));
    line-height: 1.15;
    white-space: nowrap;
  }
  .why {
    display: grid;
    gap: calc(6px + 5 * var(--k));
    margin-top: calc(8px + 15 * var(--k));
    max-width: 380px;
    color: #cdbf98;
    font-size: min(14.5px + 2 * var(--k), 4.2vw);
    line-height: 1.2;
    text-wrap: balance;
  }
  .executed > .strip {
    flex: none;
    padding: calc(18px + 8 * var(--k)) max(20px, 50% - 190px)
      calc(18px + 26 * var(--k) + max(0px, env(safe-area-inset-bottom, 0px) - 16px));
  }
  h2 {
    color: var(--amber);
    font-size: calc(23px + 4 * var(--k));
    line-height: 1.15;
  }
  .strip > p {
    margin: 4px auto 0;
    max-width: 290px;
    font-size: calc(14.5px + 2 * var(--k));
    line-height: 1.15;
    text-wrap: balance;
  }
  .acts {
    display: flex;
    gap: 10px;
    margin-top: calc(14px + 22 * var(--k));
  }
  .acts > .btn {
    flex: 1 1 0;
    width: auto;
    min-width: 0;
    min-height: calc(50px + 8 * var(--k));
    padding: 0 6px;
    font-size: min(21.5px, 5.6vw);
    white-space: nowrap;
  }
</style>
