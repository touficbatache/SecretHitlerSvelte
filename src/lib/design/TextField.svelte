<script lang="ts">
  /**
   * A line to type in. With `saved`, the value the server has, a change shows two buttons: undo it,
   * or save it.
   */
  import { createEventDispatcher, type EventDispatcher } from "svelte"

  import Icon from "$lib/design/Icon.svelte"
  import { isComposing } from "$lib/nickname"

  export let value: string = ""
  /** What it is for, when no <label> says it. */
  export let label: string | undefined = undefined
  export let id: string | undefined = undefined
  export let placeholder: string | undefined = undefined
  export let type: "text" | "tel" | "email" | "password" = "text"
  /** What a password manager may fill in: "email", "current-password" or "new-password". */
  export let autocomplete: string | undefined = undefined
  /** A line of help under the field. */
  export let hint: string = ""
  export let saved: string | undefined = undefined
  /** Being saved. */
  export let disabled: boolean = false
  /** What is kept of the typed text. */
  export let clean: (text: string) => string = (text) => text
  /** Why it couldn't be saved. */
  export let error: string = ""
  let classes: string = ""
  export { classes as class }

  const dispatch: EventDispatcher<{ save: string }> = createEventDispatcher<{ save: string }>()

  $: hasChanged = saved !== undefined && value !== saved

  function onInput(event: Event & { currentTarget: HTMLInputElement }) {
    const field: HTMLInputElement = event.currentTarget
    // A letter still being composed, in Chinese for example, must not be touched
    value = isComposing(event) ? field.value : clean(field.value)
    if (field.value !== value) field.value = value
    error = ""
  }

  function undo() {
    value = saved ?? ""
    error = ""
  }

  function save() {
    if (hasChanged && value !== "") dispatch("save", value)
  }
</script>

<div class="field {classes}" class:off={disabled} class:wrong={error !== ""}>
  <input
    aria-invalid={error !== ""}
    aria-label={label}
    autocapitalize="none"
    {autocomplete}
    dir="auto"
    {disabled}
    {id}
    on:compositionend={onInput}
    on:input={onInput}
    on:keydown={(event) => event.key === "Enter" && !event.isComposing && save()}
    {placeholder}
    {type}
    {value}
  />
  {#if hasChanged}
    <button aria-label="Undo" class="stamp small" {disabled} on:click={undo} type="button">
      <Icon name="undo" size={19} />
    </button>
    {#if value !== ""}
      <button aria-label="Save" class="btn small square" {disabled} on:click={save} type="button">
        <Icon name="check" size={21} />
      </button>
    {/if}
  {/if}
</div>
{#if hint !== ""}<p class="hint">{hint}</p>{/if}
{#if error !== ""}<p class="error" role="alert">Error: {error}</p>{/if}
