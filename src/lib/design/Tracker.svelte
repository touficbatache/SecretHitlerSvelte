<script lang="ts">
  /** The election tracker. Its token slides when the number of failed governments changes. */
  export let fails: 0 | 1 | 2 | 3 = 0
</script>

<div
  aria-label="Election tracker: {fails} failed {fails === 1 ? 'government' : 'governments'}"
  class="tracker"
  data-fails={fails}
  role="img"
>
  <i />
</div>
