<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Logo from "$lib/components/Logo.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import { startAccountLook } from "$lib/design/account_look"
  import logo from "$lib/design/art/logo.svg"
  import Icon from "$lib/design/Icon.svelte"

  // The frame of every screen about the player's account: the logo, a title, the fields, what
  // went wrong, then the buttons. It scrolls when it doesn't fit. Its slot "footer" is just
  // under the box, outside it.

  export let error: string = ""
  /** Phones have little room, above all under a keyboard: a screen has to ask for the logo. */
  export let logoOnPhones: boolean = false
  /** Leaves room on phones for the tip about installing the app, which is over the top. */
  export let hasTipOnTop: boolean = false
  /** The button at the top left, which sends "back". */
  export let hasBack: boolean = false
  export let isBackEnabled: boolean = true
  /** The button at the top right, which sends "about". */
  export let hasAbout: boolean = false
  export let title: string

  const dispatch: EventDispatcher<{ about: null; back: null }> = createEventDispatcher<{
    about: null
    back: null
  }>()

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
    <div class="quilt page" class:full={$$slots.footer}>
      {#if hasBack}
        <button
          aria-label="Back"
          class="stamp back"
          disabled={!isBackEnabled}
          on:click={() => dispatch("back")}
          type="button"
        >
          <Icon name="back" size={22} />
        </button>
      {/if}
      {#if hasAbout}
        <button
          aria-label="About this game"
          class="stamp about"
          on:click={() => dispatch("about")}
          type="button"
        >
          <Icon name="info" size={24} />
        </button>
      {/if}
      <div class="sides" class:tipped={hasTipOnTop} class:under-back={hasBack}>
        <img
          class="logo"
          class:on-phones={logoOnPhones}
          alt="Secret Hitler"
          height="308"
          src={logo}
          width="438"
        />
        <!-- On phones, as if it weren't there: the logo, the box and the footer follow each other -->
        <div class="beside">
          <form class="panel" class:after-logo={logoOnPhones} novalidate on:submit|preventDefault>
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
          {#if $$slots.footer}
            <footer><slot name="footer" /></footer>
          {/if}
        </div>
      </div>
    </div>
  </div>
{:else}
  <!-- The page is as tall as an iPhone's screen without Safari's bar, which would hide the end of
    this one: hence its own height (dvh), from the top (self-start) -->
  <div class="relative self-start w-full h-full max-h-[100dvh] flex flex-col overflow-y-auto">
    {#if hasBack}
      <div class="absolute z-10 top-0 left-0">
        <PlayfulIconButton
          aria-label="Back"
          disabled={!isBackEnabled}
          extraClasses="w-10 h-[36px] m-4 aspect-square"
          icon="fa:arrow-left"
          on:click={() => dispatch("back")}
          type="button"
        />
      </div>
    {/if}
    {#if hasAbout}
      <div class="absolute z-10 top-0 right-0">
        <PlayfulIconButton
          aria-label="About this game"
          extraClasses="w-10 h-[36px] m-4 aspect-square"
          icon="fa:info"
          on:click={() => dispatch("about")}
          type="button"
        />
      </div>
    {/if}
    <div
      class="flex-1 shrink-0 basis-auto flex flex-col md:flex-row items-center {$$slots.footer
        ? 'gap-3 py-2'
        : 'gap-6 py-4'} md:gap-0 md:py-4 md:px-12 {hasTipOnTop
        ? '[@media(max-width:767px)_and_(orientation:portrait)]:pt-[5.5rem]'
        : ''}"
      class:max-md:pt-16={hasBack}
    >
      <!-- On phones, as wide as the height leaves room for, and not on the shortest ones -->
      <div
        class="w-40 mt-auto md:mt-0 [@media(min-height:640px)]:w-44 [@media(min-height:740px)]:w-60 md:!w-full md:flex-1 md:block md:px-6 [@media(max-width:767px)_and_(max-height:500px)]:hidden"
        class:hidden={!logoOnPhones}
      >
        <Logo />
      </div>

      <!-- The button does the work, also when Enter submits the form. Without preventDefault, a
        submission could also open this page again. The app says itself what is wrong with a field,
        so the browser doesn't (novalidate). -->
      <div class="contents md:flex md:flex-1 md:self-stretch md:flex-col">
        <form
          class="w-full {logoOnPhones ? 'md:mt-auto' : 'mt-auto'} {$$slots.footer
            ? ''
            : 'mb-auto'} flex flex-col gap-4 px-10"
          novalidate
          on:submit|preventDefault
        >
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
        {#if $$slots.footer}
          <footer class="flex flex-col items-center px-6 mb-auto md:mt-4">
            <slot name="footer" />
          </footer>
        {/if}
      </div>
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
  .page {
    --g: clamp(0px, (100dvh - 568px) * 0.0047, 1px);
    position: relative;
    display: flex;
    flex-direction: column;
    min-height: 100%;
  }
  .page > .stamp {
    position: absolute;
    z-index: 1;
    left: 20px;
    top: 16px;
  }
  .page > .about {
    left: auto;
    right: 20px;
  }
  .sides {
    flex: 1 0 auto;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: calc(14px + 14 * var(--g));
    padding: calc(16px + 12 * var(--g)) 18px calc(24px + 8 * var(--g) + env(safe-area-inset-bottom));
  }
  .beside {
    display: contents;
  }
  .sides.under-back {
    padding-top: 76px;
  }
  footer {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    margin-bottom: auto;
    font-size: min(1em, 4.4vw);
  }
  .tipped {
    padding-top: 88px;
  }
  .logo {
    display: none;
    width: auto;
    height: max(100px, 88px + 92 * var(--g), min(200px, 100dvh - 700px));
  }
  .logo.on-phones {
    display: block;
    margin-top: auto;
  }
  /* in the middle of the height, together with the logo */
  .account-page form {
    width: min(100%, 440px);
    margin-block: auto;
  }
  .account-page form.after-logo {
    margin-top: 0;
  }
  .full form.panel {
    margin-bottom: 0;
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

  /* the sign-in page has the most on it, and has to fit an iPhone in Safari (390 x 661) */
  @media (max-width: 899px) {
    .full > .sides {
      gap: calc(4px + 16 * var(--g));
      padding-block: calc(5px + 17 * var(--g))
        calc(4px + 11 * var(--g) + env(safe-area-inset-bottom));
    }
    .full > .tipped {
      padding-top: 88px;
    }
    .full form.panel {
      padding-block: calc(9px + 8 * var(--g)) calc(13px + 9 * var(--g));
    }
    .full .says > :global(:first-child) {
      margin-top: calc(4px + 12 * var(--g));
    }
    .full .choices {
      gap: calc(6px + 8 * var(--g));
      margin-top: calc(1px + 6 * var(--g));
    }
    .full .says :global(.field) {
      height: calc(44px + 10 * var(--g));
    }
    .full .choices :global(.btn) {
      min-height: calc(42px + 14 * var(--g));
    }
  }

  /* a phone held sideways, or its keyboard open: the fields come first */
  @media (max-width: 899px) and (max-height: 500px) {
    .logo.on-phones {
      display: none;
    }
    .account-page form.after-logo {
      margin-top: auto;
    }
  }
  /* the box reaches the corner of the button at the top right */
  @media (min-width: 900px) and (max-width: 1171px) {
    .page.full > .sides {
      padding-top: 90px;
    }
  }
  /* a computer: the logo on the left */
  @media (min-width: 900px) {
    .sides {
      flex-direction: row;
      justify-content: center;
      gap: clamp(40px, 7vw, 110px);
      padding: 40px;
    }
    .page > .stamp {
      left: 30px;
      top: 28px;
    }
    .page > .about {
      left: auto;
      right: 30px;
    }
    .beside {
      flex: none;
      display: flex;
      flex-direction: column;
      align-self: stretch;
      gap: 14px;
      width: 440px;
    }
    .logo,
    .logo.on-phones {
      display: block;
      flex: 0 1 480px;
      min-width: 0;
      height: auto;
      margin: 0;
    }
    .account-page form.after-logo {
      margin-top: auto;
    }
  }
</style>
