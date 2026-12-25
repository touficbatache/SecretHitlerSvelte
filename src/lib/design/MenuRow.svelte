<script lang="ts">
  /**
   * A line of a menu: a text, often with an icon. With `on`, the whole line is a switch. With
   * `isReadOnly` it only tells, for the players who can't change it: no frame, and nothing to tap.
   */
  import Icon, { type IconName } from "$lib/design/Icon.svelte"

  export let icon: IconName | undefined = undefined
  export let on: boolean | undefined = undefined
  export let isReadOnly: boolean = false
  export let disabled: boolean = false
  let classes: string = ""
  export { classes as class }

  function toggle() {
    if (on !== undefined) on = !on
  }
</script>

{#if isReadOnly}
  <div class="row plain told {classes}" class:no={on === false}>
    {#if icon !== undefined}<Icon name={icon} />{/if}
    <span><slot /></span>
  </div>
{:else}
  <button
    aria-checked={on}
    class="row {classes}"
    {disabled}
    on:click={toggle}
    on:click
    role={on === undefined ? undefined : "switch"}
    type="button"
  >
    {#if icon !== undefined}<Icon name={icon} />{/if}
    <span><slot /></span>
    {#if on !== undefined}
      <span class="toggle" />
    {/if}
  </button>
{/if}
