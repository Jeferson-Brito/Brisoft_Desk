<template>
  <main class="legal-page">
    <article class="legal-document" aria-labelledby="terms-title">
      <header>
        <img class="legal-logo" :src="logo" alt="Brisoft Desk" width="170" />
        <h1 id="terms-title">Termos de Uso</h1>
        <p>Versão de <time :datetime="TERMS_VERSION">{{ versionDate }}</time>.</p>
      </header>

      <p>O Brisoft Desk é um projeto de portfólio da Brisoft, disponível para demonstração. A plataforma organiza atendimentos de WhatsApp em espaços de trabalho com filas, chatbot, histórico e indicadores.</p>

      <section>
        <h2>Conta e espaço de trabalho</h2>
        <p>Informe dados corretos, proteja suas credenciais e conceda acesso ao espaço apenas a pessoas autorizadas. Conecte somente números de WhatsApp que você tem autorização para administrar.</p>
      </section>

      <section>
        <h2>Uso da demonstração</h2>
        <p>Use dados fictícios e números de teste sempre que possível. Evite enviar documentos, senhas, dados sensíveis ou informações confidenciais pela demonstração. Confira as respostas do chatbot antes de usá-las em um atendimento real.</p>
        <p>Não use a plataforma para disparar mensagens não solicitadas, tentar acessar dados de outros espaços ou interferir no funcionamento do serviço. Ao conectar um número, respeite também as regras do WhatsApp.</p>
      </section>

      <section>
        <h2>Disponibilidade</h2>
        <p>Como a plataforma está disponível para demonstração, recursos podem mudar ou ficar temporariamente indisponíveis. Mantenha os registros essenciais para a sua operação em um local próprio.</p>
      </section>

      <section>
        <h2>Privacidade e contato</h2>
        <p>A <RouterLink :to="{ name: 'privacy_policy' }">Política de Privacidade</RouterLink> explica o tratamento dos dados. Para tirar dúvidas sobre estes termos, escreva para <a href="mailto:deskbrisoft@gmail.com">deskbrisoft@gmail.com</a>.</p>
      </section>
    </article>
    <nav class="legal-navigation" aria-label="Navegação dos termos">
      <RouterLink :to="{ name: 'login' }">Voltar ao Brisoft Desk</RouterLink>
    </nav>
  </main>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import { TERMS_VERSION } from '@/api/terms-version'
import logo from '@/assets/img/logo_tema_claro.png'

const versionDate = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long', timeZone: 'UTC' })
  .format(new Date(TERMS_VERSION))
let previousTitle

onMounted(() => {
  previousTitle = document.title
  document.title = 'Termos de Uso | Brisoft Desk'
})

onUnmounted(() => {
  document.title = previousTitle
})
</script>

<style scoped src="@/assets/css/views/legal.css"></style>
