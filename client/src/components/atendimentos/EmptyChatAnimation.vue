<template>
  <section class="empty-chat">
    <div v-if="!hasTickets && !whatsappConnected" class="whatsapp-setup-state">
      <div class="whatsapp-setup-icon" aria-hidden="true">
        <i class="ri-whatsapp-line"></i>
        <span><i class="ri-close-line"></i></span>
      </div>
      <h3>Conecte seu WhatsApp para começar</h3>
      <p>Conecte o WhatsApp da empresa para enviar e receber mensagens pelo Brisoft Desk.</p>
      <RouterLink v-if="canManageWhatsApp" class="whatsapp-setup-button" to="/configuracoes?tab=conexoes">
        <i class="ri-link-m"></i>
        <span>Conectar WhatsApp</span>
        <i class="ri-arrow-right-line" aria-hidden="true"></i>
      </RouterLink>
      <p v-else class="whatsapp-admin-hint">Peça a um administrador da empresa para conectar o WhatsApp em Configurações → Conexões.</p>
    </div>

    <template v-else>
    <div v-if="!hasTickets" class="pulse-stage" aria-hidden="true">
      <div class="pulse-ring ring-1"></div>
      <div class="pulse-ring ring-2"></div>
      <div class="pulse-ring ring-3"></div>

      <!-- Partículas flutuantes sutis no ar -->
      <span class="particle p-1"></span>
      <span class="particle p-2"></span>
      <span class="particle p-3"></span>
      <span class="particle p-4"></span>

      <!-- Hub Central Animado -->
      <div class="central-avatar-glow">
        <div class="central-avatar-core">
          <i class="ri-customer-service-2-line central-icon"></i>
        </div>
      </div>

      <!-- Balão 1 (Top-Right): Mensagem com Digitação Animada -->
      <div class="floating-bubble bubble-customer">
        <div class="bubble-avatar-mini client">
          <i class="ri-user-line"></i>
        </div>
        <div class="typing-indicator">
          <span class="dot dot-1"></span>
          <span class="dot dot-2"></span>
          <span class="dot dot-3"></span>
        </div>
      </div>

      <!-- Balão 2 (Bottom-Left): Resposta Rápida / Confirmação -->
      <div class="floating-bubble bubble-agent">
        <div class="bubble-avatar-mini agent">
          <i class="ri-flashlight-line"></i>
        </div>
        <span class="bubble-text">Pronto para atender</span>
        <i class="ri-check-double-line check-icon"></i>
      </div>

      <!-- Balão 3 (Top-Left): Ícone WhatsApp / Conexão Ativa -->
      <div class="floating-bubble bubble-channel">
        <i class="ri-whatsapp-line channel-icon"></i>
        <span class="pulse-dot"></span>
      </div>
    </div>
    <i v-else class="ri-customer-service-2-line empty-chat-icon" aria-hidden="true"></i>
    <h3>{{ hasTickets ? 'Selecione uma conversa' : 'Nenhum atendimento na fila' }}</h3>
    <p v-if="hasTickets">Escolha um atendimento na lista ao lado para abrir a conversa.</p>
    <p v-else>Os novos atendimentos aparecerão aqui. Para iniciar uma conversa, clique em <strong>Novo atendimento</strong>.</p>
    </template>
  </section>
</template>

<script setup>
defineProps({
  hasTickets: Boolean,
  whatsappConnected: Boolean,
  canManageWhatsApp: Boolean
})
</script>

