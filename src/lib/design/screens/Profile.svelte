<script lang="ts">
  /**
   * My profile, over the home page: a window on a computer, and a page on a phone. The leaderboard and
   * the profiles of other players take its place, and the nickname is changed in another window over
   * it. What it does is in routes/(home)/profile.
   */
  import "$lib/design/new_look.css"
  import { type ComponentType, createEventDispatcher, type EventDispatcher, tick } from "svelte"

  import { isDesktop } from "$lib/design/desktop"
  import Leaderboard from "$lib/design/Leaderboard.svelte"
  import PlayerWindow from "$lib/design/PlayerWindow.svelte"
  import ProfileWindow from "$lib/design/ProfileWindow.svelte"
  import EditNickname from "$lib/design/screens/EditNickname.svelte"
  import FullPage from "$lib/design/screens/FullPage.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import { allGames, gamesIn, type PlayerRecord, type Stats } from "$lib/stats"
  import type { Wins } from "$lib/wins"

  export let name: string
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined
  export let areWinsLoading: boolean = false
  /** Whether they have games, finished or not. */
  export let hasGames: boolean = false
  /** Undefined while they load. */
  export let stats: Stats | "failed" | undefined
  /** What takes the place of My profile. */
  export let view: "leaderboard" | "player" | undefined = undefined
  /** The player whose profile is open, and their record: undefined while it loads. */
  export let playerId: string | undefined = undefined
  export let record: PlayerRecord | "failed" | undefined = undefined
  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  export let saveName: (nickname: string) => Promise<string>

  type Action = "history" | "leaderboard" | "create" | "retry" | "close"
  const dispatch: EventDispatcher<{
    choose: Action
    player: string
    back: null
    retryPlayer: null
  }> = createEventDispatcher<{ choose: Action; player: string; back: null; retryPlayer: null }>()

  let isEditing: boolean = false
  let contents: HTMLElement | undefined

  $: known = stats === "failed" ? undefined : stats
  $: player = view === "player" ? known?.players.find(({ id }) => id === playerId) : undefined
  $: isRanking = view === "leaderboard" && known !== undefined
  $: isNew = known !== undefined && gamesIn(allGames(known.record)) === 0
  /** My profile without its statistics. */
  $: isShort = isNew || stats === "failed"
  /** On a phone, the page waits a little for them (see page_transition.ts). */
  $: isLoading = player !== undefined ? record === undefined : stats === undefined || areWinsLoading
  $: label = player !== undefined ? "Player profile" : isRanking ? "Leaderboard" : "My profile"

  let frame: ComponentType
  $: frame = $isDesktop ? Over : FullPage
  $: windowProps = {
    canDismiss: !isEditing,
    label,
    width: isRanking ? 580 : isShort && player === undefined ? 460 : 1000,
  }

  // Each of them opens from its top, and is where it was left after going back to it
  const positions: Map<string, number> = new Map()
  $: step = player !== undefined ? `player ${player.id}` : label
  let shownStep: string | undefined
  $: if (step !== shownStep) changeStep(step)

  async function changeStep(next: string) {
    const from: HTMLElement | undefined = scroller()
    if (shownStep !== undefined && from !== undefined) positions.set(shownStep, from.scrollTop)
    shownStep = next
    await tick()
    const to: HTMLElement | undefined = scroller()
    if (to !== undefined && shownStep === next) to.scrollTop = positions.get(next) ?? 0
  }

  /** The page on a phone, and what is around the window on a computer. */
  function scroller(): HTMLElement | undefined {
    return contents?.closest<HTMLElement>(".page, .over-page") ?? undefined
  }

  function choose({ detail }: CustomEvent<Action | "editName">) {
    if (detail === "editName") isEditing = true
    else dispatch("choose", detail)
  }

  function open({ detail }: CustomEvent<string>) {
    dispatch("player", detail)
  }

  const close: () => void = () => dispatch("choose", "close")
  const back: () => void = () => dispatch("back")
</script>

<svelte:component this={frame} {...$isDesktop ? windowProps : {}} on:close={close}>
  <div
    bind:this={contents}
    class:whole-page={!$isDesktop}
    data-loading={isLoading && !$isDesktop ? "" : undefined}
    inert={isEditing}
  >
    {#if player !== undefined}
      <PlayerWindow
        isPage={!$isDesktop}
        on:back={back}
        on:close={close}
        on:retry={() => dispatch("retryPlayer")}
        {player}
        {record}
        takesFocus
      />
    {:else if known !== undefined && isRanking}
      <Leaderboard
        isPage={!$isDesktop}
        {name}
        on:back={back}
        on:close={close}
        on:player={open}
        stats={known}
        takesFocus
      />
    {:else}
      <ProfileWindow
        {areWinsLoading}
        {hasGames}
        isPage={!$isDesktop}
        {name}
        on:choose={choose}
        on:player={open}
        {stats}
        takesFocus
        {wins}
      />
    {/if}
  </div>
</svelte:component>
{#if isEditing}
  <EditNickname {name} on:close={() => (isEditing = false)} save={saveName} />
{/if}

<style>
  .whole-page {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    min-height: 100%;
  }
</style>
