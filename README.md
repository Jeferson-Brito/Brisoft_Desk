<p align="center">
  <img src="client/src/assets/img/logo_tema_claro.png" alt="Brisoft Desk" width="220">
</p>

<h1 align="center">Brisoft Desk</h1>

<p align="center">Central de atendimento via WhatsApp com chatbot, fila de conversas e painel para a equipe.</p>

<p align="center">
  <a href="https://ddesk.brisoft.com.br/demo"><strong>Experimentar a demonstração</strong></a>
</p>

## De onde veio a ideia

Quando toda a equipe atende pelo WhatsApp, fica difícil saber quem está cuidando de cada conversa, quais clientes ainda aguardam e quanto tempo o atendimento levou. Criei o Brisoft Desk para reunir essas informações em um painel e automatizar a triagem antes de passar a conversa a um atendente. É um projeto pessoal de aprendizado e portfólio.

## Como testar a demonstração

Abra a [demo interativa](https://ddesk.brisoft.com.br/demo) para conhecer o produto sem cadastro. A Loja Horizonte já contém atendimentos e indicadores fictícios.

1. No **Dashboard**, clique em **Simular mensagem** para acompanhar uma triagem de exemplo.
2. Em **Atendimentos**, assuma a conversa, use uma resposta rápida e experimente transferi-la para outro departamento.
3. Encerre o atendimento e confira a conversa no **Histórico** e o total atualizado no **Dashboard**.

As alterações ficam na sessão da página e podem ser apagadas com **Reiniciar demo**. Todo o fluxo usa dados fictícios e um canal simulado.

## Como funciona com WhatsApp conectado

1. **Cadastre sua empresa** e confirme seu e-mail para entrar no espaço da equipe. O guia inicial explica como configurar o painel.
2. **Conecte um WhatsApp** em **Configurações → Conexões**, escaneando o QR Code em **Aparelhos conectados** no celular.
3. **Mande uma mensagem de outro número.** O chatbot pode pedir e confirmar o nome, apresentar um menu de departamentos e encaminhar o cliente para a fila.
4. **Abra Atendimentos.** A equipe pode assumir a conversa, responder, transferir ou encerrar o atendimento. O histórico e os indicadores ajudam a acompanhar a operação.

O painel também inclui contatos, mensagens rápidas, chat interno e indicadores de desempenho. Para experimentar apenas a interface, você pode criar um espaço e navegar pelo painel. Para testar o envio e o recebimento reais, use um número que você possa vincular.

## Tecnologias

| Tecnologia | Onde é usada |
| --- | --- |
| ![Vue.js](https://img.shields.io/badge/Vue.js-42B883?logo=vuedotjs&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white) | Interface web, com Pinia para estado e Vue Router para navegação. |
| ![Node.js](https://img.shields.io/badge/Node.js-339933?logo=nodedotjs&logoColor=white) ![Express](https://img.shields.io/badge/Express-20232A?logo=express&logoColor=white) | API, autenticação, regras de atendimento e fluxo do chatbot. |
| ![Socket.IO](https://img.shields.io/badge/Socket.IO-010101?logo=socketdotio&logoColor=white) | Atualização das conversas, da fila e do status da conexão em tempo real. |
| ![WhatsApp](https://img.shields.io/badge/WhatsApp_via_Baileys-128C7E?logo=whatsapp&logoColor=white) | Pareamento por QR Code, envio e recebimento de mensagens e mídias. |
| ![Supabase](https://img.shields.io/badge/Supabase-147D64?logo=supabase&logoColor=white) ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) | Banco de dados, confirmação de e-mail e armazenamento de mídias e sessões. |
| ![Render](https://img.shields.io/badge/Render-25283D?logo=render&logoColor=white) | Hospedagem do app e da API, configurada em [render.yaml](render.yaml). |

### O papel do Baileys

[Baileys](https://github.com/WhiskeySockets/Baileys) é uma biblioteca comunitária que conecta o servidor ao WhatsApp Web como dispositivo vinculado. Ela fornece os eventos de conexão e de mensagens. O Brisoft Desk usa esses eventos para atualizar a fila e decidir quando o bot ou a equipe deve responder. O Baileys é uma integração independente da API oficial do WhatsApp Business, e mudanças no WhatsApp Web podem afetar o pareamento.

## Rodar localmente

Use Node.js 24 LTS e configure o Supabase antes de testar a integração real. Para abrir a demo local, basta iniciar o frontend e acessar `/demo`.

1. Copie `server/.env.example` para `server/.env`. Preencha as variáveis do Supabase e configure o segredo de autenticação.
2. Para um banco novo, use [supabase_fresh_install.sql](server/supabase_fresh_install.sql). Para habilitar cadastro público e espaços por empresa, siga o [guia de configuração](server/SAAS_SETUP.md) e as [migrações](server/migrations).
3. Abra dois terminais na raiz do repositório.

```bash
# Terminal 1 — API
npm ci --prefix server
npm run dev --prefix server
```

```bash
# Terminal 2 — interface
npm ci --prefix client
npm run dev --prefix client
```

Abra o endereço exibido pelo Vite. No Windows, [start-server.bat](start-server.bat) também permite iniciar o projeto com a interface compilada.

## Código-fonte

- [client/src](client/src) — telas, rotas, estado da interface e integração com a API.
- [server/src](server/src) — API, regras de atendimento, chatbot e conexão com o WhatsApp.
- [server/migrations](server/migrations) — evolução do esquema do banco.

A fila de processamento roda em memória em uma única instância do servidor. Uma fila externa e persistente é um próximo passo para execução com múltiplas instâncias.
