<script lang="ts">
  import Logo from "$lib/components/Logo.svelte"

  // The frame of every screen about the player's account: the logo, a title, the fields, what
  // went wrong, then the buttons. It scrolls when it doesn't fit.

  export let error: string = ""
  /** Phones have little room, above all under a keyboard: a screen has to ask for the logo. */
  export let logoOnPhones: boolean = false
  /** Leaves room on phones for the tip about installing the app, which is over the top. */
  export let hasTipOnTop: boolean = false
  export let title: string

  /** Screen readers read the title when it takes the focus: this is another screen now. */
  function takeFocus(heading: HTMLElement) {
    heading.focus()
  }
</script>

<!-- The page is as tall as an iPhone's screen without Safari's bar, which would hide the end of
  this one: hence its own height (dvh), from the top (self-start) -->
<div class="self-start w-full h-full max-h-[100dvh] overflow-y-auto">
  <div
    class="min-h-full flex flex-col md:flex-row justify-center items-center gap-6 md:gap-0 py-4 md:px-12 {hasTipOnTop
      ? '[@media(max-width:767px)_and_(orientation:portrait)]:pt-[5.5rem]'
      : ''}"
  >
    <!-- On phones, as wide as it takes to be 7rem high, and not on the shortest ones -->
    <div
      class="w-36 md:w-full md:flex-1 md:block md:px-6 [@media(max-width:767px)_and_(max-height:500px)]:hidden"
      class:hidden={!logoOnPhones}
    >
      <Logo />
    </div>

    <!-- The button does the work, also when Enter submits the form. Without preventDefault, a
      submission could also open this page again. The app says itself what is wrong with a field,
      so the browser doesn't (novalidate). -->
    <form class="w-full md:flex-1 flex flex-col gap-4 px-10" novalidate on:submit|preventDefault>
      {#key title}
        <h1
          class="text-xl text-center text-on-background text-opacity-70 outline-none [overflow-wrap:anywhere]"
          tabindex="-1"
          use:takeFocus
        >
          {title}
        </h1>
      {/key}

      <div class="flex flex-col gap-1">
        <slot />

        {#if error.length > 0}
          <span class="text-[#B71C1C]" role="alert">Error: {error}</span>
        {/if}
      </div>

      <slot name="buttons" />
    </form>
  </div>
</div>
