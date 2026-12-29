<script lang="ts">
  /** The reactions, held still in the middle of their movement until someone plays them. */
  import { onDestroy } from "svelte"

  import Variant from "$lib/design/gallery/Variant.svelte"
  import ReactButton from "$lib/design/ReactButton.svelte"
  import Reaction from "$lib/design/Reaction.svelte"
  import Seat from "$lib/design/Seat.svelte"
  import { REACTION_MS, type ReactionName, REACTIONS, type ShownReaction } from "$lib/reactions"

  const STILL_AT_MS: number = 1100

  let isPlaying: boolean = false
  let round: number = 0
  let timer: ReturnType<typeof setTimeout>

  function play() {
    clearTimeout(timer)
    round++
    isPlaying = true
    timer = setTimeout(() => (isPlaying = false), REACTION_MS)
  }

  const reactionIn: (round: number, isPlaying: boolean, name: ReactionName) => ShownReaction = (
    round,
    isPlaying,
    name,
  ) => ({
    // Another number for each round, and for the still one after it: a new movement
    id: round * 2 + Number(isPlaying),
    playerId: name,
    name,
    since: performance.now() - (isPlaying ? 0 : STILL_AT_MS),
    lane: "left",
  })
  $: show = (name: ReactionName) => reactionIn(round, isPlaying, name)

  onDestroy(() => clearTimeout(timer))
</script>

<Variant isWide name="the 8 reactions, in the place of a coin">
  <div class="seats" class:still={!isPlaying}>
    {#each REACTIONS as { name } (name)}
      <Seat name="phishman" plate="President" reaction={show(name)} size={62} />
    {/each}
  </div>
</Variant>
<Variant isWide name="at the top of a phone, where the name comes first">
  <div class="seats first" class:still={!isPlaying}>
    <Seat isNameFirst name="phishman" reaction={show("not-me")} />
    <Seat isNameFirst name="sambankman" reaction={show("no-choice")} />
    <Seat isNameFirst name="seif" reaction={show("hmm")} />
  </div>
</Variant>
<Variant name="between the boards, when the players aren't on the screen">
  <div class="between" class:still={!isPlaying}>
    {#key show("liar").id}
      <Reaction place="boards" reaction={show("liar")} who="loyloiloy" />
    {/key}
  </div>
</Variant>
<Variant name="your own, above the button, which waits for its end">
  <div class="own" class:still={!isPlaying}>
    <ReactButton allowed="all" own={show("trust-me")} />
  </div>
</Variant>
<button class="btn dark small" on:click={play} type="button"><span class="e">Play</span></button>

<style>
  .still :global(*) {
    animation-play-state: paused !important;
  }
  .seats {
    --words: 15px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 34px 46px;
    padding-top: 18px;
  }
  .first {
    --drawing: 68px;
    --words: 14px;
    --height: 103px;
    gap: 34px 24px;
    padding: 8px 0 24px;
  }
  .between {
    --drawing: 58px;
    --words: 14px;
    position: relative;
    left: 50%;
    height: 72px;
  }
  .own {
    --mine-right: 26px;
    --mine-bottom: 52px;
    position: relative;
    width: 130px;
    height: 186px;
  }
</style>
