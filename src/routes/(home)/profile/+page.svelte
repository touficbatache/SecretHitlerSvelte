<script lang="ts">
  import type { PageData } from "./$types"

  import { goto, pushState } from "$app/navigation"
  import { page } from "$app/stores"
  import LoadFailed from "$lib/components/LoadFailed.svelte"
  import { isDesktop } from "$lib/design/desktop"
  import { setUserName } from "$lib/firebase"
  import { cleanNickname, nicknameProblem } from "$lib/nickname"
  import { changePage } from "$lib/page_transition"
  import { loadRecord, loadStats, playerStats } from "$lib/player_stats"
  import { playerWins } from "$lib/player_wins"

  export let data: PageData

  $: uid = data.user?.uid
  $: if (uid !== undefined) loadStats(uid)

  /** What is open stays on the screen until the home page has replaced it. */
  let isClosing: boolean = false
  // What opens from My profile is a step in the browser's history, without an address of its own
  type Step = (typeof $page)["state"]["stats"]
  let step: Step = $page.state.stats
  /** Where the player is: on a phone, it only shows once the page before has faded out. */
  let nextStep: Step = step
  $: if (!isClosing) goTo($page.state.stats)

  function goTo(next: Step) {
    if (next === nextStep) return
    nextStep = next
    if ($isDesktop) step = next
    else changePage(() => (step = nextStep))
  }

  $: own = $playerStats.uid === uid ? $playerStats : undefined
  $: playerId = step?.playerId
  // The statistics come first: they say whether these two have played together
  $: hasStats = own?.stats !== undefined
  $: if (playerId !== undefined && hasStats) loadRecord(playerId)

  function open(view: "leaderboard" | "player", playerId?: string) {
    pushState("", { stats: { view, playerId, depth: (nextStep?.depth ?? 0) + 1 } })
  }

  async function close() {
    const depth: number = nextStep?.depth ?? 0
    isClosing = true
    if (depth > 0) {
      const isBack: Promise<void> = new Promise((resolve) =>
        window.addEventListener("popstate", () => resolve(), { once: true }),
      )
      history.go(-depth)
      await isBack
    }
    // Going back from the home page doesn't open this again
    goto("/", { replaceState: true })
  }

  function choose({
    detail,
  }: CustomEvent<"history" | "leaderboard" | "create" | "retry" | "close">) {
    if (detail === "close") close()
    else if (detail === "leaderboard") open("leaderboard")
    else if (detail === "retry" && uid !== undefined) loadStats(uid)
    else if (detail === "history") goto("/history")
    else if (detail === "create") goto("/createGame")
  }

  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  async function saveName(typed: string): Promise<string> {
    const nickname: string = cleanNickname(typed)
    const problem: string | undefined = nicknameProblem(nickname, data.user?.googleName)
    if (problem !== undefined) return problem
    if (nickname === data.user?.name || (await setUserName(nickname))) return ""
    return "Couldn't save your nickname. Try again."
  }
</script>

{#if data.user !== undefined}
  {#await import("$lib/design/screens/Profile.svelte")}
    {#if !$isDesktop}<div data-loading />{/if}
  {:then { default: Profile }}
    <Profile
      areWinsLoading={$playerWins.isLoading}
      hasGames={$playerWins.hasGames}
      name={data.user.name ?? ""}
      on:back={() => history.back()}
      on:choose={choose}
      on:player={({ detail }) => open("player", detail)}
      on:retryPlayer={() => playerId !== undefined && loadRecord(playerId)}
      {playerId}
      record={playerId === undefined ? undefined : own?.records[playerId]}
      {saveName}
      stats={own?.stats ?? (own?.isFailed ? "failed" : undefined)}
      view={step?.view}
      wins={$playerWins.wins}
    />
  {:catch}
    <LoadFailed />
  {/await}
{/if}
