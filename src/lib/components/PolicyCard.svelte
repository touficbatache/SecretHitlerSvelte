<!-- OLD LOOK: only the old look uses this file (see docs/old-look.md) -->
<script lang="ts">
  export let policy: string
</script>

<div
  class="w-full aspect-[5/7] rounded-[6.5%] bg-cover bg-center shadow-[0_6px_16px_rgba(0,0,0,0.5)]"
  class:bg-policy-liberal={policy === "liberal"}
  class:bg-policy-fascist={policy === "fascist"}
/>
