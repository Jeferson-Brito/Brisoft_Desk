# Preparar cadastro SaaS e login Google

O primeiro cadastro cria um workspace e torna essa pessoa administradora. O guia inicial aparece para esse novo workspace; o botão **Ajuda** no topo permite abrir o guia novamente.

O cadastro e o login Google ficam desativados por padrão. Para preparar o Supabase:

1. Faça backup do banco e revise `migrations/20261205_saas_tenants.sql` com o schema atual.
2. Execute a migração no SQL Editor do projeto Supabase.
3. No Supabase Auth, habilite Google e configure as credenciais OAuth do Google Cloud. Cadastre a URL do cliente seguida de `/auth/callback` como redirect permitido, por exemplo `http://localhost:3000/auth/callback`.
4. Configure `SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` no servidor. Mantenha a chave `service_role` somente no servidor.
5. Depois de validar a implantação, defina `SAAS_TENANCY_ENABLED=true` e reinicie.

Para backups das sessões do WhatsApp, configure `WHATSAPP_SESSION_ENCRYPTION_KEY` com 32 bytes aleatórios codificados em base64. O Blueprint do Render gera esse valor para serviços gerenciados por ele. Em um serviço configurado manualmente, cadastre o valor como segredo antes do deploy e guarde uma cópia segura da chave para restaurações.

O servidor restaura snapshots legados e grava os novos backups de produção criptografados. Depois de confirmar a restauração com o novo formato, revise a retenção dos arquivos legados no bucket. A chave precisa ser preservada enquanto houver backups criptografados com ela.

Não habilite o modo SaaS antes da migração: o cadastro permanece bloqueado enquanto essa chave estiver desligada. Antes de vender acesso a várias empresas, ainda é necessário concluir e validar o isolamento de sessões/conexões do WhatsApp, arquivos de mídia e tarefas em segundo plano, que atualmente partem de serviços compartilhados.
# Atualização de segurança

Antes do deploy que usa sessões por cookie, aplique `migrations/20261207_security_sessions_and_chat.sql` após a migração de empresas. Ela cria o registro de sessões revogadas e provisiona um canal geral por empresa. Após o deploy, sessões anteriores precisarão de um novo login. A produção exige HTTPS e `SAAS_TENANCY_ENABLED=true`.
