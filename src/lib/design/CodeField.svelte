<script lang="ts">
  /**
   * The boxes to type a code in. They are a picture of one real field, which lies over them: so
   * pasting a code, or a phone filling in the one it received, simply works.
   */
  import { toBoxes, toPin } from "$lib/pin_input"

  export let value: string = ""
  export let label: string
  export let size: number = 6
  export let disabled: boolean = false
  /** Dots instead of the digits, also while they are typed: in streamer mode. */
  export let isHidden: boolean = false

  let isFocused: boolean = false

  function onInput(event: Event & { currentTarget: HTMLInputElement }) {
    value = toPin(event.currentTarget.value, size)
    event.currentTarget.value = value
  }
</script>

<div class="boxes" class:off={disabled}>
  {#each toBoxes(value, size) as digit, index}
    <span class="field code" class:now={isFocused && index === value.length}>
      {#if isFocused && index === value.length}<i />{:else}{isHidden && digit !== ""
          ? "•"
          : digit}{/if}
    </span>
  {/each}
  <input
    aria-label={label}
    autocomplete="one-time-code"
    {disabled}
    inputmode="numeric"
    on:blur={() => (isFocused = false)}
    on:focus={() => (isFocused = true)}
    on:input={onInput}
    type="text"
    {value}
  />
</div>

<style>
  .boxes {
    position: relative;
    display: flex;
    gap: 7.6px;
  }

  /* Over the boxes, and invisible. 16px: iPhones zoom in on fields with a smaller text */
  input {
    position: absolute;
    z-index: 1;
    inset: 0;
    width: 100%;
    opacity: 0;
    font-size: 16px;
  }
</style>
