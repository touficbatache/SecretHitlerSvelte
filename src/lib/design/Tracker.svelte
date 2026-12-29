<script context="module" lang="ts">
  /** How long the token takes to go up, across and down. */
  export const TOKEN_MS: number = 700
</script>

<script lang="ts">
  /**
   * The election tracker. When the number of failed governments changes, its token is lifted to its new
   * place. As long as a government has failed, a coin warns about it: red when one more fail is enough.
   */
  import { isStill, MOVE } from "$lib/design/easing"

  export let fails: 0 | 1 | 2 | 3 = 0

  /** From one place of the drawing to the next, for the width of the token. */
  const STEP: number = 219.23

  let token: HTMLElement | undefined
  let previous: number = fails
  let hasMoved: boolean = false
  $: if (token !== undefined && fails !== previous) moveToken(token, previous - fails)

  function moveToken(token: HTMLElement, steps: number) {
    previous = fails
    hasMoved = true
    if (isStill()) return
    const from: number = steps * STEP
    token.animate(
      [
        { transform: `translate(${from}%, 0) scale(1)`, easing: "ease-out" },
        { offset: 0.2, transform: `translate(${from}%, -20%) scale(1.14)`, easing: MOVE },
        { offset: 0.68, transform: "translate(0, -20%) scale(1.14)", easing: "ease-in" },
        { offset: 0.84, transform: "translate(0, 0) scale(1)", easing: "ease-out" },
        // A very small bounce
        { offset: 0.92, transform: "translate(0, -5%) scale(1.01)", easing: "ease-in" },
        { transform: "translate(0, 0) scale(1)" },
      ],
      TOKEN_MS,
    )
  }
</script>

<div
  aria-label="Election tracker: {fails} failed {fails === 1 ? 'government' : 'governments'}"
  class="tracker"
  data-fails={fails}
  role="img"
>
  <i bind:this={token} />
  <span class="coin-warning" class:moved={hasMoved} class:on={fails > 0} class:red={fails > 1} />
</div>
