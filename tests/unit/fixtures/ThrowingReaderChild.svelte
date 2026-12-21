<script lang="ts">
  function fail(): never {
    throw new Error('Simulated reader render failure');
  }

  const value = fail();
</script>

<p>{value}</p>
