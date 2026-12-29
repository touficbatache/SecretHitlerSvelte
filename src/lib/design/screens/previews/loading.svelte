<script lang="ts">
  /** It loads for 6 seconds, opens, then starts again. ?at=0.5 stops there. */
  import { onDestroy } from "svelte"
  import { type Writable, writable } from "svelte/store"

  import { page } from "$app/stores"
  import Loading from "$lib/design/screens/Loading.svelte"

  const LOADS_MS: number = 6000
  const FULL_MS: number = 500
  const PAUSE_MS: number = 1500

  $: at = $page.url.searchParams.get("at")
  let elapsed: number = 0
  const progress: Writable<number> = writable(0)
  $: progress.set(at === null ? Math.min(1, elapsed / LOADS_MS) : Number(at))
  let round: number = 0
  const ticker: ReturnType<typeof setInterval> = setInterval(() => {
    elapsed += 100
    if (at !== null) return
    if (elapsed === LOADS_MS + FULL_MS) void screen?.leave()
    if (elapsed < LOADS_MS + PAUSE_MS) return
    elapsed = 0
    round++
  }, 100)
  onDestroy(() => clearInterval(ticker))

  let screen: Loading | undefined
  $: screen?.pictures.then(() => screen?.show())
</script>

{#key round}
  <Loading bind:this={screen} {progress} />
{/key}
