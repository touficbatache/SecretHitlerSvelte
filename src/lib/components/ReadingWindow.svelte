<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import FloatingWindow from "$lib/components/FloatingWindow.svelte"
  import SimpleIconButton from "$lib/components/SimpleIconButton.svelte"
  import { usesNewLook } from "$lib/new_look"

  export let open: boolean = false
  export let title: string
  /** The button before the title, which sends "back". */
  export let hasBack: boolean = false
  /** In the new look: a wider window on a computer, with drawings beside the text. */
  export let isDrawn: boolean = false

  const dispatch: EventDispatcher<{ back: null }> = createEventDispatcher<{ back: null }>()

  const isNewLook: boolean = usesNewLook()
</script>

{#if isNewLook}
  {#if open}
    {#await import("$lib/design/screens/Reading.svelte") then { default: Reading }}
      <Reading {hasBack} {isDrawn} on:back on:close={() => (open = false)} {title}><slot /></Reading
      >
    {/await}
  {/if}
  <!-- OLD LOOK -->
{:else}
  <!-- A window with more text than fits on a phone: the text scrolls, the title and the button that
  closes the window stay in place -->
  <FloatingWindow bind:open classes="w-full max-w-2xl max-h-full flex flex-col p-4">
    <div class="min-h-0 flex flex-col bg-[#141414] shadow-frame rounded-lg">
      <div class="flex items-center gap-4 pr-3 py-3 {hasBack ? 'pl-3' : 'pl-6'}">
        {#if hasBack}
          <SimpleIconButton
            aria-label="Back"
            icon="fa:arrow-left"
            on:click={() => dispatch("back")}
          />
        {/if}
        <h2 class="flex-1 text-xl md:text-2xl">{title}</h2>
        <SimpleIconButton aria-label="Close" icon="fa:times" on:click={() => (open = false)} />
      </div>
      <div class="min-h-0 overflow-y-auto flex flex-col gap-6 px-6 pt-1 pb-6">
        <slot />
      </div>
    </div>
  </FloatingWindow>
  <!-- END OF OLD LOOK -->
{/if}
