<script lang="ts">
  /** Each movement with a button to see it again. */
  import { onDestroy, tick } from "svelte"
  import { backInOut } from "svelte/easing"
  import { scale } from "svelte/transition"

  import Board from "$lib/design/Board.svelte"
  import type { CardKind } from "$lib/design/Card.svelte"
  import Countdown from "$lib/design/Countdown.svelte"
  import Variant from "$lib/design/gallery/Variant.svelte"
  import Message from "$lib/design/Message.svelte"
  import { deal, discard, flyToBoard, putBack, sweep } from "$lib/design/moves"
  import Pile from "$lib/design/Pile.svelte"
  import RulesDrawing from "$lib/design/screens/RulesDrawing.svelte"
  import Tracker from "$lib/design/Tracker.svelte"
  import TurningCard from "$lib/design/TurningCard.svelte"
  import Window from "$lib/design/Window.svelte"

  const HAND: CardKind[] = ["policy-fascist", "policy-liberal", "policy-fascist"]

  // These play again when their number changes
  let messageRound: number = 0
  let introRound: number = 0
  let countRound: number = 0
  let policies: number = 2
  let fails: 0 | 1 | 2 | 3 = 1

  let isWindowOpen: boolean = true
  let isOpen: boolean = true

  let isDealing: boolean = false
  let drawPile: HTMLElement
  const dealt: HTMLElement[] = []

  let isDiscarding: boolean = false
  let isDiscarded: boolean = false
  let discardPile: HTMLElement
  let discarded: HTMLElement | undefined

  let count: number = 3
  let ticker: ReturnType<typeof setInterval> | undefined
  onDestroy(() => clearInterval(ticker))

  function nextFail() {
    fails = ((fails + 1) % 4) as 0 | 1 | 2 | 3
  }

  async function dealAgain() {
    isDealing = true
    await deal(dealt, drawPile.querySelector(".pile") as HTMLElement)
    isDealing = false
  }

  async function discardAgain() {
    if (isDiscarded) {
      isDiscarded = false
      return
    }
    await tick()
    if (discarded === undefined) return
    isDiscarding = true
    await discard(discarded, discardPile.querySelector(".pile") as HTMLElement)
    isDiscarded = true
    isDiscarding = false
  }

  let enactScene: HTMLElement
  let enacted: HTMLElement | undefined
  let isEnacting: boolean = false
  let isEnacted: boolean = false

  async function enactAgain() {
    if (isEnacted || enacted === undefined) {
      isEnacted = false
      return
    }
    isEnacting = true
    const flight: Promise<void> = flyToBoard(
      enacted,
      enactScene.querySelector("[data-board]") as HTMLElement,
      "liberal",
    )
    enacted.style.visibility = "hidden"
    await flight
    isEnacted = true
    isEnacting = false
    await tick()
    sweep()
  }

  let isReturning: boolean = false
  let areBack: boolean = false
  let peekPile: HTMLElement
  let peeked: (HTMLElement | undefined)[] = []

  async function putBackAgain() {
    if (areBack) {
      areBack = false
      return
    }
    isReturning = true
    await putBack(
      peeked.filter((card): card is HTMLElement => !!card),
      peekPile.querySelector(".pile") as HTMLElement,
    )
    areBack = true
    isReturning = false
  }

  function countAgain() {
    clearInterval(ticker)
    count = 3
    countRound++
    ticker = setInterval(() => {
      count--
      if (count === 1) clearInterval(ticker)
    }, 1000)
  }
</script>

