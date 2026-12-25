<script lang="ts">
  import ReadingWindow from "$lib/components/ReadingWindow.svelte"

  export let open: boolean = false
</script>

<ReadingWindow bind:open title="About">
  <p>
    This is a free, open-source adaptation of
    <a href="https://www.secrethitler.com" rel="noreferrer" target="_blank">Secret Hitler</a>, a
    board game by Goat, Wolf, &amp; Cabbage. It isn't affiliated with them or endorsed by them.
  </p>
  <p>
    The game was adapted for the screen: it's played online, and the app deals the roles, counts the
    votes and applies the rules.
  </p>
  <p>
    Like the original game, this app is under the
    <a
      href="https://creativecommons.org/licenses/by-nc-sa/4.0/"
      rel="license noreferrer"
      target="_blank">CC BY-NC-SA 4.0</a
    >
    licence. You can share it and change it for non-commercial purposes, if you credit the authors and
    keep the same licence.
  </p>
  <p>
    The source code is on GitHub:
    <a href="https://github.com/touficbatache/SecretHitlerSvelte" rel="noreferrer" target="_blank"
      >the app</a
    >
    and
    <a href="https://github.com/touficbatache/SecretHitlerFirebase" rel="noreferrer" target="_blank"
      >the server</a
    >.
  </p>
</ReadingWindow>

<style lang="postcss">
  a {
    @apply underline;
  }
</style>
