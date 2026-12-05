<template>
  <Teleport to="body">
    <div v-if="active" class="context-tour" role="dialog" aria-modal="true" :aria-label="`Guia da tela: ${current[1]}`">
      <div class="context-tour-dimmer" :style="dimmerStyle" aria-hidden="true"></div>
      <div v-if="targetRect" class="context-tour-focus" :style="focusStyle" aria-hidden="true"></div>
      <section ref="cardRef" class="context-tour-card" :style="cardStyle">
        <div class="context-tour-topline">
          <span>GUIA DESTA TELA</span>
          <button type="button" aria-label="Fechar guia" @click="finish"><i class="ri-close-line"></i></button>
        </div>
        <div class="context-tour-progress"><i :style="{ width: `${progress}%` }"></i></div>
        <Transition name="context-copy" mode="out-in" @after-enter="updateTarget">
          <div :key="`${context}:${index}`" class="context-tour-copy">
            <small>Etapa {{ index + 1 }} de {{ currentSteps.length }}</small>
            <h2>{{ current[1] }}</h2>
            <p>{{ current[2] }}</p>
          </div>
        </Transition>
        <footer>
          <button v-if="index > 0" class="context-tour-secondary" type="button" @click="index--">Voltar</button>
          <button class="context-tour-skip" type="button" @click="finish">Pular</button>
          <button class="context-tour-next" type="button" @click="next">
            {{ index === currentSteps.length - 1 ? 'Concluir' : 'Próximo' }}
            <i :class="index === currentSteps.length - 1 ? 'ri-check-line' : 'ri-arrow-right-line'"></i>
          </button>
        </footer>
      </section>
    </div>
  </Teleport>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore } from '@/stores/auth.store'
import { useUiStore } from '@/stores/ui.store'

const route = useRoute()
const auth = useAuthStore()
const ui = useUiStore()

