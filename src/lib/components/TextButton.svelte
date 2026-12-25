<script lang="ts">
  // For what matters less than the playful buttons above it. Not a submit button: Enter in a
  // form is for the first one. As high as a finger needs (44px).
</script>

<button
  class="self-center min-h-11 p-2 underline disabled:opacity-60"
  on:click
  type="button"
  {...$$restProps}
>
  <slot />
</button>
