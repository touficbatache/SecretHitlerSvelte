<script lang="ts">
  /**
   * My account: the player's nickname and wins, their email, phone number and Google account, and what
   * they can change. A window on a computer, and a whole page on a phone.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import PrivateText from "$lib/components/PrivateText.svelte"
  import Icon from "$lib/design/Icon.svelte"
  import NicknameBox from "$lib/design/NicknameBox.svelte"
  import WinsBanners from "$lib/design/WinsBanners.svelte"
  import type { Wins } from "$lib/wins"

  export let isPage: boolean = false
  export let name: string
  /** Undefined while they aren't known. */
  export let wins: Wins | undefined
  export let areWinsLoading: boolean = false
  export let email: string
  export let phone: string = ""
  /** The email of their Google account, or "added" without one. */
  export let google: string = ""
  /** Streamer mode: the emails and the phone number only show while they are held. */
  export let isStreaming: boolean = false
  export let hasPassword: boolean = false
  /** Google refuses to sign anyone in inside a chat app. */
  export let canAddGoogle: boolean = true
  /** What was just changed. */
  export let notice: string = ""
  export let error: string = ""
  /** What is being done, for the button that started it. */
  export let doing: "addGoogle" | "resetPassword" | undefined = undefined
  /** Whether screen readers start from its title. Not in the gallery, which has several. */
  export let takesFocus: boolean = false

  type Action = "editName" | "history" | "addGoogle" | "changeEmail" | "resetPassword" | "close"
  const dispatch: EventDispatcher<{ choose: Action }> = createEventDispatcher<{ choose: Action }>()

  function takeFocus(heading: HTMLElement) {
    if (takesFocus) heading.focus()
  }
</script>

<section aria-label="My account" class={isPage ? "quilt whole" : "panel window"}>
  {#if isPage}
    <header>
      <button
        aria-label="Back"
        class="stamp"
        on:click={() => dispatch("choose", "close")}
        type="button"
      >
        <Icon name="back" size={24} />
      </button>
      <h1 class="e ts" tabindex="-1" use:takeFocus>My account</h1>
    </header>
  {:else}
    <h1 class="e ts" tabindex="-1" use:takeFocus>My account</h1>
    <hr class="dots" />
  {/if}
  <div class="mine">
    <div>
      <h2 class="ts">Nickname</h2>
      <NicknameBox {name} on:click={() => dispatch("choose", "editName")} />
    </div>
    <div>
      <h2 class="ts">Wins</h2>
      <WinsBanners isLoading={areWinsLoading} {wins} />
      <button class="btn dark thin" on:click={() => dispatch("choose", "history")} type="button"
        ><span class="e">Show game history</span></button
      >
    </div>
    <hr class="dots" />
    <dl>
      <div>
        <dt>Email</dt>
        <dd><PrivateText isHidden={isStreaming} text={email} /></dd>
      </div>
      {#if phone !== ""}<div>
          <dt>Phone</dt>
          <dd><PrivateText isHidden={isStreaming} text={phone} /></dd>
        </div>{/if}
      {#if google !== ""}<div>
          <dt>Google</dt>
          <dd><PrivateText isHidden={isStreaming && google !== "added"} text={google} /></dd>
        </div>{/if}
    </dl>
    <div class="news">
      <p role="status">{notice}</p>
      {#if error !== ""}<p class="error" role="alert">Error: {error}</p>{/if}
    </div>
    {#if (google === "" && canAddGoogle) || hasPassword}
      <div class="changes">
        {#if google === "" && canAddGoogle}
          <button
            class="btn thin"
            class:busy={doing === "addGoogle"}
            disabled={doing !== undefined}
            on:click={() => dispatch("choose", "addGoogle")}
            type="button"
          >
            {#if doing === "addGoogle"}
              <Icon name="spinner" size={22} /><span class="e">Adding Google...</span>
            {:else}
              <i aria-hidden="true" class="google-logo" /><span class="e">Add Google</span>
            {/if}
          </button>
        {/if}
        {#if hasPassword}
          <button
            class="btn dark thin"
            disabled={doing !== undefined}
            on:click={() => dispatch("choose", "changeEmail")}
            type="button"><span class="e">Change email</span></button
          >
          <button
            class="btn dark thin"
            class:busy={doing === "resetPassword"}
            disabled={doing !== undefined}
            on:click={() => dispatch("choose", "resetPassword")}
            type="button"
          >
            {#if doing === "resetPassword"}<Icon name="spinner" size={22} />{/if}
            <span class="e">{doing === "resetPassword" ? "Sending..." : "Reset password"}</span>
          </button>
        {/if}
      </div>
    {/if}
  </div>
  {#if !isPage}
    <button
      aria-label="Close"
      class="stamp close"
      on:click={() => dispatch("choose", "close")}
      type="button"
    >
      <Icon name="close" size={22} />
    </button>
  {/if}
</section>

<style>
  h1 {
    outline: 0;
    text-align: center;
  }
  .window > h1 {
    padding: 0 20px 10px;
    font-size: min(30px, 7.6vw);
    line-height: 1.15;
  }
  .window > .mine {
    margin-top: 26px;
  }

  /* ---------- a page, on a phone ---------- */
  .whole {
    position: relative;
    box-sizing: border-box;
    min-height: 100%;
    padding: env(safe-area-inset-top) env(safe-area-inset-right)
      calc(32px + env(safe-area-inset-bottom)) env(safe-area-inset-left);
  }
  header {
    display: flex;
    align-items: center;
    padding: 14px 16px 8px;
  }
  /* the title in the middle of the page, and not of what the button leaves */
  header::after {
    content: "";
    flex: none;
    width: 48px;
  }
  header > h1 {
    flex: 1;
    min-width: 0;
    color: var(--amber);
    font-size: min(33px, 8.6vw);
    white-space: nowrap;
  }
  .whole > .mine {
    gap: 20px;
    max-width: 440px;
    margin: 0 auto;
    padding: 24px 16px 0;
  }

  /* ---------- both ---------- */
  .mine {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 16px;
  }
  h2 {
    margin: 0 4px 7px;
    font-size: 18px;
    line-height: 1.25;
  }
  dl {
    display: grid;
    gap: 11px;
    margin: 0;
    padding: 2px 4px 4px;
    font-size: 17px;
    line-height: 1.3;
  }
  dl > div {
    display: flex;
    justify-content: space-between;
    gap: 16px;
  }
  dt {
    color: var(--mute);
  }
  dd {
    min-width: 0;
    margin: 0;
    overflow-wrap: anywhere;
    text-align: right;
  }
  .news {
    display: grid;
    gap: 8px;
    color: var(--amber);
    text-align: center;
  }
  .news > p {
    margin: 0;
  }
  /* the line that says what has changed is always there, or screen readers would miss it */
  .news:not(:has(> :not(:empty))) {
    margin-top: -16px;
  }
  .whole .news:not(:has(> :not(:empty))) {
    margin-top: -20px;
  }
  .changes {
    display: grid;
    gap: 14px;
  }
  .mine .btn {
    min-height: 54px;
    padding: 8px 10px;
    font-size: min(24px, 6.4vw);
  }
</style>