const guides = {
  dashboard: [
    ['guide-dashboard-purpose', 'Visão geral do atendimento', 'O Dashboard reúne os principais indicadores da operação para você acompanhar volume, tempo de espera, qualidade e desempenho da equipe.'],
    ['guide-dashboard-period', 'Escolha o período', 'Altere o mês e, se tiver permissão, filtre por departamento para comparar os resultados da operação.'],
    ['guide-dashboard-live', 'Veja a fila agora', 'Este quadro mostra quantas conversas aguardam, a maior espera e quantos atendimentos estão em andamento.'],
    ['guide-dashboard-kpis', 'Leia os indicadores principais', 'Os cartões resumem volume, conclusões, tempos, SLA e satisfação. As variações comparam com o período anterior.'],
    ['guide-dashboard-trend', 'Acompanhe o movimento diário', 'O gráfico compara conversas recebidas e atendimentos concluídos dia a dia.'],
    ['guide-dashboard-attention', 'Priorize pontos de atenção', 'Alertas ajudam a encontrar espera acima do prazo ou mudanças na satisfação.'],
    ['guide-dashboard-management', 'Compare equipes e atendentes', 'A tabela detalha os resultados por departamento ou por atendente. Selecione um setor para aprofundar a análise.']
  ],
  'atendimentos:fila': [
    ['guide-queue-purpose', 'Atendimentos ao cliente', 'Esta é a área para acompanhar e responder conversas de clientes. A fila organiza os contatos que precisam de atenção da equipe.'],
    ['guide-queue-filter', 'Filtre a fila', 'Filtre por departamento ou tipo de contato e escolha como ordenar as conversas.'],
    ['guide-queue-tabs', 'Separe os tipos de atendimento', 'Use Aguardando, Grupos e Em atendimento para alternar entre as filas. Cada aba tem um guia próprio na primeira visita.'],
    ['guide-queue-list', 'Escolha uma conversa', 'A lista mostra as conversas disponíveis e os sinais de novas mensagens. Selecione uma para abrir o atendimento.'],
    ['guide-ticket-chat', 'Atenda o cliente', 'Leia as mensagens, responda e use as ações do cabeçalho para acompanhar ou encerrar o atendimento.'],
    ['guide-ticket-chat', 'Consulte os dados do contato', 'Clique no nome do contato no cabeçalho da conversa para abrir os detalhes e as anotações relacionadas.']
  ],
  'conversas-internas': [
    ['guide-internal-purpose', 'Conversas internas', 'Use este espaço para a comunicação entre colaboradores, em conversas diretas ou canais. Essas mensagens ficam separadas dos atendimentos aos clientes.'],
    ['guide-internal-search', 'Encontre conversas e colegas', 'Pesquise pelo nome de uma pessoa ou por uma conversa da equipe.'],
    ['guide-internal-filters', 'Filtre o mensageiro', 'Alterne entre chats, canais, pessoas e conversas não lidas. Cada filtro terá uma explicação rápida na primeira visita.'],
    ['guide-internal-list', 'Abra uma conversa interna', 'A lista reúne conversas recentes da equipe; a contagem indica mensagens ainda não lidas.'],
    ['guide-internal-new', 'Inicie uma conversa', 'Use este botão para chamar uma pessoa ou criar uma conversa em grupo.'],
    ['guide-internal-chat', 'Converse com a equipe', 'Envie mensagens internas e compartilhe informações sem misturá-las ao atendimento do cliente.']
  ],
  'atendimentos:aguardando': [['guide-queue-tabs', 'Fila de espera', 'Esta subaba reúne os clientes que aguardam o início do atendimento. O contador mostra quantas conversas estão pendentes.'], ['guide-queue-list', 'Atenda por ordem de prioridade', 'Abra uma conversa para responder ao cliente. Use os filtros quando precisar limitar a fila por departamento ou tipo de contato.']],
  'atendimentos:grupos': [
    ['guide-queue-tabs', 'Fila de grupos', 'Esta subaba reúne conversas de grupos do WhatsApp. O contador mostra quantos grupos estão disponíveis.'],
    ['guide-queue-list', 'Abra um grupo', 'Selecione um grupo para consultar as mensagens e responder pela equipe.']
  ],
  'atendimentos:em_atendimento': [
    ['guide-queue-tabs', 'Atendimentos em andamento', 'Aqui você encontra conversas que já estão sendo tratadas por alguém da equipe.'],
    ['guide-queue-list', 'Acompanhe uma conversa', 'Abra um item para ver o histórico e o responsável atual pelo atendimento.']
  ],
  'conversas-internas:all': [['guide-internal-filters', 'Todos os chats internos', 'Esta aba mostra os canais e conversas diretas da equipe em uma lista única.'], ['guide-internal-list', 'Continue uma conversa', 'Selecione um item para acompanhar as mensagens e responder aos colegas.']],
  'conversas-internas:channels': [['guide-internal-filters', 'Canais da equipe', 'Veja os espaços coletivos, como o canal geral e os canais dos departamentos.'], ['guide-internal-list', 'Entre em um canal', 'Selecione um canal para ler os recados e participar da conversa.']],
  'conversas-internas:direct': [['guide-internal-filters', 'Conversas com pessoas', 'Este filtro mostra conversas diretas entre você e outros colaboradores.'], ['guide-internal-list', 'Abra uma pessoa', 'Selecione um colega para consultar ou continuar a conversa.']],
  'conversas-internas:unread': [['guide-internal-filters', 'Mensagens não lidas', 'Use esta aba para localizar conversas da equipe que ainda têm mensagens pendentes de leitura.'], ['guide-internal-list', 'Marque como lida', 'Abra uma conversa para acompanhar as mensagens novas.']],
  historico: [
    ['guide-history-purpose', 'Histórico de atendimentos', 'Consulte conversas que já foram encerradas para revisar mensagens, localizar protocolos e recuperar informações de atendimentos anteriores.'],
    ['guide-history-search', 'Pesquise conversas encerradas', 'Busque pelo nome, telefone ou protocolo para localizar um atendimento anterior.'],
    ['guide-history-filter', 'Refine a busca', 'Combine período, departamento, atendente e avaliação para encontrar registros específicos.'],
    ['guide-history-table', 'Consulte o histórico', 'Abra uma linha para revisar as mensagens e os dados daquele atendimento.'],
    ['guide-history-pagination', 'Navegue pelos resultados', 'Use a paginação para percorrer as conversas encontradas.']
  ],
  contatos: [
    ['guide-contacts-purpose', 'Cadastro de contatos', 'Esta aba centraliza os cadastros de clientes e funcionários usados para identificar pessoas nas conversas e nos atendimentos.'],
    ['guide-contacts-toolbar', 'Busque ou cadastre contatos', 'Pesquise registros existentes. Administradores e supervisores também podem importar uma planilha.'],
    ['guide-contacts-tabs', 'Alterne entre clientes e funcionários', 'A lista pode mostrar clientes ou colaboradores. Cada aba tem uma explicação própria na primeira visita.'],
    ['guide-contacts-table', 'Consulte os dados', 'A tabela reúne telefone, e-mail, canal e status; use as ações da linha para editar um contato.']
  ],
  'contatos:customers': [['guide-contacts-tabs', 'Lista de clientes', 'Esta subaba contém os clientes vinculados aos atendimentos. Use Novo contato para cadastrar um cliente.'], ['guide-contacts-table', 'Dados do cliente', 'Consulte telefone, e-mail e canal para manter o cadastro atualizado.']],
  'contatos:employees': [['guide-contacts-tabs', 'Lista de funcionários', 'Use esta subaba para localizar colaboradores cadastrados como contatos internos.'], ['guide-contacts-table', 'Dados do funcionário', 'O telefone e as informações do registro ajudam a identificar contatos da equipe.']],
  'mensagens-rapidas': [
    ['guide-quick-purpose', 'Mensagens rápidas', 'Aqui ficam respostas prontas que a equipe pode reutilizar durante os atendimentos para responder com mais agilidade e manter uma comunicação consistente.'],
    ['guide-quick-search', 'Encontre uma resposta', 'Pesquise pelo título, conteúdo ou atalho da mensagem.'],
    ['guide-quick-filter', 'Filtre e ordene', 'Refine por status e disponibilidade global ou departamental e escolha a ordenação.'],
    ['guide-quick-categories', 'Navegue por categorias', 'As categorias ajudam a separar respostas por assunto.'],
    ['guide-quick-cards', 'Use uma resposta pronta', 'Copie a mensagem ou o atalho. Quem tem permissão também pode editar ou excluir os modelos.']
  ],
  desempenho: [
    ['guide-performance-filters', 'Desempenho da operação', 'Acompanhe métricas de produtividade, tempo de atendimento, cumprimento de SLA e satisfação para entender os resultados da equipe.'],
    ['guide-performance-filters', 'Selecione a análise', 'Escolha mês, departamento ou atendente para consultar o período desejado.'],
    ['guide-performance-kpis', 'Leia os indicadores', 'Os cartões resumem volume, conclusão, tempos, SLA e nota média, comparando com o mês anterior.'],
    ['guide-performance-trend', 'Veja a evolução diária', 'O gráfico compara entradas e conclusões ao longo do mês.'],
    ['guide-performance-table', 'Compare atendentes', 'A tabela detalha produtividade, tempo médio, SLA e satisfação por pessoa.']
  ],
  'configuracoes:conexoes': [['guide-settings-content', 'Conexões do WhatsApp', 'Esta seção conecta e organiza as contas de WhatsApp usadas pela empresa para receber e distribuir atendimentos.'], ['guide-settings-content', 'Gerencie as conexões', 'Consulte o status da conexão e use as ações disponíveis para administrar os números de WhatsApp da operação.'], ['guide-settings-nav', 'Outras configurações', 'Use este menu para acessar os dados da empresa e os departamentos, conforme seu nível de acesso.']],
  'configuracoes:geral': [['guide-settings-content', 'Informações da empresa', 'Mantenha aqui os dados que identificam a empresa e o espaço de trabalho dentro da plataforma.'], ['guide-settings-content', 'Edite os dados', 'Atualize as informações da empresa e salve para aplicar as alterações.'], ['guide-settings-nav', 'Outras configurações', 'O menu também permite gerenciar as conexões do WhatsApp e os departamentos disponíveis.']],
  'configuracoes:departamentos': [['guide-settings-content', 'Departamentos de atendimento', 'Crie e organize departamentos para separar filas, definir responsabilidades e facilitar a distribuição dos atendimentos.'], ['guide-settings-content', 'Organize as filas', 'Use as ações desta seção para criar e manter departamentos usados pela equipe.'], ['guide-settings-nav', 'Acesse outras configurações', 'Use este menu para alternar entre departamentos, dados da empresa e conexões do WhatsApp.']],
  'configuracoes:bot': [['guide-settings-content', 'Chatbot de atendimento', 'Configure o atendimento automático que recebe os clientes, orienta as primeiras respostas e encaminha cada conversa para a equipe.'], ['guide-bot-tabs', 'Seções do chatbot', 'As opções no topo separam os ajustes gerais, as automações, o comportamento por inatividade e as mensagens.'], ['guide-settings-content', 'Configure o fluxo inicial', 'Ajuste as respostas iniciais e a triagem para orientar quem entra em contato.']],
  'configuracoes:bot:overview': [['guide-bot-tabs', 'Visão geral do bot', 'Ative ou desative o chatbot e defina o departamento padrão e os prazos gerais.'], ['guide-settings-content', 'Parâmetros principais', 'Configure como o atendimento automático começa e por quanto tempo pode ser retomado.']],
  'configuracoes:bot:automation': [['guide-bot-tabs', 'Fluxo e automações', 'Defina como o bot identifica respostas, encaminha conversas e lida com entradas inválidas.'], ['guide-settings-content', 'Regras de automação', 'Revise limites e comportamentos para que o fluxo encaminhe o cliente corretamente.']],
  'configuracoes:bot:inactivity': [['guide-bot-tabs', 'Inatividade', 'Configure o que acontece quando o cliente para de responder durante a conversa.'], ['guide-settings-content', 'Encerramento por inatividade', 'Defina prazos de encerramento e quando solicitar uma avaliação.']],
  'configuracoes:bot:messages': [['guide-bot-tabs', 'Mensagens do bot', 'Escolha os textos automáticos que o cliente recebe ao longo da triagem.'], ['guide-settings-content', 'Revise os textos', 'Adapte as mensagens para a linguagem e as orientações da sua empresa.']],
  usuarios: [['guide-users-purpose', 'Usuários e acessos', 'Esta área permite administrar quem pode entrar na plataforma e quais permissões cada pessoa da equipe terá.'], ['guide-users-actions', 'Cadastre pessoas da equipe', 'Use Novo Usuário para adicionar alguém e definir o perfil de acesso adequado.'], ['guide-users-search', 'Localize um usuário', 'Pesquise para encontrar rapidamente alguém já cadastrado.'], ['guide-users-table', 'Revise acessos', 'A tabela mostra os membros da equipe e oferece ações para editar ou remover acessos.']],
  perfil: [['guide-profile-purpose', 'Seu perfil', 'Gerencie seus dados pessoais e as informações de acesso da sua própria conta.'], ['guide-profile-form', 'Atualize seus dados', 'Edite seus dados pessoais e salve as alterações.'], ['guide-profile-password', 'Troque sua senha', 'Use a seção de senha para atualizar as credenciais da sua conta.']]
}

