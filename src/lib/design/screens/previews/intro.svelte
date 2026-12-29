<script lang="ts">
  /**
   * ?role=fascist, hitler or hitler-alone (who doesn't know the fascists), &page=1 to 5 or count, and
   * &short. Without a page, the whole intro plays.
   */
  import { onDestroy } from "svelte"

  import { page } from "$app/stores"
  import { serverNow } from "$lib/clock"
  import Intro from "$lib/design/screens/Intro.svelte"
  import { somebody } from "$lib/design/screens/previews/players"
  import { INTRO_COUNT_MS, introMoment, LONG_INTRO, SHORT_INTRO } from "$lib/intro"
  import type { IntroFascist } from "$lib/teams"

  const PICTURES: Record<string, string> = {
    liberal: "liberal_6",
    fascist: "fascist_frog",
    hitler: "hitler",
    "hitler-alone": "hitler",
  }

  $: query = $page.url.searchParams
  $: role = query.get("role") ?? "liberal"
  $: isAlone = role === "hitler-alone"
  $: isHitler = role === "hitler" || isAlone

  let fascists: IntroFascist[]
  $: fascists = [
    { picture: "hitler", name: isHitler ? "rim" : "phishman" },
    { picture: "fascist_frog", name: isAlone ? undefined : isHitler ? "phishman" : "rim" },
    ...(role === "hitler"
      ? []
      : ["fascist_lizard", "fascist_snake"].map((picture, index) => ({
          picture,
          name: isAlone ? undefined : ["sambankman", "loyloiloy"][index],
        }))),
  ]

  $: isShort = query.has("short")
  $: pages = isShort ? SHORT_INTRO : LONG_INTRO
  $: lengthMs = pages.reduce((sum, page) => sum + page, INTRO_COUNT_MS)

  const FROZEN_MS: number = 2000
  let startedAt: number = serverNow()
  let now: number = startedAt
  const ticker: ReturnType<typeof setInterval> = setInterval(() => {
    now = serverNow()
    if (now > startedAt + lengthMs + 1000) startedAt = now
  }, 100)
  onDestroy(() => clearInterval(ticker))

  $: only = query.get("page") ?? undefined
  // One page: the moment when its bar has filled for 2 seconds
  $: shown =
    only === undefined
      ? now - startedAt
      : only === "count"
      ? lengthMs - INTRO_COUNT_MS
      : pages.slice(0, Number(only) - 1).reduce((sum, page) => sum + page, FROZEN_MS)
  $: moment = introMoment(pages, { startedAt: 0, endsAt: lengthMs }, shown)
  $: seconds = Math.max(1, Math.ceil((lengthMs - shown) / 1000))
</script>

<Intro
  {fascists}
  {isShort}
  page={moment.page}
  player={somebody("rim", PICTURES[role], { self: true })}
  progress={moment.progress}
  {seconds}
  until={only === "count" ? now + 2500 : startedAt + lengthMs}
/>
