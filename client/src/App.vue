<template>
  <div id="brisoft-app">
    <!-- Shell principal: renderiza layout ou tela de login via router -->
    <RouterView v-if="ready" />
    <div v-else class="app-loading">
      <div class="app-loading-content">
        <span class="app-loading-spinner"></span>
        <span class="app-loading-text">Carregando Brisoft Desk...</span>
      </div>
    </div>

    <!-- Toast notifications globais -->
    <AppToast />

    <!-- Alerta Flutuante de Desconexão do WhatsApp -->
    <FloatingWhatsAppAlert v-if="ready && auth.isAuthenticated && route.name !== 'demo'" />

    <!-- Alerta no topo para atendimento iniciado diretamente no WhatsApp sem atendente atribuído -->
    <UnclaimedWhatsAppBanner v-if="ready && auth.isAuthenticated && route.name !== 'demo'" />
  </div>
</template>

<script setup>
import { ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuthStore }  from '@/stores/auth.store'
import { useSocket }     from '@/composables/useSocket'
import { prefetchCoreViews } from '@/router'
import AppToast          from '@/components/common/AppToast.vue'
import FloatingWhatsAppAlert from '@/components/common/FloatingWhatsAppAlert.vue'
import UnclaimedWhatsAppBanner from '@/components/common/UnclaimedWhatsAppBanner.vue'

const auth   = useAuthStore()
const socket = useSocket()
const ready  = ref(false)
const route = useRoute()
let authenticatedAppStarted = false

watch(() => route.name, async (name) => {
  if (!name) return
  if (name === 'demo') {
    ready.value = true
    return
  }
  await auth.initAuth()
  if (auth.isAuthenticated && !authenticatedAppStarted) {
    authenticatedAppStarted = true
    socket.connect()
    prefetchCoreViews()
  }
  ready.value = true
}, { immediate: true })
</script>

<style>
.app-loading {
  position: fixed;
  inset: 0;
  width: 100vw;
  height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #ffffff;
  z-index: 99999;
}

.app-loading-content {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
}

.app-loading-spinner {
  width: 44px;
  height: 44px;
  border: 3px solid #e2e8f0;
  border-top-color: #059669;
  border-radius: 50%;
  animation: spin 0.8s linear infinite;
}

.app-loading-text {
  color: #64748b;
  font-size: 13.5px;
  font-weight: 600;
  letter-spacing: 0.2px;
}

@keyframes spin {
  to { transform: rotate(360deg); }
}
</style>
