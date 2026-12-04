<template>
  <div class="page">
    <AlerteBanniere :message="$t('alerte.titre')" />
    <button class="bouton" :class="{ 'bouton--actif': actif }" :style="{ color: couleur }">{{ $t('actions.enregistrer') }}</button>
    <p :style="{ marginTop: '12px' }">Bienvenue</p>
  </div>
</template>

<script setup>
import { ref } from 'vue';
import AlerteBanniere from './components/AlerteBanniere.vue';

// Une chaîne isolée n'est pas un contexte de style : elle n'est pas comptée.
const actif = ref(false);
const couleur = ref('#ff0000');
</script>

<style scoped>
.page {
  padding: var(--espace-m);
  color: var(--couleur-texte);
}
.bouton {
  background: var(--couleur-accent);
  border-radius: var(--rayon);
  color: #ffffff;
}
.bouton--actif {
  outline: 2px solid var(--couleur-focus);
}
</style>
