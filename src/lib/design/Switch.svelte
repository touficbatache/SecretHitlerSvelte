<script lang="ts">
  /** A switch on its own. In a menu row, the whole row is the button: see MenuRow.svelte. */
  export let on: boolean = false
  /** What it turns on, for people who can't see it. */
  export let label: string
  export let disabled: boolean = false
</script>

<button
  aria-checked={on}
  aria-label={label}
  class="toggle"
  class:off={disabled}
  {disabled}
  on:click={() => (on = !on)}
  role="switch"
  type="button"
/>
