<script lang="ts">
  import Logo from "$lib/components/Logo.svelte"
  import { startAccountLook } from "$lib/design/account_look"
  import logo from "$lib/design/art/logo.svg"

  // The frame of every screen about the player's account: the logo, a title, the fields, what
  // went wrong, then the buttons. It scrolls when it doesn't fit.

  export let error: string = ""
  /** Phones have little room, above all under a keyboard: a screen has to ask for the logo. */
  export let logoOnPhones: boolean = false
  /** Leaves room on phones for the tip about installing the app, which is over the top. */
  export let hasTipOnTop: boolean = false
  export let title: string

  const isNewLook: boolean = startAccountLook()

  // Loaded only then: nobody else downloads it. The screen is there at once, because its fields and
  // its buttons are used as soon as it opens, but it can't be seen before its styles are.
  let isStyled: boolean = false
  if (isNewLook) {
    import("$lib/design/later")
      .then(({ loadStyles }) => loadStyles())
      .catch(console.error)
      .finally(() => (isStyled = true))
  }

  /** Screen readers read the title when it takes the focus: this is another screen now. */
  function takeFocus(heading: HTMLElement) {
    heading.focus()
  }
</script>

{#if isNewLook}
  <div class="new-look account-page" class:unstyled={!isStyled}>
    <div class="quilt sides" class:tipped={hasTipOnTop}>
      <img
        class="logo"
        class:on-phones={logoOnPhones}
        alt="Secret Hitler"
        height="308"
        src={logo}
        width="438"
      />
      <form class="panel" novalidate on:submit|preventDefault>
        {#key title}
          <h1 class="e ts" tabindex="-1" use:takeFocus>{title}</h1>
        {/key}
        <hr class="dots" />
        <div class="says">
          <slot />
          {#if error.length > 0}
            <p class="error" role="alert">Error: {error}</p>
          {/if}
        </div>
        <div class="choices">
          <slot name="buttons" />
        </div>
      </form>
    </div>
  </div>
{:else}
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
{/if}

<style>
  .account-page {
    align-self: flex-start;
    width: 100%;
    height: 100%;
    max-height: 100dvh;
    overflow: hidden auto;
    background: var(--page);
  }
  .unstyled {
    opacity: 0;
  }
  /* --g goes from 0 on the smallest phones (568px high) to 1px (780px or more) */
  .sides {
    --g: clamp(0px, (100dvh - 568px) * 0.0047, 1px);
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: calc(14px + 14 * var(--g));
    min-height: 100%;
    padding: calc(16px + 12 * var(--g)) 18px calc(24px + 8 * var(--g) + env(safe-area-inset-bottom));
  }
  .tipped {
    padding-top: 88px;
  }
  .logo {
    display: none;
    width: auto;
    height: calc(92px + 58 * var(--g));
  }
  .logo.on-phones {
    display: block;
  }
  .account-page form {
    width: min(100%, 440px);
  }
  .account-page form.panel {
    padding: calc(15px + 6 * var(--g)) 22px calc(20px + 6 * var(--g));
  }
  .account-page h1 {
    margin: 0 -6px;
    padding-bottom: 9px;
    outline: 0;
    font-size: 29px;
    text-align: center;
    text-wrap: balance;
    overflow-wrap: anywhere;
  }
  .says {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
    line-height: 1.4;
  }
  /* here rather than on .says, which is empty on a screen that only has buttons */
  .says > :global(:first-child) {
    margin-top: calc(12px + 6 * var(--g));
  }
  .says :global(b) {
    color: var(--amber);
    font-weight: inherit;
  }
  .error {
    margin: 0;
    text-align: center;
  }
  .choices {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: calc(13px + 3 * var(--g));
    margin-top: calc(14px + 6 * var(--g));
  }

  /* a phone held sideways, or its keyboard open: the fields come first */
  @media (max-width: 899px) and (max-height: 500px) {
    .logo.on-phones {
      display: none;
    }
  }
  /* a computer: the logo on the left */
  @media (min-width: 900px) {
    .sides {
      flex-direction: row;
      gap: clamp(40px, 7vw, 110px);
      padding: 40px;
    }
    .logo,
    .logo.on-phones {
      display: block;
      flex: 0 1 480px;
      min-width: 0;
      height: auto;
    }
    .account-page form {
      flex: none;
    }
  }
</style>