const active = ref(false)
const context = ref('')
const index = ref(0)
const targetRect = ref(null)
const cardRef = ref(null)
const cardStyle = ref({})
const viewport = ref({ width: window.innerWidth, height: window.innerHeight })
let frame = 0
let routeTimer = null
const currentSteps = computed(() => guides[context.value] || [])
const current = computed(() => currentSteps.value[index.value] || currentSteps.value[0] || { title: '', description: '', target: '' })
const progress = computed(() => currentSteps.value.length ? ((index.value + 1) / currentSteps.value.length) * 100 : 0)
const focusStyle = computed(() => targetRect.value ? { left: `${targetRect.value.left - 5}px`, top: `${targetRect.value.top - 5}px`, width: `${targetRect.value.width + 10}px`, height: `${targetRect.value.height + 10}px` } : {})
const dimmerStyle = computed(() => {
  const r = targetRect.value
  if (!r) return { clipPath: 'none' }
  const l = Math.max(0, r.left - 9), t = Math.max(0, r.top - 9), right = Math.min(viewport.value.width, r.right + 9), bottom = Math.min(viewport.value.height, r.bottom + 9)
  return { clipPath: `polygon(evenodd, 0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${l}px ${t}px, ${l}px ${bottom}px, ${right}px ${bottom}px, ${right}px ${t}px, ${l}px ${t}px)` }
})

