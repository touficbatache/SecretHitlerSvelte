<script lang="ts">
  import TextButton from "$lib/components/TextButton.svelte"

  // Another way to go on, in small text under the buttons. Only its second part is a link.

  export let question: string
  export let disabled: boolean = false
</script>

<p class="question flex flex-wrap justify-center items-center text-sm text-center">
  <span>{question}</span>
  <TextButton {disabled} on:click><slot /></TextButton>
</p>
