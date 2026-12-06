<template>
  <div class="demo-shell">
    <aside class="demo-sidebar">
      <RouterLink :to="{ name: 'login' }" aria-label="Brisoft Desk — voltar ao login">
        <img :src="logo" alt="Brisoft Desk" width="132" />
      </RouterLink>
      <div class="demo-company">
        <i class="ri-store-2-line" aria-hidden="true"></i>
        <span><strong>Loja Horizonte</strong><small>Empresa fictícia</small></span>
      </div>
      <nav aria-label="Navegação da demonstração">
        <button v-for="tab in tabs" :key="tab.name" type="button"
          :aria-current="activeTab === tab.name ? 'page' : undefined" @click="selectTab(tab.name)">
          <i :class="tab.icon" aria-hidden="true"></i> {{ tab.name }}
        </button>
      </nav>
      <RouterLink class="demo-exit" :to="{ name: 'login' }">Sair da demonstração</RouterLink>
    </aside>

    <main class="demo-main">
      <div class="demo-banner">
        <span><i class="ri-flask-line" aria-hidden="true"></i> <strong>Modo demonstração</strong> · Dados fictícios</span>
        <button type="button" class="demo-link" @click="resetDemo">Reiniciar demo</button>
      </div>
      <header class="demo-heading">
        <div>
          <h1 ref="heading" tabindex="-1">{{ activeTab }}</h1>
          <p>{{ tabs.find(tab => tab.name === activeTab).description }}</p>
        </div>
        <button class="demo-primary" type="button" @click="simulateMessage">
          <i class="ri-chat-new-line" aria-hidden="true"></i> Simular mensagem
        </button>
      </header>
      <p class="demo-feedback" role="status">{{ feedback }}</p>

      <template v-if="activeTab === 'Dashboard'">
        <section class="demo-metrics" aria-label="Indicadores da operação">
          <article v-for="metric in metrics" :key="metric.label" class="demo-card demo-metric">
            <i :class="metric.icon" aria-hidden="true"></i>
            <span>{{ metric.label }}</span><strong>{{ metric.value }}</strong>
          </article>
        </section>
        <section class="demo-grid">
          <article class="demo-card">
            <h2>Atendimentos concluídos</h2>
            <p>Distribuição por departamento</p>
            <div v-for="department in departments" :key="department" class="demo-chart-row">
              <span>{{ department }}</span>
              <progress :value="departmentTotal(department)" :max="history.length || 1" :aria-label="department" />
              <strong>{{ departmentTotal(department) }}</strong>
            </div>
          </article>
          <article class="demo-card">
            <h2>Experimente um atendimento</h2>
            <ol class="demo-steps">
              <li>Simule uma mensagem e veja a triagem do chatbot.</li>
              <li>Assuma a conversa e envie uma resposta.</li>
              <li>Encerre o atendimento e veja o resultado no histórico.</li>
            </ol>
          </article>
        </section>
      </template>

      <section v-else-if="activeTab === 'Atendimentos' || activeTab === 'Histórico'" class="demo-inbox">
        <div class="demo-card demo-queue">
          <h2>{{ activeTab === 'Histórico' ? 'Conversas concluídas' : 'Fila de atendimento' }}</h2>
          <p v-if="!visibleTickets.length">Nenhuma conversa nesta lista.</p>
          <button v-for="ticket in visibleTickets" :key="ticket.id" type="button"
            :aria-pressed="selectedId === ticket.id" @click="selectTicket(ticket.id)">
            <span class="demo-avatar" aria-hidden="true">{{ ticket.customer[0] }}</span>
            <span>
              <strong>{{ ticket.customer }}</strong>
              <small>{{ ticket.department }} · {{ labels[ticket.status] }}</small>
            </span>
          </button>
        </div>
        <article v-if="selected" class="demo-card demo-conversation">
          <div class="demo-conversation-header">
            <div><h2>{{ selected.customer }}</h2><p>{{ selected.department }} · {{ labels[selected.status] }}</p></div>
            <button v-if="selected.status === 'waiting'" type="button" class="demo-primary" @click="assume">
              Assumir atendimento
            </button>
            <button v-else-if="selected.status === 'active'" type="button" class="demo-secondary" @click="finish">
              Encerrar atendimento
            </button>
          </div>
          <div class="demo-messages" ref="messageList" aria-label="Mensagens da conversa">
            <div v-for="(message, index) in selected.messages" :key="index" class="demo-message"
              :class="{ 'demo-message-agent': message.author === 'Você' }">
              <strong>{{ message.author }}</strong>
              <span>{{ message.text }}</span>
            </div>
          </div>
          <form v-if="selected.status === 'active'" class="demo-composer" @submit.prevent="sendReply">
            <div class="demo-tools">
              <button type="button" class="demo-link" @click="reply = 'Olá! Vou verificar isso para você.'">Usar resposta rápida</button>
              <label>Transferir para
                <select :value="selected.department" @change="transfer($event.target.value)">
                  <option v-for="department in departments" :key="department">{{ department }}</option>
                </select>
              </label>
            </div>
            <div class="demo-reply">
              <input v-model="reply" aria-label="Resposta ao cliente fictício" placeholder="Escreva sua resposta" maxlength="500" required />
              <button type="submit" class="demo-primary" :disabled="!reply.trim()">Enviar</button>
            </div>
          </form>
        </article>
        <article v-else class="demo-card demo-empty"><p>Selecione uma conversa para visualizar as mensagens.</p></article>
      </section>

      <section v-else class="demo-grid">
        <article class="demo-card">
          <h2><i class="ri-whatsapp-line" aria-hidden="true"></i> Canal WhatsApp</h2>
          <p><strong>Simulado</strong> · As mensagens ficam nesta sessão da demo.</p>
          <p>O chatbot apresenta opções e encaminha a conversa para o departamento escolhido.</p>
        </article>
        <article class="demo-card">
          <h2>Departamentos</h2>
          <ul class="demo-steps"><li v-for="department in departments" :key="department">{{ department }}</li></ul>
        </article>
      </section>
    </main>
  </div>