function storageKey() { return `brisoft_context_tours_${auth.user?.id || 'local'}` }
function seenContexts() { try { return JSON.parse(localStorage.getItem(storageKey()) || '[]') } catch { return [] } }
function markSeen(key) { try { const seen = new Set(seenContexts()); seen.add(key); localStorage.setItem(storageKey(), JSON.stringify([...seen])) } catch {} }
function routeContext() {
  if (route.path === '/dashboard') return 'dashboard'
  if (route.path === '/atendimentos') return ui.activeChatModuleTab === 'conversas_internas' ? 'conversas-internas' : 'atendimentos:fila'
  if (route.path === '/historico') return 'historico'
  if (route.path === '/clientes') return 'contatos'
  if (route.path === '/mensagens-rapidas') return 'mensagens-rapidas'
  if (route.path === '/desempenho') return 'desempenho'
  if (route.path === '/configuracoes') return 'configuracoes:conexoes'
  if (route.path === '/configuracao-ia') return 'configuracoes:bot:overview'
  if (route.path === '/usuarios') return 'usuarios'
  if (route.path === '/perfil') return 'perfil'
  return ''
}
function activeRouteContext() {
  let selector = ''
  if (route.path === '/atendimentos') {
    selector = ui.activeChatModuleTab === 'conversas_internas'
      ? '.messenger-filters [data-tour-context].active'
      : '.queue-status-tab.active'
  } else if (route.path === '/clientes') {
    selector = '.contacts-tabs-bar button.active'
  } else if (route.path === '/configuracoes') {
    selector = '.settings-nav-item.active'
  } else if (route.path === '/configuracao-ia') {
    selector = '.bot-subnav-item.active'
  }
  const selected = selector && document.querySelector(selector)?.getAttribute('data-tour-context')
  return selected || routeContext()
}

