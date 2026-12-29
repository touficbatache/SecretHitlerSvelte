<script lang="ts">
  import Icon from "@iconify/svelte"

  import { isInNewAccountScreen } from "$lib/design/account_look"
  import LineIcon from "$lib/design/Icon.svelte"

  export let color: string

  const isNewLook: boolean = isInNewAccountScreen()
</script>

{#if isNewLook}
  <LineIcon name="spinner" size={48} />
  <!-- OLD LOOK -->
{:else}
  <Icon
    class="text-5xl animate-[rotator_1.4s_step-end_infinite]"
    data-loading=""
    icon="fa:spinner"
    style="color: {color}; stroke: black; stroke-width: 1em; stroke-linecap: round;"
  />
  <!-- END OF OLD LOOK -->
{/if}
