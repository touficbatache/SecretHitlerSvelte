<script lang="ts">
  /** The window over My profile that changes the nickname. How it is saved is in routes/(home)/profile. */
  import { createEventDispatcher, type EventDispatcher, onMount } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import Over from "$lib/design/screens/Over.svelte"
  import TextField from "$lib/design/TextField.svelte"
  import { cleanNickname } from "$lib/nickname"

  export let name: string
  /** Saves the nickname, and resolves to why it couldn't, or to "". */
  export let save: (nickname: string) => Promise<string>

  const dispatch: EventDispatcher<{ close: null }> = createEventDispatcher<{ close: null }>()

  let nickname: string = name
  let error: string = ""
  let isSaving: boolean = false
  let form: HTMLFormElement

  onMount(() => form.querySelector("input")?.focus())

  async function submit() {
    if (isSaving) return
    isSaving = true
    error = await save(nickname)
    isSaving = false
    if (error === "") dispatch("close")
  }
</script>

<Over canDismiss={!isSaving} label="Edit nickname" on:close width={400}>
  <form bind:this={form} class="panel window" on:submit|preventDefault={submit}>
    <h2 class="e ts">Edit nickname</h2>
    <hr class="dots" />
    <div>
      <label class="ts" for="edit-nickname">Your nickname</label>
      <TextField
        bind:error
        bind:value={nickname}
        clean={cleanNickname}
        disabled={isSaving}
        hint={error === "" ? "2 to 10 letters or digits" : ""}
        id="edit-nickname"
      />
    </div>
    <button class="btn thin" class:busy={isSaving} disabled={isSaving} type="submit">
      {#if isSaving}<Icon name="spinner" size={22} />{/if}
      <span class="e">Save</span>
    </button>
    <button
      aria-label="Close"
      class="stamp close"
      disabled={isSaving}
      on:click={() => dispatch("close")}
      type="button"
    >
      <Icon name="close" size={22} />
    </button>
  </form>
</Over>

<style>
  label {
    display: block;
    margin: 18px 4px 6px;
    font-size: 18px;
    line-height: 1.25;
  }
  .btn {
    min-height: 54px;
    margin-top: 18px;
    padding: 8px 10px;
    font-size: 24px;
  }
</style>
