<script lang="ts">
  /**
   * The window over the home page where players sign in, and the one of Account settings. It stays
   * while they go from one step to the other: each step is an AccountScreen, which draws its own panel.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { type AccountWindow, startAccountWindow } from "$lib/design/account_look"
  import Over from "$lib/design/screens/Over.svelte"

  /** What it is for. */
  export let label: string
  /** Another window is over it: that one is closed first. */
  export let isCovered: boolean = false

  const dispatch: EventDispatcher<{ close: null }> = createEventDispatcher<{ close: null }>()

  const { canClose }: AccountWindow = startAccountWindow(() => dispatch("close"))
</script>

<Over canDismiss={$canClose && !isCovered} {label} on:close width={440}>
  <div class="contents" inert={isCovered}><slot /></div>
</Over>
