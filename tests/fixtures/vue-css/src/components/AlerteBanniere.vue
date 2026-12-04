<template>
  <div class="banniere">{{ message }}</div>
</template>

<script setup>
defineProps({ message: String });
</script>

<style scoped>
.banniere {
  background-color: var(--couleur-alerte, #fff4e5);
  color: #92400e;
  padding: 8px 12px;
  border-radius: 4px;
}
</style>
