<script lang="ts">
  import { onDestroy } from "svelte"
  import { fly, type FlyParams, type TransitionConfig } from "svelte/transition"

  import { serverNow } from "$lib/clock"

  export let classContainer: string = "relative"
  export let classNumber: string = "absolute inset-0 text-2xl"
  /** The first number shown: the count goes from, …, 2, 1. */
  export let from: number = 3
  /** The new look: each number fades into the next, without leaving its place. */
  export let isStill: boolean = false
  /** When the count reaches 0, on the server's clock. Nothing shows while undefined. */
  export let until: number | undefined = undefined

  // Derived from the clock on every tick, so every player sees the same number at the same
  // time, including after a reload in the middle of the count
  let remaining: number | undefined = undefined
  let ticker: ReturnType<typeof setInterval> | undefined

  $: track(until)

  /** A light blur: the number comes a little closer as it fades in, or goes on as it fades out. */
  function change(node: Element, { duration, y, scale }: FlyParams & { scale: number }) {
    if (!isStill) return fly(node, { duration, y })
    const isReduced: boolean = matchMedia("(prefers-reduced-motion: reduce)").matches
    const soft: TransitionConfig = {
      duration: isReduced ? 0 : 260,
      css: (t, u) =>
        `opacity: ${t}; filter: blur(${u * 0.14}em); transform: scale(${1 + u * (scale - 1)})`,
    }
    return soft
  }

  function track(until: number | undefined) {
    clearInterval(ticker)
    ticker = undefined
    update()
    if (until !== undefined) {
      ticker = setInterval(update, 100)
    }
  }

  function update() {
    const seconds: number | undefined =
      until !== undefined ? Math.ceil((until - serverNow()) / 1000) : undefined
    remaining = seconds !== undefined && seconds >= 1 && seconds <= from ? seconds : undefined
    if (until !== undefined && seconds !== undefined && seconds < 1) {
      clearInterval(ticker)
      ticker = undefined
    }
  }

  onDestroy(() => clearInterval(ticker))
</script>

<div class={classContainer} role="timer">
  {#key remaining}
    <span
      class={classNumber}
      in:change={{ duration: 700, y: "30px", scale: 0.8 }}
      out:change={{ duration: 200, y: "-30px", scale: 1.15 }}
    >
      {remaining ?? ""}
    </span>
  {/key}
</div>
