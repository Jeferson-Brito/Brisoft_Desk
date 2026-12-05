<script setup>
import { ref, watch } from 'vue'
import http from '@/api/http'

const company = ref(null)
const page = ref(1)
const companiesPage = ref(1)
const items = ref([])
const loading = ref(true)
const error = ref('')
const hasNext = ref(false)
const retry = ref(0)
const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

function selectCompany(value) {
  if (value) companiesPage.value = page.value
  company.value = value
  page.value = value ? 1 : companiesPage.value
}

watch([company, page, retry], async ([selected, current], _, onCleanup) => {
  const controller = new AbortController()
  onCleanup(() => controller.abort())
  loading.value = true
  error.value = ''
  items.value = []
  hasNext.value = false
  try {
    const path = selected ? '/platform/companies/' + selected.id + '/users' : '/platform/companies'
    const { data } = await http.get(path, { params: { page: current }, signal: controller.signal })
    if (controller.signal.aborted) return
    items.value = data.items
    hasNext.value = data.hasNext
  } catch (err) {
    if (!controller.signal.aborted) error.value = err.response?.data?.error || 'Não foi possível carregar os dados.'
  } finally {
    if (!controller.signal.aborted) loading.value = false
  }
}, { immediate: true })
</script>

<template>
  <main class="directory">
    <button v-if="company" @click="selectCompany(null)">← Empresas da plataforma</button>
    <h1>{{ company ? company.name : 'Empresas da plataforma' }}</h1>
    <p>{{ company ? 'Empresa cadastrada em ' + date.format(new Date(company.created_at)) : 'Selecione uma empresa para consultar os administradores e a equipe.' }}</p>
    <p v-if="loading" role="status">Carregando…</p>
    <div v-else-if="error" role="alert">{{ error }} <button @click="retry++">Tentar novamente</button></div>
    <div v-else-if="items.length" class="table-wrap">
      <table>
        <caption v-if="company">Usuários da empresa</caption>
        <thead><tr><th>{{ company ? 'Usuário' : 'Empresa' }}</th><template v-if="company"><th>E-mail</th><th>Perfil</th><th>Situação</th></template><th>Cadastro</th></tr></thead>
        <tbody><tr v-for="item in items" :key="item.id">
          <td><button v-if="!company" @click="selectCompany(item)">{{ item.name }}</button><template v-else>{{ item.name }}</template></td>
          <template v-if="company"><td>{{ item.email }}</td><td>{{ item.role }}</td><td>{{ item.is_active ? 'Ativo' : 'Inativo' }}</td></template>
          <td>{{ item.created_at ? date.format(new Date(item.created_at)) : 'Sem registro' }}</td>
        </tr></tbody>
      </table>
    </div>
    <p v-else>{{ company ? 'Nenhum usuário cadastrado nesta empresa.' : 'Nenhuma empresa cadastrada.' }}</p>
    <nav v-if="page > 1 || hasNext" aria-label="Paginação"><button :disabled="page <= 1 || loading" @click="page--">Anterior</button> Página {{ page }} <button :disabled="!hasNext || loading" @click="page++">Próxima</button></nav>
  </main>
</template>

<style scoped>
.directory { padding: clamp(16px, 3vw, 36px); width: 100%; min-width: 0; overflow: auto; color: #1e293b; }
h1 { font-size: 24px; margin: 16px 0 6px; }
p { color: #475569; }
.table-wrap { overflow-x: auto; background: white; border: 1px solid #dce4ed; border-radius: 12px; margin-top: 20px; }
table { border-collapse: collapse; width: 100%; text-align: left; }
th, td, caption { padding: 12px 16px; border-bottom: 1px solid #edf1f5; font-size: 14px; }
caption { text-align: left; font-weight: 600; }
button { color: #047857; background: white; border: 1px solid #cbd5e1; border-radius: 7px; padding: 6px 10px; cursor: pointer; font: inherit; }
button:disabled { color: #64748b; cursor: default; }
nav { display: flex; align-items: center; gap: 12px; margin-top: 16px; }
</style>