function updateTarget() {
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(() => {
    if (!active.value) return
    const targetName = current.value?.[0]
    const element = targetName ? document.querySelector(`[data-tour="${targetName}"]`) : null
    if (!element) { targetRect.value = null; cardStyle.value = {}; return }
    const rect = element.getBoundingClientRect()
    targetRect.value = rect.width && rect.height ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom, width: rect.width, height: rect.height } : null
    nextTick(() => requestAnimationFrame(positionCard))
  })
}
function setCardPosition(left, top) {
  cardStyle.value = { left: `${left}px`, top: `${top}px`, bottom: 'auto', transform: 'none' }
}
function positionCard() {
  const target = targetRect.value
  const card = cardRef.value
  if (!active.value || !target || !card) { cardStyle.value = {}; return }

  const margin = 14
  const gap = 16
  const vw = window.innerWidth
  const vh = window.innerHeight
  const bounds = card.getBoundingClientRect()
  const width = bounds.width
  const height = bounds.height
  const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max))
  const centeredTop = clamp(target.top + target.height / 2 - height / 2, margin, vh - height - margin)
  const canFitRight = target.right + gap + width <= vw - margin
  const canFitLeft = target.left - gap - width >= margin

  if (canFitRight) {
    setCardPosition(target.right + gap, centeredTop)
    return
  }
  if (canFitLeft) {
    setCardPosition(target.left - gap - width, centeredTop)
    return
  }

  const centeredLeft = clamp(target.left + target.width / 2 - width / 2, margin, vw - width - margin)
  const belowTop = target.bottom + gap
  const aboveTop = target.top - gap - height
  if (belowTop + height <= vh - margin) {
    setCardPosition(centeredLeft, belowTop)
  } else if (aboveTop >= margin) {
    setCardPosition(centeredLeft, aboveTop)
  } else {
    const availableBelow = vh - target.bottom - gap - margin
    const availableAbove = target.top - gap - margin
    const top = availableBelow >= availableAbove ? target.bottom + gap : margin
    setCardPosition(centeredLeft, clamp(top, margin, vh - height - margin))
  }
}
function start(key, force = false) {
  if (!guides[key]?.length || (!force && seenContexts().includes(key))) return
  if (active.value && context.value === key && !force) return
  context.value = key
  index.value = 0
  active.value = true
  nextTick(updateTarget)
}
function currentRouteTour(force = false) { start(routeContext(), force) }
function maybeStartCurrent() {
  if (!auth.isAuthenticated || !auth.user || active.value) return
  if (auth.user.company_id && !auth.user.onboarding_completed_at) return
  clearTimeout(routeTimer)
  routeTimer = setTimeout(() => currentRouteTour(false), 500)
}
function finish() { markSeen(context.value); active.value = false; targetRect.value = null }
function next() { if (index.value >= currentSteps.value.length - 1) return finish(); index.value += 1 }
function handleContextClick(event) {
  const target = event.target?.closest?.('[data-tour-context]')
  const key = target?.getAttribute('data-tour-context')
  if (!key) return
  setTimeout(() => start(key, false), 80)
}
function handleReplay() { start(activeRouteContext(), true) }
function handleResize() { viewport.value = { width: window.innerWidth, height: window.innerHeight }; updateTarget() }