</template>

<script setup>
import { computed, nextTick, ref } from 'vue'
import logo from '@/assets/img/logo_tema_claro.png'

const tabs = [
  { name: 'Dashboard', icon: 'ri-dashboard-line', description: 'Volume e andamento dos atendimentos da Loja Horizonte.' },
  { name: 'Atendimentos', icon: 'ri-inbox-archive-line', description: 'Assuma, responda e encaminhe conversas da fila.' },
  { name: 'Histórico', icon: 'ri-history-line', description: 'Consulte as conversas que a equipe já concluiu.' },
  { name: 'Configurações', icon: 'ri-settings-3-line', description: 'Veja o canal e os departamentos usados na demonstração.' },
]
const departments = ['Comercial', 'Entregas', 'Suporte']
const labels = { waiting: 'Aguardando', active: 'Em atendimento', closed: 'Concluído' }

function sampleTickets() {
  return [
    { id: 1, customer: 'Camila Alves', department: 'Comercial', status: 'waiting', messages: [
      { author: 'Camila Alves', text: 'Olá! Vocês têm tinta acrílica branca?' },
      { author: 'Chatbot', text: 'Vou encaminhar sua mensagem para o nosso Comercial.' },
    ] },
    { id: 2, customer: 'Rafael Santos', department: 'Entregas', status: 'waiting', messages: [
      { author: 'Rafael Santos', text: 'Posso combinar um horário para receber meu pedido?' },
      { author: 'Chatbot', text: 'Certo, nossa equipe de Entregas vai atender você.' },
    ] },
    { id: 3, customer: 'Marina Costa', department: 'Suporte', status: 'closed', messages: [
      { author: 'Marina Costa', text: 'Como acompanho meu pedido?' },
      { author: 'Equipe', text: 'O andamento do pedido está disponível na área Meus Pedidos.' },
    ] },
    { id: 4, customer: 'Daniel Lima', department: 'Comercial', status: 'closed', messages: [
      { author: 'Daniel Lima', text: 'Qual é o horário da loja?' },
      { author: 'Equipe', text: 'Funcionamos de segunda a sábado, das 8h às 18h.' },
    ] },
  ]
}

