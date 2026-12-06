<template>
  <div class="terms-acceptance">
    <div class="terms-choice">
      <input :id="id" v-model="accepted" type="checkbox" required :disabled="disabled" />
      <label :for="id">Li e aceito os Termos de Uso.</label>
    </div>
    <div class="terms-documents">
      <RouterLink :to="{ name: 'terms_of_use' }" target="_blank" rel="noopener">Ler os Termos de Uso</RouterLink>
      <RouterLink :to="{ name: 'privacy_policy' }" target="_blank" rel="noopener">Política de Privacidade</RouterLink>
    </div>
  </div>
</template>

<script setup>
import { useId } from 'vue'

defineProps({ disabled: Boolean })
const accepted = defineModel({ type: Boolean, required: true })
const id = useId()
</script>

<style scoped>
.terms-acceptance { text-align: left; color: #334155; font-size: .8125rem; }
.terms-choice { display: flex; align-items: center; gap: 8px; }
.terms-choice input { width: 17px; height: 17px; flex: none; margin: 0; accent-color: #047857; }
.terms-choice label { margin: 0; color: inherit; font-size: inherit; cursor: pointer; }
.terms-documents { display: flex; flex-wrap: wrap; gap: 4px 12px; margin: 6px 0 0 25px; }
.terms-documents a { color: #047857; text-decoration: underline; }
</style>
