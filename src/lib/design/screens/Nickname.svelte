<script lang="ts">
  /** Asks a newcomer for a nickname. It can't be closed. What Save does is in +layout.svelte. */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { cleanNickname } from "$lib/nickname"

  export let nickname: string = ""
  export let error: string = ""
  export let isSaving: boolean = false

  const dispatch: EventDispatcher<{ save: null }> = createEventDispatcher<{ save: null }>()
</script>

<Over canDismiss={false} label="Choose a nickname">
  <form class="panel" on:submit|preventDefault={() => !isSaving && dispatch("save")}>
    <p>Your teammates still can't recognize you!</p>
    <p>Choose a nickname 😎</p>
    <div>
      <label for="new-nickname">Your nickname</label>
      <TextField
        bind:error
        bind:value={nickname}
        clean={cleanNickname}
        disabled={isSaving}
        hint={error === "" ? "2 to 10 letters or digits" : ""}
        id="new-nickname"
      />
    </div>
    <button class="btn" class:busy={isSaving} disabled={isSaving} type="submit">
      {#if isSaving}<Icon name="spinner" size={22} />{/if}
      <span class="e">Save</span>
    </button>
  </form>
</Over>

<style>
  form {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
    padding-bottom: 28px;
  }
  p {
    margin: 0;
    font-size: 18px;
    line-height: 24px;
  }
  label {
    display: block;
    margin: 6px 4px 5px;
    font-size: 17px;
    line-height: 22px;
  }
  .btn {
    margin-top: 6px;
  }
</style>
