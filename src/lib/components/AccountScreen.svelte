<script lang="ts">
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Logo from "$lib/components/Logo.svelte"
  import PlayfulIconButton from "$lib/components/PlayfulIconButton.svelte"
  import { type AccountWindow, accountWindow, startAccountLook } from "$lib/design/account_look"
  import logo from "$lib/design/art/logo.svg"
  import { isDesktop } from "$lib/design/desktop"
  import Icon from "$lib/design/Icon.svelte"

  // The frame of every screen about the player's account: the logo, a title, the fields, what
  // went wrong, then the buttons. It scrolls when it doesn't fit. Its slot "footer" is the last
  // thing on the sign-in screen. In the new look, the sign-in and My account are windows over the
  // home page.

  export let error: string = ""
  /** The old look on phones, which have little room: a screen has to ask for the logo. */
  export let logoOnPhones: boolean = false
  /** The button at the top left, which sends "back". */
  export let hasBack: boolean = false
  export let isBackEnabled: boolean = true
  export let title: string

  const dispatch: EventDispatcher<{ back: null }> = createEventDispatcher<{ back: null }>()

  const isNewLook: boolean = startAccountLook()
  const ownWindow: AccountWindow | undefined = accountWindow()
  $: ownWindow?.canClose.set(isBackEnabled)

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

{#if ownWindow !== undefined}
  <form class="panel window step" novalidate on:submit|preventDefault>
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
    {#if $$slots.footer && !$isDesktop}
      <footer class="inside"><slot name="footer" /></footer>
    {/if}
    <button
      aria-label="Close"
      class="stamp close"
      disabled={!isBackEnabled}
      on:click={ownWindow.close}
      type="button"
    >
      <Icon name="close" size={22} />
    </button>
  </form>
  {#if $$slots.footer && $isDesktop}
    <footer><slot name="footer" /></footer>
  {/if}
{:else if isNewLook}
  <div class="new-look account-page" class:unstyled={!isStyled}>
    <div class="quilt scroller">
      <div class="page">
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
        <div class="sides" class:under-back={hasBack}>
          <img class="logo" alt="Secret Hitler" height="308" src={logo} width="438" />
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
    </div>
  </div>
  <!-- OLD LOOK -->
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
    <div
      class="flex-1 shrink-0 basis-auto flex flex-col md:flex-row items-center {$$slots.footer
        ? 'gap-3 py-2'
        : 'gap-6 py-4'} md:gap-0 md:py-4 md:px-12 {hasBack && logoOnPhones
        ? '[@media(max-width:767px)_and_(max-height:500px)]:pt-16'
        : ''}"
      class:max-md:pt-16={hasBack && !logoOnPhones}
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
            ? '[@media(max-width:767px)_and_(max-height:660px)]:gap-2.5'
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
  <!-- END OF OLD LOOK -->
{/if}

<style>
  .account-page {
    align-self: flex-start;
    width: 100%;
    height: 100%;
    max-height: 100dvh;
  }
  /* The quilt stays where it is while the page scrolls over it */
  .scroller {
    height: 100%;
    overflow: hidden auto;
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
  .sides {
    flex: 1 0 auto;
    box-sizing: border-box;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: calc(16px + 12 * var(--g)) 18px calc(24px + 8 * var(--g) + env(safe-area-inset-bottom));
  }
  .sides.under-back {
    padding-top: 76px;
  }
  .logo {
    display: none;
  }
  .account-page form {
    width: min(100%, 440px);
    margin-block: auto;
  }
  .account-page form.panel {
    padding: calc(15px + 6 * var(--g)) 22px calc(20px + 6 * var(--g));
  }
  .panel > h1 {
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
    margin-top: calc(12px + 6 * var(--g, 0.6px));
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
    gap: calc(13px + 3 * var(--g, 0.6px));
    margin-top: calc(14px + 6 * var(--g, 1px));
  }

  /* ---------- a step of the sign-in window ---------- */
  .step > h1 {
    /* beside the two buttons at the top */
    margin: 0;
    padding: 0 20px 10px;
    font-size: min(27px, 6.93vw);
    line-height: 1.15;
  }
  .step :global(.labelled > label) {
    font-size: 17px;
  }
  .step :global(.labelled input) {
    font-size: 20px;
  }
  .step :global(.btn.thin.fit) {
    font-size: clamp(17.5px, 6.2vw, 24px);
  }
  /* a question under a button, and "or" between two ways to sign in */
  .step :global(.question) {
    margin-top: 8px;
    font-size: 16px;
  }
  .step :global(.choices > .question:last-child) {
    margin-block: 0 -10px;
  }
  .step :global(.or) {
    margin: 9px 4px 1px;
    color: var(--sand);
  }
  .step :global(.or::before),
  .step :global(.or::after) {
    height: 2px;
    opacity: 1;
    background: radial-gradient(circle, var(--sand) 0.8px, rgba(205, 191, 152, 0) 1.15px) 50% 0/3.75px
      2px repeat-x;
  }
  .step :global(.small-print) {
    margin: 4px 4px 0;
    padding: 0;
    color: var(--sand);
    font-size: 15px;
    opacity: 1;
  }
  footer {
    display: flex;
    justify-content: center;
    margin-top: 16px;
    font-size: 17px;
  }
  footer.inside {
    margin: 12px -6px -14px;
    padding-top: 8px;
    border-top: 1.5px dotted rgba(205, 191, 152, 0.6);
    font-size: min(16px, 4.1vw);
    white-space: nowrap;
  }
  @media (max-width: 899px) {
    .step.panel {
      padding-inline: 20px;
    }
  }
  @media (min-width: 900px) {
    .step > h1 {
      font-size: 30px;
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
    .logo {
      display: block;
      flex: 0 1 480px;
      min-width: 0;
      height: auto;
    }
  }
</style>
