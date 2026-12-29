<script lang="ts">
  import { isInNewAccountScreen } from "$lib/design/account_look"

  // For what matters less than the playful buttons above it. Not a submit button: Enter in a
  // form is for the first one. As high as a finger needs (44px).

  const isNewLook: boolean = isInNewAccountScreen()
</script>

{#if isNewLook}
  <button class="link small-link" on:click type="button" {...$$restProps}><slot /></button>
  <!-- OLD LOOK -->
{:else}
  <button
    class="self-center min-h-11 p-2 underline disabled:opacity-60"
    on:click
    type="button"
    {...$$restProps}
  >
    <slot />
  </button>
  <!-- END OF OLD LOOK -->
{/if}

<style>
  .small-link {
    align-self: center;
    justify-self: center;
    min-height: 44px;
    padding: 6px 8px;
  }
</style>