const tickets = ref(sampleTickets())
const activeTab = ref('Dashboard')
const selectedId = ref(null)
const feedback = ref('')
const reply = ref('')
const heading = ref(null)
const messageList = ref(null)
let nextId = 5

const history = computed(() => tickets.value.filter(ticket => ticket.status === 'closed'))
const queue = computed(() => tickets.value.filter(ticket => ticket.status !== 'closed'))
const visibleTickets = computed(() => activeTab.value === 'Histórico' ? history.value : queue.value)
const selected = computed(() => visibleTickets.value.find(ticket => ticket.id === selectedId.value))
const metrics = computed(() => [
  { label: 'Recebidos', value: tickets.value.length, icon: 'ri-chat-3-line' },
  { label: 'Aguardando', value: tickets.value.filter(ticket => ticket.status === 'waiting').length, icon: 'ri-time-line' },
  { label: 'Em atendimento', value: tickets.value.filter(ticket => ticket.status === 'active').length, icon: 'ri-headphone-line' },
  { label: 'Concluídos', value: history.value.length, icon: 'ri-checkbox-circle-line' },
])

function departmentTotal(department) {
  return history.value.filter(ticket => ticket.department === department).length
}

function selectTicket(id) {
  selectedId.value = id
  reply.value = ''
}

async function selectTab(name, id = null) {
  activeTab.value = name
  selectTicket(id ?? visibleTickets.value[0]?.id)
  await nextTick()
  heading.value?.focus()
}

function simulateMessage() {
  const id = nextId++
  const customer = 'Beatriz Oliveira'
  tickets.value.unshift({ id, customer, department: 'Comercial', status: 'waiting', messages: [
    { author: customer, text: 'Oi! Vocês entregam no meu bairro?' },
    { author: 'Chatbot', text: 'Olá, Beatriz! Escolha uma opção: 1. Comercial · 2. Entregas · 3. Suporte.' },
    { author: customer, text: '1' },
    { author: 'Chatbot', text: 'Encaminhei você para o Comercial. Aguarde um atendente.' },
  ] })
  feedback.value = 'Mensagem simulada recebida e encaminhada ao Comercial.'
  selectTab('Atendimentos', id)
}

function assume() {
  selected.value.status = 'active'
  feedback.value = 'Você assumiu o atendimento. Envie uma resposta para continuar.'
}

async function sendReply() {
  const text = reply.value.trim()
  if (!text || selected.value?.status !== 'active') return
  selected.value.messages.push({ author: 'Você', text })
  reply.value = ''
  feedback.value = 'Resposta adicionada à conversa da demonstração.'
  await nextTick()
  if (messageList.value) messageList.value.scrollTop = messageList.value.scrollHeight
}

function transfer(department) {
  selected.value.department = department
  feedback.value = `Conversa transferida para ${department}.`
}

function finish() {
  const ticket = selected.value
  ticket.status = 'closed'
  feedback.value = 'Atendimento concluído e adicionado ao histórico.'
  selectTab('Histórico', ticket.id)
}

function resetDemo() {
  tickets.value = sampleTickets()
  nextId = 5
  feedback.value = 'Demonstração reiniciada.'
  selectTab('Dashboard')
}
</script>

