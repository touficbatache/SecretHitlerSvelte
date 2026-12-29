<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import { clickOutside } from "$lib/click_outside"
  import Overlay from "$lib/components/Overlay.svelte"
  import SimpleButton from "$lib/components/SimpleButton.svelte"

  export let allowDismiss: boolean = true
  export let allowMinimize: boolean = false
  export let classes: string = ""
  export let open: boolean = false

  const dispatch: EventDispatcher<{ minimize: null }> = createEventDispatcher<{ minimize: null }>()
</script>

{#if open}
  <!-- On phones, a window higher than the screen scrolls. It is centered by its margins: with
    items-center, its top would be out of reach. -->
  <Overlay
    classes="absolute inset-0 flex justify-center md:items-center max-md:overflow-y-auto"
    veilClasses="-z-10 absolute max-md:fixed inset-0 bg-black bg-opacity-60"
    windowClasses="relative max-md:my-auto {classes}"
  >
    <div
      class="contents"
      use:clickOutside={allowDismiss ? { callback: () => (open = false) } : undefined}
    >
      {#if allowMinimize}
        <SimpleButton
          aria-label="Minimize"
          classes="absolute left-10 top-4 z-10"
          icon="fa:window-restore"
          mobileIconOnly={true}
          on:click={() => dispatch("minimize")}
          small={true}
        >
          Minimize
        </SimpleButton>
      {/if}
      <slot />
    </div>
  </Overlay>
{/if}
