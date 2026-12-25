<script lang="ts">
  /** While the player is being signed out. */
  import Icon from "$lib/design/Icon.svelte"
  import Screen from "$lib/design/screens/Screen.svelte"
</script>

<Screen isCentered>
  <p class="waiting large" role="status"><Icon name="spinner" size={52} />Signing out...</p>
</Screen>
