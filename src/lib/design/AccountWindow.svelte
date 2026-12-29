<script lang="ts">
  /**
   * Account settings: the player's email, phone number and Google account, and what they can change.
   * Their nickname and their wins are in ProfileWindow.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import PrivateText from "$lib/components/PrivateText.svelte"
  import AccountFrame from "$lib/design/AccountFrame.svelte"
  import Icon from "$lib/design/Icon.svelte"

  export let isPage: boolean = false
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

  type Action = "addGoogle" | "changeEmail" | "resetPassword" | "close"
  const dispatch: EventDispatcher<{ choose: Action }> = createEventDispatcher<{ choose: Action }>()
</script>

<AccountFrame
  {isPage}
  on:close={() => dispatch("choose", "close")}
  {takesFocus}
  title="Account settings"
>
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
</AccountFrame>

<style>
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
    margin-top: calc(-1 * var(--gap, 16px));
  }
  .changes {
    display: grid;
    gap: 14px;
  }
</style>