<style scoped>
.demo-shell { display:grid; grid-template-columns:220px minmax(0,1fr); width:100%; height:100%; min-height:0; overflow:auto; background:#f4f7fa; color:#172033; }
.demo-sidebar { display:flex; flex-direction:column; gap:24px; padding:24px 16px; border-right:1px solid #dce5ed; background:#fff; }
.demo-sidebar img { display:block; margin:0 auto; max-width:100%; height:auto; }
.demo-company { display:flex; align-items:center; gap:10px; border-top:1px solid #e6edf1; padding:16px 4px 0; }
.demo-company i, .demo-metric i { display:grid; place-items:center; width:36px; height:36px; border-radius:10px; background:#e9f8f2; color:#08775a; flex:none; }
.demo-company small, .demo-queue small { display:block; margin-top:3px; color:#516477; }
.demo-sidebar nav { display:grid; gap:6px; }
.demo-sidebar nav button, .demo-queue button { display:flex; align-items:center; gap:10px; text-align:left; }
.demo-sidebar nav button { padding:10px; }
.demo-shell button { border:0; border-radius:8px; background:transparent; color:inherit; font:inherit; cursor:pointer; }
.demo-sidebar nav button[aria-current], .demo-queue button[aria-pressed="true"] { background:#e9f8f2; color:#07634b; }
.demo-exit { margin-top:auto; color:#07634b; text-decoration:underline; }
.demo-main { padding:clamp(16px,3vw,36px); width:100%; max-width:1450px; margin-inline:auto; }
.demo-banner, .demo-heading, .demo-conversation-header, .demo-tools { display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:12px; }
.demo-banner { background:#e9f8f2; color:#134b3d; border-radius:10px; padding:12px 14px; }
.demo-heading { margin-top:24px; }
.demo-heading h1 { font-size:clamp(1.55rem,3vw,2rem); margin:0; }
.demo-shell p { color:#516477; margin:6px 0; }
.demo-feedback { min-height:1.5em; margin:8px 0 12px !important; }
.demo-shell .demo-primary { background:#047857; color:white; padding:10px 14px; font-weight:650; }
.demo-primary:disabled { opacity:.55; cursor:default; }
.demo-shell .demo-link { color:#07634b; text-decoration:underline; text-underline-offset:3px; padding:4px 0; }
.demo-shell .demo-secondary { border:1px solid #cddadf; padding:8px 12px; }
.demo-metrics { display:grid; grid-template-columns:repeat(4,minmax(0,1fr)); gap:12px; margin-bottom:14px; }
.demo-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:14px; }
.demo-card { border:1px solid #dce5ed; border-radius:14px; padding:18px; background:#fff; min-width:0; }
.demo-card h2 { font-size:1.05rem; margin:0; }
.demo-metric { display:grid; gap:8px; }
.demo-metric strong { font-size:1.65rem; line-height:1.1; }
.demo-chart-row { display:grid; grid-template-columns:80px 1fr 22px; align-items:center; gap:8px; margin-top:12px; }
.demo-chart-row progress { width:100%; height:12px; accent-color:#059669; }
.demo-steps { padding-left:20px; margin:12px 0 0; }
.demo-steps li + li { margin-top:8px; }
.demo-inbox { display:grid; grid-template-columns:minmax(190px, .65fr) minmax(0, 1.65fr); align-items:start; gap:14px; }
.demo-queue button { width:100%; margin-top:10px; padding:10px 8px; }
.demo-avatar { display:grid; place-items:center; width:34px; height:34px; border-radius:50%; background:#eef2f6; flex:none; }
.demo-messages { display:grid; gap:9px; max-height:365px; overflow:auto; margin:16px 0 0; padding:12px; border-radius:10px; background:#f4f7fa; }
.demo-message { display:grid; gap:4px; justify-self:start; padding:9px 12px; border-radius:10px; background:#fff; overflow-wrap:anywhere; }
.demo-message strong { color:#07634b; font-size:.8rem; }
.demo-message-agent { justify-self:end; background:#e9f8f2; }
.demo-composer { margin-top:12px; }
.demo-tools label { display:flex; align-items:center; gap:8px; }
.demo-reply { display:flex; gap:8px; margin-top:8px; }
.demo-shell input, .demo-shell select { border:1px solid #cddadf; border-radius:8px; padding:8px; font:inherit; }
.demo-reply input { min-width:0; flex:1; }
.demo-empty { min-height:120px; display:grid; place-items:center; }
@media (max-width:820px) {
  .demo-shell { grid-template-columns:minmax(0,1fr); }
  .demo-sidebar { gap:12px; padding:12px 16px; border-right:0; border-bottom:1px solid #dce5ed; }
  .demo-sidebar img { margin:0; width:108px; }
  .demo-company { padding-top:8px; }
  .demo-sidebar nav { display:flex; flex-wrap:wrap; gap:4px; }
}
@media (max-width:580px) {
  .demo-grid, .demo-inbox { grid-template-columns:minmax(0,1fr); }
  .demo-metrics { grid-template-columns:repeat(2,minmax(0,1fr)); }
}
</style>