watch([() => route.path, () => ui.activeChatModuleTab], maybeStartCurrent)
watch(() => auth.user?.onboarding_completed_at, maybeStartCurrent)
watch([active, index], async () => { if (active.value) { await nextTick(); updateTarget() } })
onMounted(() => {
  document.addEventListener('click', handleContextClick, true)
  window.addEventListener('resize', handleResize)
  window.addEventListener('scroll', updateTarget, true)
  window.addEventListener('brisoft:tour:replay-current', handleReplay)
  maybeStartCurrent()
})
onUnmounted(() => {
  document.removeEventListener('click', handleContextClick, true)
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('scroll', updateTarget, true)
  window.removeEventListener('brisoft:tour:replay-current', handleReplay)
  clearTimeout(routeTimer)
  cancelAnimationFrame(frame)
})
</script>

<style scoped>
/* O formulário ocupa a tela até ser salvo ou fechado. */
:global(body:has(#modalNovoDepartamento.active) .context-tour) { display: none; }
.context-tour { position:fixed; inset:0; z-index:10001; pointer-events:none; }
.context-tour-dimmer { position:absolute; inset:0; background:rgba(15,23,42,.48); pointer-events:none; transition:clip-path .36s cubic-bezier(.22,.8,.25,1),opacity .25s ease; }
.context-tour-focus { position:fixed; border:2px solid #10b981; border-radius:11px; box-shadow:0 0 0 4px rgba(16,185,129,.2); pointer-events:none; transition:all .36s cubic-bezier(.22,.8,.25,1); }
.context-tour-card { position:fixed; left:50%; bottom:25px; transform:translateX(-50%); width:min(440px,calc(100vw - 28px)); max-height:calc(100vh - 28px); overflow-y:auto; padding:19px 21px 17px; border:1px solid #e2e8f0; border-radius:15px; background:#fff; color:#0f172a; box-shadow:0 22px 70px rgba(15,23,42,.24); pointer-events:auto; transition:left .36s cubic-bezier(.22,.8,.25,1),top .36s cubic-bezier(.22,.8,.25,1); animation:context-tour-enter .28s ease both; }
@keyframes context-tour-enter { from { opacity:0; scale:.98; } to { opacity:1; scale:1; } }
.context-tour-topline { display:flex; align-items:center; justify-content:space-between; color:#0f766e; font-size:10px; font-weight:800; letter-spacing:.1em; }
.context-tour-topline button { width:30px; height:30px; display:grid; place-items:center; border:0; border-radius:8px; background:transparent; color:#64748b; font-size:19px; cursor:pointer; }
.context-tour-topline button:hover { background:#f1f5f9; }
.context-tour-progress { height:4px; margin:9px 0 13px; overflow:hidden; border-radius:9px; background:#e2e8f0; }
.context-tour-progress i { display:block; height:100%; background:#10b981; transition:width .2s ease; }
.context-copy-enter-active,.context-copy-leave-active { transition:opacity .16s ease,transform .16s ease; }
.context-copy-enter-from { opacity:0; transform:translateY(7px); }
.context-copy-leave-to { opacity:0; transform:translateY(-5px); }
.context-tour-copy { min-height:112px; }
.context-tour-card small { color:#64748b; font-size:11px; font-weight:600; }
.context-tour-card h2 { margin:5px 0 7px; font-size:19px; line-height:1.25; }
.context-tour-card p { margin:0; color:#475569; font-size:13px; line-height:1.55; }
.context-tour-card footer { display:flex; align-items:center; gap:8px; margin-top:17px; }
.context-tour-card footer button { min-height:36px; border:0; border-radius:8px; padding:0 12px; font:inherit; font-size:12px; font-weight:700; cursor:pointer; }
.context-tour-secondary { background:#f1f5f9; color:#334155; }
.context-tour-skip { margin-right:auto; background:transparent; color:#64748b; }
.context-tour-next { display:flex; align-items:center; gap:6px; background:#059669; color:white; }
.context-tour-next:hover { background:#047857; }
@media(max-width:640px) { .context-tour-card { padding:16px; } }
@media(prefers-reduced-motion:reduce) { .context-tour-card,.context-copy-enter-active,.context-copy-leave-active,.context-tour-focus,.context-tour-dimmer,.context-tour-progress i { transition:none; animation:none; } }
</style>
