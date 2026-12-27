<script lang="ts">
  /**
   * A line of a menu: a text, often with an icon. With `on`, the whole line is a switch. With
   * `isReadOnly` it only tells, for the players who can't change it: no frame, and nothing to tap.
   * A finger lights it up as the mouse does, for a moment at least: with `:active`, a tap would be
   * too short to see, and an iPhone doesn't always apply it.
   */
  import Icon, { type IconName } from "$lib/design/Icon.svelte"
  import { createTimers, type Timers } from "$lib/timers"

  export let icon: IconName | undefined = undefined
  export let on: boolean | undefined = undefined
  /** An arrow at the end: the line opens another window. */
  export let opensWindow: boolean = false
  export let isReadOnly: boolean = false
  export let disabled: boolean = false
  let classes: string = ""
  export { classes as class }

  const TAP_MS: number = 200
  const timers: Timers = createTimers()

  let isTouched: boolean = false

  function touch({ pointerType }: PointerEvent) {
    if (pointerType !== "mouse") isTouched = true
  }

  function release() {
    timers.setTimeout(() => (isTouched = false), TAP_MS)
  }

  function toggle() {
    if (on !== undefined) on = !on
  }
</script>

{#if isReadOnly}
  <div class="row plain told {classes}">
    {#if icon !== undefined}<Icon name={icon} />{/if}
    <span><slot /></span>
  </div>
{:else}
  <button
    aria-checked={on}
    class="row {classes}"
    class:hovered={isTouched}
    {disabled}
    on:click={toggle}
    on:click
    on:pointercancel={() => (isTouched = false)}
    on:pointerdown={touch}
    on:pointerup={release}
    role={on === undefined ? undefined : "switch"}
    type="button"
  >
    {#if icon !== undefined}<Icon name={icon} />{/if}
    <span><slot /></span>
    {#if on !== undefined}
      <span class="toggle" />
    {/if}
    {#if opensWindow}<Icon name="open" size={22} />{/if}
  </button>
{/if}
