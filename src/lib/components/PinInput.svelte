<script lang="ts">
  import { clickOutside } from "$lib/click_outside"
  import { isInNewAccountScreen } from "$lib/design/account_look"
  import { addDigits, afterBackspace, afterInput, boxToFocus, toBoxes, toPin } from "$lib/pin_input"

  export let activeClass: string
  /** What the browser may fill in. By default, the code of a text message that just arrived. */
  export let autocomplete: string = "one-time-code"
  export let hidden: boolean = false
  /**
   * Dots while it is typed. Not as a password, like `hidden`: phones show the last character of those
   * for a moment, and browsers offer to save them.
   */
  export let isMasked: boolean = false
  export let inactiveClass: string
  export let isEnabled: boolean = true
  export let pin: string
  export let size: number = 6

  const isNewLook: boolean = isInNewAccountScreen()

  // This instance's own boxes: nothing is looked up in the page, where another PinInput may be
  let inputs: HTMLInputElement[] = []
  let activeIndex: number | undefined = undefined

  $: if (!isEnabled) {
    onBlur()
  }

  // The pin is a string of at most `size` digits, whether it was typed here or given by the parent
  $: pin = toPin(pin, size)

  $: boxes = toBoxes(pin, size)

  // Only this box takes the focus, so Tab enters the field in the right place and leaves it
  $: focusIndex = boxToFocus(pin, size)

  function updateActive() {
    inputs[boxToFocus(pin, size)]?.focus()
  }

  function onBlur() {
    if (activeIndex !== undefined) {
      inputs[activeIndex]?.blur()
    }
    activeIndex = undefined
  }

  function handleFocus(index: number) {
    if (!isEnabled) {
      inputs[index]?.blur()
      return
    }
    const target: number = boxToFocus(pin, size)
    if (index !== target) {
      inputs[target]?.focus()
      return
    }
    activeIndex = index
  }

  function handleBlur(event: FocusEvent) {
    // Going from one box to another isn't leaving the field
    if (inputs.includes(event.relatedTarget as HTMLInputElement)) return
    activeIndex = undefined
  }

  function handleInput(event: Event & { currentTarget: HTMLInputElement }, index: number) {
    const input: HTMLInputElement = event.currentTarget
    if (isEnabled) {
      pin = afterInput(pin, size, index, input.value, (event as Partial<InputEvent>).data)
    }
    // A box only ever shows its own digit, whatever was typed or filled into it
    input.value = pin.charAt(index)
    updateActive()
  }

  function removeLastDigit(event: Event) {
    event.preventDefault()
    pin = afterBackspace(pin)
    updateActive()
  }

  function handleKeydown(event: KeyboardEvent) {
    if (isEnabled && event.key === "Backspace") {
      removeLastDigit(event)
    }
  }

  function handleBeforeInput(event: InputEvent, index: number) {
    // For keyboards that delete without a Backspace keydown. A box with a digit is handled by
    // its input event, but nothing follows in an empty box, where the digit to remove is the
    // one before.
    if (isEnabled && event.inputType === "deleteContentBackward" && pin.charAt(index) === "") {
      removeLastDigit(event)
    }
  }

  function handlePaste(event: ClipboardEvent) {
    event.preventDefault()
    if (!isEnabled) return
    pin = addDigits(pin, event.clipboardData?.getData("text") ?? "", size)
    updateActive()
  }
</script>

<!-- Clicking anywhere focuses the next empty input, a shortcut for pointer users: keyboard and
  assistive technology users reach the inputs directly, so the wrapper itself is presentational -->
<div
  class="w-full flex justify-between gap-2 {$$props.class}"
  class:cursor-pointer={isEnabled}
  role="presentation"
  on:click={isEnabled ? updateActive : onBlur}
  use:clickOutside={{ callback: onBlur }}
>
  <!-- Text inputs, not number inputs: those accept "e", "+" and "-", change with the mouse wheel
    and ignore maxlength. There is no maxlength either, so a whole code can be filled into one box -->
  {#each boxes as digit, index}
    <input
      bind:this={inputs[index]}
      aria-label="Digit {index + 1} of {size}"
      autocomplete={isEnabled ? autocomplete : "off"}
      class:masked={isMasked}
      class={isNewLook
        ? `field code digit-box ${activeIndex === index ? "now" : ""}`
        : `outline-none appearance-none inline w-10 h-12 rounded-lg text-2xl text-center transition-colors duration-300 ease-out ${
            activeIndex === index ? activeClass : inactiveClass
          }`}
      inputmode="numeric"
      on:beforeinput={(e) => handleBeforeInput(e, index)}
      on:blur={handleBlur}
      on:focus={() => handleFocus(index)}
      on:input={(e) => handleInput(e, index)}
      on:keydown={handleKeydown}
      on:paste={handlePaste}
      pattern="[0-9]*"
      readonly={!isEnabled}
      tabindex={isEnabled && index === focusIndex ? 0 : -1}
      type={hidden ? "password" : "text"}
      value={digit}
    />
  {/each}
</div>

<style>
  .digit-box {
    width: 0;
    padding: 0;
    border: 0;
    text-align: center;
  }
  .masked {
    -webkit-text-security: disc;
  }
</style>