<style scoped>
.empty-chat {
  flex: 1;
  display: grid;
  align-content: center;
  justify-items: center;
  padding: 24px;
  text-align: center;
}
.empty-chat-icon {
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  margin-bottom: 16px;
  border: 1px solid #a7e5ce;
  border-radius: 18px;
  background: #e9f8f1;
  color: #087858;
  font-size: 26px;
}
.empty-chat h3 { margin: 0; font-size: 17px; font-weight: 600; color: #1e293b; }
.empty-chat p { max-width: 36ch; margin: 8px 0 0; font-size: 14px; line-height: 1.55; color: #526173; }
.empty-chat strong { font-weight: 600; }
.whatsapp-setup-state { display: grid; justify-items: center; max-width: 390px; animation: setup-state-enter .35s ease both; }
.whatsapp-setup-icon { position: relative; display: grid; place-items: center; width: 68px; height: 68px; margin-bottom: 18px; border: 1px solid #dbe4ee; border-radius: 22px; background: #f8fafc; color: #64748b; font-size: 32px; }
.whatsapp-setup-icon > span { position: absolute; right: -5px; bottom: -4px; display: grid; place-items: center; width: 23px; height: 23px; border: 2px solid #fff; border-radius: 50%; background: #ef4444; color: #fff; font-size: 15px; }
.whatsapp-setup-state h3 { color: #1e293b; font-size: 18px; font-weight: 650; }
.whatsapp-setup-state p { max-width: 38ch; margin-top: 8px; color: #64748b; font-size: 14px; line-height: 1.6; }
.whatsapp-setup-button { display: inline-flex; align-items: center; justify-content: center; gap: 9px; min-height: 42px; margin-top: 20px; padding: 0 16px; border: 1px solid #059669; border-radius: 10px; background: #059669; color: #fff; font-size: 13px; font-weight: 600; text-decoration: none; box-shadow: 0 4px 10px rgba(5, 150, 105, .15); transition: background .18s ease, transform .18s ease, box-shadow .18s ease; }
.whatsapp-setup-button:hover { transform: translateY(-1px); background: #047857; box-shadow: 0 7px 16px rgba(5, 150, 105, .2); }
.whatsapp-setup-button:focus-visible { outline: 3px solid rgba(5, 150, 105, .25); outline-offset: 3px; }
.whatsapp-setup-state .whatsapp-admin-hint { margin-top: 18px; padding: 10px 12px; border: 1px solid #e2e8f0; border-radius: 9px; background: #f8fafc; color: #64748b; font-size: 12px; }
@keyframes setup-state-enter { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
.pulse-stage {
  position: relative;
  width: 240px;
  height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 24px;
}

/* Anéis de Pulso Concêntricos */
.pulse-ring {
  position: absolute;
  border-radius: 50%;
  border: 1.5px solid rgba(5, 150, 105, 0.16);
  pointer-events: none;
  transition: all 0.3s ease;
}

.ring-1 {
  width: 130px;
  height: 130px;
  animation: rippleRing 3.2s infinite ease-out;
}

.ring-2 {
  width: 190px;
  height: 190px;
  border-color: rgba(5, 150, 105, 0.10);
  animation: rippleRing 3.2s infinite ease-out 1.1s;
}

.ring-3 {
  width: 240px;
  height: 240px;
  border-color: rgba(5, 150, 105, 0.05);
  animation: rippleRing 3.2s infinite ease-out 2.2s;
}

@keyframes rippleRing {
  0% {
    transform: scale(0.75);
    opacity: 0.8;
  }
  50% {
    opacity: 0.4;
  }
  100% {
    transform: scale(1.15);
    opacity: 0;
  }
}

/* Partículas Flutuantes Sutis */
.particle {
  position: absolute;
  border-radius: 50%;
  background: linear-gradient(135deg, #10b981, #34d399);
  pointer-events: none;
  opacity: 0.6;
}

.p-1 {
  width: 6px;
  height: 6px;
  top: 18%;
  left: 20%;
  animation: floatParticle 4s infinite ease-in-out;
}

.p-2 {
  width: 4px;
  height: 4px;
  bottom: 22%;
  right: 18%;
  animation: floatParticle 3.4s infinite ease-in-out 1s;
}

.p-3 {
  width: 5px;
  height: 5px;
  top: 25%;
  right: 22%;
  animation: floatParticle 4.6s infinite ease-in-out 0.5s;
}

.p-4 {
  width: 4px;
  height: 4px;
  bottom: 26%;
  left: 24%;
  animation: floatParticle 3.8s infinite ease-in-out 1.8s;
}

@keyframes floatParticle {
  0%, 100% { transform: translateY(0) scale(1); opacity: 0.3; }
  50% { transform: translateY(-12px) scale(1.3); opacity: 0.8; }
}

/* ─── Hub Central (Avatar com Headset) ──────────────────────────────────── */
.central-avatar-glow {
  position: relative;
  width: 76px;
  height: 76px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(5, 150, 105, 0.2) 0%, rgba(5, 150, 105, 0) 70%);
  display: flex;
  align-items: center;
  justify-content: center;
  animation: hubPulse 2.8s infinite ease-in-out;
  z-index: 2;
}

@keyframes hubPulse {
  0%, 100% { transform: scale(1); }
  50% { transform: scale(1.06); }
}

.central-avatar-core {
  width: 62px;
  height: 62px;
  border-radius: 50%;
  background: linear-gradient(135deg, #059669 0%, #047857 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  color: #ffffff;
  box-shadow: 0 10px 24px -4px rgba(5, 150, 105, 0.38), 0 4px 10px rgba(0, 0, 0, 0.08);
  border: 3px solid #ffffff;
}

.central-icon {
  font-size: 26px;
  animation: gentleTilt 3.6s infinite ease-in-out;
}

@keyframes gentleTilt {
  0%, 100% { transform: rotate(0deg); }
  25% { transform: rotate(-5deg); }
  75% { transform: rotate(5deg); }
}

/* ─── Balões Flutuantes Orbitais ────────────────────────────────────────── */
.floating-bubble {
  position: absolute;
  background: #ffffff;
  border-radius: 20px;
  padding: 6px 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  box-shadow: 0 8px 20px -3px rgba(15, 23, 42, 0.12), 0 3px 8px rgba(15, 23, 42, 0.05);
  border: 1px solid #e2e8f0;
  z-index: 3;
}

/* Balão Cliente (Top Right) com Digitação */
.bubble-customer {
  top: 14px;
  right: 6px;
  animation: floatBubbleTop 4.2s infinite ease-in-out;
}

@keyframes floatBubbleTop {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(4px, -8px); }
}

.bubble-avatar-mini {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 10px;
}

.bubble-avatar-mini.client {
  background: #ecfdf5;
  color: #059669;
}

.bubble-avatar-mini.agent {
  background: #fef3c7;
  color: #d97706;
}

/* Indicador de Digitação (Typing Dots) */
.typing-indicator {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 2px 2px;
}

.dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #94a3b8;
  animation: typingBounce 1.4s infinite ease-in-out;
}

.dot-1 { animation-delay: 0s; }
.dot-2 { animation-delay: 0.2s; }
.dot-3 { animation-delay: 0.4s; }

@keyframes typingBounce {
  0%, 60%, 100% { transform: translateY(0); opacity: 0.4; }
  30% { transform: translateY(-5px); opacity: 1; background: #059669; }
}

/* Balão Atendente (Bottom Left) */
.bubble-agent {
  bottom: 16px;
  left: 6px;
  padding: 7px 13px;
  animation: floatBubbleBottom 4.6s infinite ease-in-out 0.8s;
}

@keyframes floatBubbleBottom {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-4px, 7px); }
}

.bubble-text {
  font-size: 11px;
  font-weight: 600;
  color: #334155;
  letter-spacing: -0.01em;
}

.check-icon {
  font-size: 11px;
  color: #22c55e;
}

/* Balão WhatsApp (Top Left) */
.bubble-channel {
  top: 32px;
  left: 12px;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  justify-content: center;
  position: absolute;
  animation: floatBubbleChannel 3.8s infinite ease-in-out 0.4s;
}

@keyframes floatBubbleChannel {
  0%, 100% { transform: translate(0, 0); }
  50% { transform: translate(-3px, -6px); }
}

.channel-icon {
  font-size: 17px;
  color: #25d366;
}

.pulse-dot {
  position: absolute;
  top: 1px;
  right: 1px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #22c55e;
  border: 1.5px solid #ffffff;
}

@media (prefers-reduced-motion: reduce) {
  .pulse-stage *, .pulse-stage *::before, .pulse-stage *::after { animation: none !important; }
  .whatsapp-setup-state, .whatsapp-setup-button { animation: none !important; transition: none !important; }
}
</style>
