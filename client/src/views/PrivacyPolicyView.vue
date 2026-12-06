<template>
  <main class="legal-page">
    <article class="legal-document" aria-labelledby="privacy-title">
      <header>
        <img class="legal-logo" :src="logo" alt="Brisoft Desk" width="170" />
        <h1 id="privacy-title">Política de Privacidade</h1>
        <p>Última atualização em <time datetime="2026-12-06">6 de dezembro de 2026</time>.</p>
      </header>

      <p>O Brisoft Desk é uma plataforma de atendimento pelo WhatsApp operada pela Brisoft. Esta política explica como tratamos os dados de quem usa a plataforma e de quem conversa com uma empresa que a utiliza.</p>

      <section>
        <h2>Dados que tratamos</h2>
        <ul>
          <li><strong>Conta e espaço de trabalho.</strong> Nome, e-mail, identificadores de conta, nome da empresa, perfil de acesso e preferências. Dados de contato e foto de perfil também podem ser tratados quando fornecidos.</li>
          <li><strong>Atendimentos.</strong> Quando uma empresa conecta um número do WhatsApp, podemos processar nomes, números ou identificadores do WhatsApp, mensagens, anexos, horários e informações de encaminhamento. Usamos esses dados para exibir as conversas, executar a triagem do chatbot, organizar a fila e gerar histórico e indicadores.</li>
          <li><strong>Dados técnicos.</strong> Informações de sessão e registros de acesso e funcionamento ajudam a autenticar a conta, proteger o serviço e diagnosticar falhas. O navegador pode guardar preferências, dados de sessão e o e-mail, quando você escolhe lembrá-lo.</li>
        </ul>
      </section>

      <section>
        <h2>Login com Google</h2>
        <p>Ao escolher o login com Google, o Supabase Auth recebe os dados de identificação que você autoriza, como identificador da conta, nome, e-mail e informações básicas de perfil, que podem incluir a foto. A Brisoft usa o identificador, o e-mail e o nome para autenticar você e criar ou vincular a sua conta. Os dados necessários ficam associados ao cadastro e à sessão. O Supabase Auth pode manter os dados de perfil recebidos como parte do registro de autenticação.</p>
        <p>O Brisoft Desk não solicita acesso ao Gmail, Google Drive ou contatos do Google e não usa os dados desse login para publicidade ou venda. Você pode revisar a autorização na sua Conta Google. Revogar o acesso interrompe a autorização futura e, para solicitar a exclusão dos dados já armazenados, você pode usar o contato abaixo.</p>
      </section>

      <section>
        <h2>Finalidades e responsabilidades</h2>
        <p>Usamos os dados de conta para oferecer a plataforma e prestar suporte. Também tratamos dados para manter a segurança, prevenir abusos e cumprir obrigações legais. Conforme a situação, o tratamento se apoia na execução do serviço solicitado, no legítimo interesse para segurança e operação, ou em obrigação legal.</p>
        <p>A Brisoft é responsável pelo tratamento dos dados de cadastro e operação da plataforma. A empresa atendente define o uso dos dados de seus clientes nas conversas que conduz. Nesses atendimentos, a Brisoft processa os dados para disponibilizar as funcionalidades da plataforma à empresa.</p>
      </section>

      <section>
        <h2>Quem pode receber os dados</h2>
        <p>Administradores e atendentes autorizados da empresa podem acessar dados do seu espaço conforme suas permissões. Usamos a Render para hospedar o serviço, o Supabase para autenticação, banco de dados e armazenamento, o Google para login opcional e o WhatsApp para enviar e receber mensagens. Cada serviço recebe os dados necessários à sua função. Os provedores podem processar dados fora do Brasil. Também podemos fornecer informações quando houver obrigação legal.</p>
      </section>

      <section>
        <h2>Proteção e retenção</h2>
        <p>Usamos conexão criptografada em trânsito, autenticação e controles de acesso para proteger as contas e as conversas. Mantemos os dados enquanto forem necessários para operar o serviço, prestar atendimento e manter o histórico, conforme a finalidade e as obrigações aplicáveis. O prazo depende do tipo de registro, das configurações de retenção e de eventuais obrigações legais. Pedidos de exclusão também podem abranger os dados de perfil recebidos do Google, observadas as hipóteses legais de conservação.</p>
      </section>

      <section>
        <h2>Seus direitos e contato</h2>
        <p>Você pode pedir confirmação do tratamento, acesso, correção e, quando aplicável, exclusão, anonimização, bloqueio, portabilidade e informações sobre compartilhamento. Também pode revogar o consentimento quando essa for a base do tratamento. Para fazer um pedido ou tirar dúvidas, escreva para <a href="mailto:deskbrisoft@gmail.com">deskbrisoft@gmail.com</a>. Podemos pedir informações para confirmar sua identidade. Se o pedido envolver um atendimento conduzido por outra empresa, procure também a empresa que recebeu sua mensagem.</p>
      </section>
    </article>
    <nav class="legal-navigation" aria-label="Navegação da política">
      <RouterLink :to="{ name: 'login' }">Voltar ao Brisoft Desk</RouterLink>
    </nav>
  </main>
</template>

<script setup>
import { onMounted, onUnmounted } from 'vue'
import logo from '@/assets/img/logo_tema_claro.png'

let previousTitle

onMounted(() => {
  previousTitle = document.title
  document.title = 'Política de Privacidade | Brisoft Desk'
})

onUnmounted(() => {
  document.title = previousTitle
})
</script>

<style scoped src="@/assets/css/views/legal.css"></style>