<Variant name="window pops in">
  <div class="scene">
    {#if isWindowOpen}
      <div transition:scale={{ duration: 200, easing: backInOut, start: 0.9 }}>
        <Window canClose={false} title="Menu"><p class="hello">Hello</p></Window>
      </div>
    {/if}
  </div>
  <button class="btn dark small" on:click={() => (isWindowOpen = !isWindowOpen)}
    ><span class="e">Play</span></button
  >
</Variant>

<Variant name="cards are dealt from the pile">
  <div class="scene table">
    <div class="hand">
      {#each HAND as kind, index}
        <TurningCard bind:element={dealt[index]} {kind} width="66px" />
      {/each}
    </div>
    <div bind:this={drawPile}><Pile count={8} name="Draw" width="40px" /></div>
  </div>
  <button class="btn dark small" disabled={isDealing} on:click={dealAgain}>
    <span class="e">Play</span>
  </button>
</Variant>

<Variant name="card turns over">
  <div class="scene"><TurningCard {isOpen} kind="member-liberal" width="108px" /></div>
  <button class="btn dark small" on:click={() => (isOpen = !isOpen)}>
    <span class="e">Play</span>
  </button>
</Variant>

<Variant name="discarded card flies to its pile">
  <div class="scene table">
    <div class="hand">
      {#if !isDiscarded}
        <TurningCard bind:element={discarded} kind="policy-fascist" width="66px" />
      {/if}
    </div>
    <div bind:this={discardPile} class="right">
      <Pile count={isDiscarded ? 4 : 3} name="Discard" width="40px" />
    </div>
  </div>
  <button class="btn dark small" disabled={isDiscarding} on:click={discardAgain}>
    <span class="e">{isDiscarded ? "Put it back" : "Play"}</span>
  </button>
</Variant>

<Variant name="enacted card flies to its board">
  <div bind:this={enactScene} class="scene table">
    <Board isLanded isNew={isEnacted} policies={isEnacted ? 3 : 2} team="liberal" />
    <div class="hand">
      {#if !isEnacted}
        <TurningCard bind:element={enacted} kind="policy-back" width="66px" />
      {/if}
    </div>
  </div>
  <button class="btn dark small" disabled={isEnacting} on:click={enactAgain}>
    <span class="e">{isEnacted ? "Take it back" : "Play"}</span>
  </button>
</Variant>

<Variant name="cards go back to the pile">
  <div class="scene table">
    <div class="hand">
      {#if !areBack}
        {#each HAND as kind, index}
          <TurningCard bind:element={peeked[index]} {kind} width="66px" />
        {/each}
      {/if}
    </div>
    <div bind:this={peekPile}><Pile count={areBack ? 8 : 5} name="Draw" width="40px" /></div>
  </div>
  <button class="btn dark small" disabled={isReturning} on:click={putBackAgain}>
    <span class="e">{areBack ? "Take them" : "Play"}</span>
  </button>
</Variant>

<Variant name="new policy drops onto the board">
  <div class="scene"><Board isNew {policies} team="liberal" /></div>
  <button class="btn dark small" on:click={() => (policies = (policies % 5) + 1)}>
    <span class="e">Play</span>
  </button>
</Variant>

<Variant name="election token moves, and its coin comes, turns red and goes">
  <div class="scene"><Tracker {fails} /></div>
  <button class="btn dark small" on:click={nextFail}><span class="e">Play</span></button>
</Variant>

<Variant name="countdown number changes">
  <div class="scene">
    {#key countRound}<Countdown isLarge seconds={count} />{/key}
  </div>
  <button class="btn dark small" on:click={countAgain}><span class="e">Play</span></button>
</Variant>

<Variant name="message slides in">
  <div class="scene">
    {#key messageRound}
      <Message policy="liberal">After 3 failed governments, a liberal policy was enacted</Message>
    {/key}
  </div>
  <button class="btn dark small" on:click={() => messageRound++}><span class="e">Play</span></button
  >
</Variant>

<Variant name="the drawings of the intro come in the order they are read">
  <div class="scene">
    {#key introRound}<RulesDrawing comesIn name="legislation" />{/key}
  </div>
  <button class="btn dark small" on:click={() => introRound++}><span class="e">Play</span></button>
</Variant>

<Variant name="Hitler warning glows">
  <div class="low scene">
    <p class="alert"><span>Fascists win if Hitler is elected Chancellor</span></p>
  </div>
</Variant>

<Variant name="off for people who reduce motion">
  <p class="low scene">
    With “Reduce motion” on, in the device's settings, all of this is there at once, without moving.
  </p>
</Variant>

<style>
  .scene {
    display: grid;
    place-content: center;
    grid-template-columns: minmax(0, max-content);
    width: 270px;
    max-width: 100%;
    min-height: 196px;
  }

  .scene :global(:is(.window, .board, .tracker, .alert, .message)),
  .scene :global(.open) {
    width: 270px;
    max-width: 100%;
  }

  .table {
    grid-template-columns: 100%;
    align-content: space-between;
    gap: 22px;
  }

  .hand {
    display: flex;
    justify-content: center;
    gap: 12px;
    min-height: 102px;
  }

  .table > :last-child {
    justify-self: start;
    padding-left: 12px;
  }

  .table > .right {
    justify-self: end;
    padding: 0 12px 0 0;
  }

  .hello {
    margin-top: 14px;
    text-align: center;
  }

  .low {
    min-height: 0;
  }

  p.low {
    color: var(--mute);
    font-size: 14px;
    text-align: center;
  }
</style>
