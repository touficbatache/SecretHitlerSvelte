<script lang="ts">
  /** My account: the player's email, phone number and Google account, and what they can change. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import Window from "$lib/design/Window.svelte"

  export let email: string
  export let phone: string = ""
  /** The email of their Google account, or "added" without one. */
  export let google: string = ""
  export let hasPassword: boolean = false
  /** Google refuses to sign anyone in inside a chat app. */
  export let canAddGoogle: boolean = true
  /** What was just changed. */
  export let notice: string = ""
  export let error: string = ""
  /** What is being done, for the button that started it. */
  export let doing: "addGoogle" | "resetPassword" | undefined = undefined

  type Action = "addGoogle" | "changeEmail" | "resetPassword" | "back"
  const dispatch: EventDispatcher<{ choose: Action }> = createEventDispatcher<{ choose: Action }>()
</script>

<Window canClose={false} title="My account">
  <dl class="account">
    <div>
      <dt>Email:</dt>
      <dd>{email}</dd>
    </div>
    {#if phone !== ""}<div>
        <dt>Phone:</dt>
        <dd>{phone}</dd>
      </div>{/if}
    {#if google !== ""}<div>
        <dt>Google:</dt>
        <dd>{google}</dd>
      </div>{/if}
  </dl>
  <p class="account-news" role="status">{notice}</p>
  {#if error !== ""}<p class="account-news error" role="alert">Error: {error}</p>{/if}
  <div class="account-buttons">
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
    <button class="btn dark thin" on:click={() => dispatch("choose", "back")} type="button"
      ><span class="e">Back</span></button
    >
  </div>
</Window>
