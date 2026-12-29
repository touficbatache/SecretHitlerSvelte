<script lang="ts">
  import { getContext, onDestroy } from "svelte"
  import type { Writable } from "svelte/store"
  import { fade } from "svelte/transition"

  import { serverNow } from "$lib/clock"
  import CountDown from "$lib/components/CountDown.svelte"
  import IntroStep1 from "$lib/components/intro/IntroStep1.svelte"
  import IntroStep2 from "$lib/components/intro/IntroStep2.svelte"
  import IntroStep3 from "$lib/components/intro/IntroStep3.svelte"
  import IntroStep4 from "$lib/components/intro/IntroStep4.svelte"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import RoleHeader from "$lib/components/RoleHeader.svelte"
  import type { GameData } from "$lib/game_data"
  import { introMoment, LONG_INTRO, SHORT_INTRO } from "$lib/intro"
  import { usesNewLook } from "$lib/new_look"
  import type { PlayerMembership } from "$lib/player"
  import { fascistsForIntro } from "$lib/teams"

  const isNewLook: boolean = usesNewLook()

  const gameData: Writable<GameData | undefined> = getContext("gameData") as Writable<
    GameData | undefined
  >

  // The old look has other pages, and counts for one more second
  const PAGES_TODAY: Record<PlayerMembership, number[]> = {
    liberal: [6000, 13000, 14000],
    fascist: [6000, 15000, 12000],
  }
  const COUNT_MS_TODAY: number = 4000

  let now: number = serverNow()
  const ticker: ReturnType<typeof setInterval> = setInterval(() => (now = serverNow()), 100)
  onDestroy(() => clearInterval(ticker))

  $: player = $gameData?.players?.self
  $: isShort = $gameData?.settings?.skipLongIntro === true
  $: pages = isNewLook
    ? isShort
      ? SHORT_INTRO
      : LONG_INTRO
    : PAGES_TODAY[player?.membership ?? "liberal"]

  // The server ends the intro at this time; every screen counts down to it. It is gone once the intro
  // is over: what was there stays until the next page
  let endsAt: number | undefined
  $: endsAt = $gameData?.pendingTransition?.at ?? endsAt
  let startedAt: number | undefined
  $: startedAt = $gameData?.startedAt ?? startedAt ?? now

  $: moment =
    endsAt === undefined
      ? { page: 1, progress: pages.map(() => 0) }
      : introMoment(
          pages,
          { startedAt, endsAt, countMs: isNewLook ? undefined : COUNT_MS_TODAY },
          now,
        )
  $: seconds = endsAt === undefined ? undefined : Math.max(1, Math.ceil((endsAt - now) / 1000))
  // Without the explanations, the old look stays on the role
  $: stepShown = isShort ? 1 : moment.page ?? 4
</script>

{#if $gameData?.players && isNewLook}
  {#await import("$lib/design/screens/Intro.svelte") then { default: Intro }}
    <Intro
      fascists={fascistsForIntro($gameData?.pictures, $gameData?.players?.all)}
      {isShort}
      page={moment.page}
      {player}
      progress={moment.progress}
      {seconds}
      until={endsAt}
    />
  {:catch}
    <LoadFailed />
  {/await}
  <!-- OLD LOOK -->
{:else if $gameData?.players}
  {#if stepShown < 4}
    <div class="absolute top-5 inset-x-0 mx-2" transition:fade={{ duration: 300 }}>
      <RoleHeader {player} />
    </div>
  {/if}

  {#if stepShown === 1}
    <div
      class="absolute inset-0 flex flex-col justify-center items-center gap-16 md:pt-10 px-6 md:p-0"
      transition:fade={{ duration: 300 }}
    >
      <IntroStep1 {player} />
    </div>
  {:else if stepShown === 2}
    <div
      class="absolute inset-0 flex flex-col justify-between items-center pt-20 pb-5"
      transition:fade={{ duration: 300 }}
    >
      <IntroStep2 {player} pictures={$gameData?.pictures} players={$gameData?.players} />
    </div>
  {:else if stepShown === 3}
    <div
      class="absolute inset-0 flex flex-col justify-between items-center pt-20 pb-5"
      transition:fade={{ duration: 300 }}
    >
      <IntroStep3 {player} />
    </div>
  {:else if stepShown === 4}
    <div
      class="absolute inset-0 flex flex-col justify-between items-center pt-20 pb-5"
      transition:fade={{ duration: 300 }}
    >
      <IntroStep4 until={endsAt} />
    </div>
  {/if}

  {#if isShort}
    <CountDown
      classContainer=""
      classNumber="absolute bottom-16 md:bottom-10 left-1/2 -translate-x-1/2 text-4xl"
      until={endsAt}
    />
  {/if}
  <!-- END OF OLD LOOK -->
{/if}
