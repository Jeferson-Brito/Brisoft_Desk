-- Fresh single-workspace portfolio deployment for Brisoft Desk.
-- Run once in the Supabase SQL Editor. Do not run the SaaS tenant migration until multi-tenant access has been reviewed and enabled.


-- ===== server/supabase_schema.sql =====
-- ==========================================================================
-- BRISOFT DESK - SUPABASE POSTGRESQL DATABASE SCHEMA
-- Execute este script no SQL Editor do seu projeto Supabase
-- ==========================================================================

-- 1. Habilitar extensões úteis
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabela de Departamentos
CREATE TABLE IF NOT EXISTS departments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL UNIQUE,
    color VARCHAR(20) DEFAULT '#2563eb',
    description TEXT,
    sort_order INT,
    allow_device_message_mutations BOOLEAN NOT NULL DEFAULT FALSE,
    sla_target_minutes INT DEFAULT 15,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 3. Tabela de Clientes (Empresas)
CREATE TABLE IF NOT EXISTS clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    cnpj VARCHAR(30),
    phone VARCHAR(30),
    email VARCHAR(150),
    segment VARCHAR(50) DEFAULT 'Corporativo',
    status VARCHAR(20) DEFAULT 'Ativo',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 4. Tabela de Contatos (Pessoas vinculadas aos clientes)
CREATE TABLE IF NOT EXISTS contacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    name VARCHAR(255) NOT NULL,
    avatar_url TEXT,
    phone VARCHAR(30) NOT NULL,
    email VARCHAR(150),
    role VARCHAR(100),
    channel VARCHAR(30) DEFAULT 'WhatsApp',
    avatar_color VARCHAR(20) DEFAULT '#6366f1',
    status VARCHAR(20) DEFAULT 'Ativo',
    is_employee BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE contacts ADD COLUMN IF NOT EXISTS is_employee BOOLEAN NOT NULL DEFAULT false;

-- 5. Tabela de Usuários / Atendentes
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL,
    email VARCHAR(150) UNIQUE,
    role VARCHAR(50) DEFAULT 'Analista',
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    avatar_url TEXT,
    phone VARCHAR(30),
    password_hash TEXT,
    is_active BOOLEAN DEFAULT true,
    is_temporary BOOLEAN DEFAULT false,
    status VARCHAR(20) DEFAULT 'online',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Adicionar colunas se já existir a tabela (para bancos já criados)
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_temporary BOOLEAN DEFAULT false;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE users ADD COLUMN IF NOT EXISTS credentials_changed_at TIMESTAMP WITH TIME ZONE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_version TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS supervisor_departments (
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (user_id, department_id)
);

CREATE INDEX IF NOT EXISTS supervisor_departments_department_idx
    ON supervisor_departments(department_id, user_id);


-- 6. Tabela de Atendimentos / Chamados (Tickets)
CREATE TABLE IF NOT EXISTS tickets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    protocol VARCHAR(50) UNIQUE,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    contact_id UUID REFERENCES contacts(id) ON DELETE SET NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL, -- Atendente responsável
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    status VARCHAR(30) DEFAULT 'aguardando', -- 'aguardando', 'em_atendimento', 'em_espera', 'finalizado'
    priority VARCHAR(20) DEFAULT 'normal', -- 'baixa', 'normal', 'alta', 'urgente'
    subject VARCHAR(255),
    preview_message TEXT,
    preview TEXT,
    client_name VARCHAR(255),
    initials VARCHAR(10),
    phone VARCHAR(30),
    jid TEXT,
    raw_jid TEXT,
    time VARCHAR(20),
    assumed BOOLEAN DEFAULT false,
    agent_name VARCHAR(255),
    encerrado_em VARCHAR(20),
    encerrado_por VARCHAR(255),
    channel TEXT DEFAULT 'whatsapp',
    handled_via VARCHAR(30) DEFAULT 'pending',
    direct_whatsapp_messages INT DEFAULT 0,
    platform_messages INT DEFAULT 0,
    is_employee BOOLEAN NOT NULL DEFAULT false,
    is_group BOOLEAN NOT NULL DEFAULT false,
    group_jid TEXT,
    avatar_url TEXT,
    queued_at TIMESTAMP WITH TIME ZONE,
    
    -- Métricas de SLA
    started_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    first_response_at TIMESTAMP WITH TIME ZONE,
    finished_at TIMESTAMP WITH TIME ZONE,
    sla_minutes_target INT DEFAULT 15,
    sla_met BOOLEAN DEFAULT true,
    
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

ALTER TABLE departments ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS sort_order INT;
ALTER TABLE departments ADD COLUMN IF NOT EXISTS allow_device_message_mutations BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE contacts ADD COLUMN IF NOT EXISTS avatar_url TEXT;

CREATE TABLE IF NOT EXISTS ticket_collaborators (
    ticket_id TEXT NOT NULL,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    added_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    PRIMARY KEY (ticket_id, user_id)
);
CREATE INDEX IF NOT EXISTS ticket_collaborators_user_idx ON ticket_collaborators(user_id, created_at DESC);

ALTER TABLE tickets ADD COLUMN IF NOT EXISTS queued_at TIMESTAMPTZ;

CREATE OR REPLACE FUNCTION public.set_ticket_queued_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.status = 'aguardando' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.queued_at := COALESCE(NEW.queued_at, now());
    ELSIF OLD.status IS DISTINCT FROM 'aguardando' THEN
      NEW.queued_at := now();
    ELSIF NEW.queued_at IS NULL THEN
      NEW.queued_at := now();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS tickets_set_queued_at ON public.tickets;
CREATE TRIGGER tickets_set_queued_at
BEFORE INSERT OR UPDATE OF status ON public.tickets
FOR EACH ROW EXECUTE FUNCTION public.set_ticket_queued_at();

-- 7. Tabela de Mensagens da Conversa
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
    sender_type VARCHAR(20),
    sender_name VARCHAR(255),
    message_context VARCHAR(30),
    sender VARCHAR(20) NOT NULL, -- 'client', 'agent', 'system'
    type VARCHAR(30),
    time VARCHAR(20),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    text TEXT,
    media_url TEXT,
    media_type VARCHAR(50),
    read BOOLEAN DEFAULT false,
    remote_message_id VARCHAR(100), -- ID do WhatsApp
    whatsapp_account_id TEXT,
    file_name TEXT,
    participant_jid TEXT,
    reply_to_message_id TEXT,
    reply_to_remote_message_id TEXT,
    reply_preview TEXT,
    reply_sender TEXT,
    edited_at TIMESTAMP WITH TIME ZONE,
    deleted_at TIMESTAMP WITH TIME ZONE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS tickets_whatsapp_group_idx
    ON tickets(channel, group_jid)
    WHERE is_group = true AND group_jid IS NOT NULL;

-- 8. Tabela de Notas Internas de Contato
CREATE TABLE IF NOT EXISTS contact_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    contact_id UUID REFERENCES contacts(id) ON DELETE CASCADE NOT NULL,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- 9. Tabela de Avaliações de Satisfação (CSAT / NPS)
CREATE TABLE IF NOT EXISTS ratings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    ticket_id UUID REFERENCES tickets(id) ON DELETE CASCADE NOT NULL,
    client_id UUID REFERENCES clients(id) ON DELETE SET NULL,
    score INT NOT NULL CHECK (score >= 1 AND score <= 5),
    agent_name VARCHAR(255),
    phone VARCHAR(30),
    jid TEXT,
    comment TEXT,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Histórico consolidado de desempenho mensal
CREATE TABLE IF NOT EXISTS performance_monthly_snapshots (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    month_start DATE NOT NULL,
    scope_type VARCHAR(20) NOT NULL CHECK (scope_type IN ('company', 'department', 'agent')),
    scope_id TEXT NOT NULL,
    scope_name TEXT,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    metrics JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
    UNIQUE (month_start, scope_type, scope_id)
);

-- 10. Tabela de Mensagens Rápidas
CREATE TABLE IF NOT EXISTS quick_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(150) NOT NULL,
    category VARCHAR(50) DEFAULT 'Geral',
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    content TEXT NOT NULL,
    uses_count INT DEFAULT 0,
    is_favorite BOOLEAN DEFAULT false,
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

CREATE TABLE IF NOT EXISTS system_settings (
    key VARCHAR(100) PRIMARY KEY,
    value JSONB NOT NULL DEFAULT 'null'::jsonb,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Conversas internas entre colaboradores
CREATE TABLE IF NOT EXISTS internal_conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    type VARCHAR(20) NOT NULL DEFAULT 'group' CHECK (type IN ('general', 'department', 'direct', 'group')),
    name VARCHAR(160) NOT NULL,
    department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    avatar_url TEXT,
    last_message_text TEXT,
    last_message_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS internal_conversation_participants (
    conversation_id UUID NOT NULL REFERENCES internal_conversations(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    last_read_at TIMESTAMPTZ,
    joined_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (conversation_id, user_id)
);

CREATE TABLE IF NOT EXISTS internal_messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES internal_conversations(id) ON DELETE CASCADE,
    sender_id UUID REFERENCES users(id) ON DELETE SET NULL,
    text TEXT NOT NULL DEFAULT '',
    media_url TEXT,
    media_type TEXT,
    file_name TEXT,
    reply_to_id UUID,
    reactions JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_pinned BOOLEAN NOT NULL DEFAULT false,
    is_edited BOOLEAN NOT NULL DEFAULT false,
    is_deleted BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS internal_conversations_type_department_idx
    ON internal_conversations(type, department_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS internal_participants_user_idx
    ON internal_conversation_participants(user_id, conversation_id);
CREATE INDEX IF NOT EXISTS internal_messages_conversation_created_idx
    ON internal_messages(conversation_id, created_at);

-- Canal geral inicial da equipe
INSERT INTO internal_conversations (id, type, name, last_message_text)
VALUES ('00000000-0000-0000-0000-000000000001', 'general', 'Geral da empresa', 'Canal oficial para recados e comunicados da equipe')
ON CONFLICT (id) DO NOTHING;

-- Inserir mensagens rápidas padrão
INSERT INTO quick_messages (title, category, content, is_favorite, is_active) VALUES
    ('Saudação inicial', 'Saudação', 'Olá! 👋 Bem-vindo à Brisoft Desk! Como podemos te ajudar hoje?', true, true),
    ('Solicitação de dados', 'Documentação', 'Para prosseguirmos com seu atendimento, por favor confirme: 1. Nome completo 2. CPF/CNPJ 3. Número de contrato.', true, true),
    ('Encerramento com satisfação', 'Encerramento', 'Agradecemos o contato! Ficamos felizes em atendê-lo. Por favor, avalie nosso atendimento. Tenha um ótimo dia!', true, true);

-- Habilitar Realtime para as tabelas principais
ALTER PUBLICATION supabase_realtime ADD TABLE tickets;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE ratings;

-- ============================================================================
-- Atualizações Recentes (Rodar estas caso já tenha o banco criado)
-- ============================================================================
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS awaiting_rating BOOLEAN DEFAULT false;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS closed_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assumed_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS queued_at TIMESTAMPTZ;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS unread_count INT DEFAULT 0;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS preview TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS client_name VARCHAR(255);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS initials VARCHAR(10);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS jid TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS raw_jid TEXT;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS time VARCHAR(20);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS assumed BOOLEAN DEFAULT false;
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS agent_name VARCHAR(255);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS encerrado_em VARCHAR(20);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS encerrado_por VARCHAR(255);
ALTER TABLE tickets ADD COLUMN IF NOT EXISTS is_employee BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender VARCHAR(20);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_type VARCHAR(20);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS sender_name VARCHAR(255);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS message_context VARCHAR(30);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS type VARCHAR(30);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS time VARCHAR(20);
ALTER TABLE messages ADD COLUMN IF NOT EXISTS remote_message_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS whatsapp_account_id TEXT;
ALTER TABLE messages ADD COLUMN IF NOT EXISTS file_name TEXT;
ALTER TABLE ratings ADD COLUMN IF NOT EXISTS agent_name VARCHAR(255);
ALTER TABLE ratings ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE ratings ADD COLUMN IF NOT EXISTS jid TEXT;

CREATE INDEX IF NOT EXISTS tickets_department_status_idx ON tickets(department_id, status);
CREATE INDEX IF NOT EXISTS tickets_channel_phone_status_idx ON tickets(channel, phone, status, created_at DESC);
CREATE INDEX IF NOT EXISTS tickets_channel_jid_status_idx ON tickets(channel, jid, status, created_at DESC);
CREATE INDEX IF NOT EXISTS messages_user_id_idx ON messages(user_id);
CREATE INDEX IF NOT EXISTS messages_ticket_created_idx ON messages(ticket_id, created_at);
CREATE UNIQUE INDEX IF NOT EXISTS messages_whatsapp_remote_unique_idx
  ON messages(whatsapp_account_id, remote_message_id)
  WHERE whatsapp_account_id IS NOT NULL AND remote_message_id IS NOT NULL;

-- A aplicação acessa estas tabelas somente pelo backend com service role.
-- Bloqueia acesso direto pelas chaves públicas/anon do Supabase.
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE contact_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ratings ENABLE ROW LEVEL SECURITY;
ALTER TABLE quick_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE system_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE supervisor_departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE performance_monthly_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE internal_messages ENABLE ROW LEVEL SECURITY;

-- O backend usa exclusivamente a chave service_role para acessar o schema public.
-- Concede somente operações de dados ao backend; RLS continua ativado nas tabelas.
GRANT USAGE ON SCHEMA public TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Mantém os privilégios em tabelas e sequências public criadas futuramente.
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO service_role;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO service_role;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('chat-media', 'chat-media', false, 26214400)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;

INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('whatsapp-sessions', 'whatsapp-sessions', false, 52428800)
ON CONFLICT (id) DO UPDATE SET public = false, file_size_limit = EXCLUDED.file_size_limit;


-- ===== server/migrate_current.sql =====
-- Compatibilidade para instalações existentes do Brisoft Desk.
-- Execute uma vez no SQL Editor do Supabase antes de publicar esta versão.

alter table if exists public.departments
  add column if not exists allow_device_message_mutations boolean not null default false;

alter table if exists public.contacts
  add column if not exists avatar_url text;

alter table if exists public.users
  add column if not exists credentials_changed_at timestamptz;

alter table if exists public.messages
  add column if not exists user_id uuid references public.users(id) on delete set null,
  add column if not exists media_url text,
  add column if not exists media_type text,
  add column if not exists remote_message_id text,
  add column if not exists whatsapp_account_id text,
  add column if not exists file_name text,
  add column if not exists sender_type text,
  add column if not exists sender_name text,
  add column if not exists message_context text,
  add column if not exists reply_to_message_id text,
  add column if not exists reply_to_remote_message_id text,
  add column if not exists reply_preview text,
  add column if not exists reply_sender text,
  add column if not exists edited_at timestamptz,
  add column if not exists deleted_at timestamptz;

create index if not exists messages_user_id_idx on public.messages(user_id);

alter table if exists public.tickets
  add column if not exists user_id uuid references public.users(id) on delete set null,
  add column if not exists assumed_at timestamptz,
  add column if not exists started_at timestamptz,
  add column if not exists first_response_at timestamptz,
  add column if not exists finished_at timestamptz,
  add column if not exists sla_minutes_target integer not null default 15,
  add column if not exists sla_met boolean not null default true,
  add column if not exists closed_at timestamptz,
  add column if not exists awaiting_rating boolean not null default false,
  add column if not exists handled_via text not null default 'pending',
  add column if not exists direct_whatsapp_messages integer not null default 0,
  add column if not exists platform_messages integer not null default 0;

alter table if exists public.tickets
  add column if not exists is_group boolean not null default false,
  add column if not exists group_jid text,
  add column if not exists avatar_url text;

alter table if exists public.messages
  add column if not exists participant_jid text;

create unique index if not exists tickets_whatsapp_group_idx
  on public.tickets(channel, group_jid)
  where is_group = true and group_jid is not null;

alter table if exists public.tickets
  add column if not exists queued_at timestamptz;

update public.tickets
   set queued_at = coalesce(
     queued_at,
     (
       select max(message.created_at)
         from public.messages message
        where message.ticket_id = tickets.id
          and message.sender = 'system'
          and (
            message.text ilike '[Chatbot] Cliente escolheu:%'
            or message.text ilike '%Atendimento transferido de%para%'
          )
     ),
     created_at
   )
 where status = 'aguardando'
   and queued_at is null;

create or replace function public.set_ticket_queued_at()
returns trigger
language plpgsql
as $$
begin
  if new.status = 'aguardando' then
    if tg_op = 'INSERT' then
      new.queued_at := coalesce(new.queued_at, now());
    elsif old.status is distinct from 'aguardando' then
      new.queued_at := now();
    elsif new.queued_at is null then
      new.queued_at := now();
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists tickets_set_queued_at on public.tickets;
create trigger tickets_set_queued_at
before insert or update of status on public.tickets
for each row execute function public.set_ticket_queued_at();

-- O projeto legado usa tickets.id como TEXT, enquanto instalações novas usam UUID.
-- Descobre o tipo existente e cria a FK com exatamente o mesmo tipo.
do $$
declare
  ticket_id_type text;
begin
  select format_type(attribute.atttypid, attribute.atttypmod)
    into ticket_id_type
    from pg_attribute attribute
    join pg_class relation on relation.oid = attribute.attrelid
    join pg_namespace schema on schema.oid = relation.relnamespace
   where schema.nspname = 'public'
     and relation.relname = 'tickets'
     and attribute.attname = 'id'
     and attribute.attnum > 0
     and not attribute.attisdropped;

  if ticket_id_type is null then
    raise exception 'A tabela public.tickets ou a coluna tickets.id não foi encontrada.';
  end if;

  execute format(
    'create table if not exists public.ratings (
       id uuid primary key default gen_random_uuid(),
       ticket_id %s not null references public.tickets(id) on delete cascade,
       agent_name text,
       score integer not null check (score between 1 and 5),
       phone text,
       jid text,
       created_at timestamptz not null default now()
     )',
    ticket_id_type
  );
end $$;

create table if not exists public.system_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);

-- Supervisores podem acompanhar um ou mais departamentos. O departamento
-- principal permanece em users.department_id para compatibilidade.
create table if not exists public.supervisor_departments (
  user_id uuid not null references public.users(id) on delete cascade,
  department_id uuid not null references public.departments(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, department_id)
);

create index if not exists supervisor_departments_department_idx
  on public.supervisor_departments(department_id, user_id);

alter table public.supervisor_departments enable row level security;

create index if not exists tickets_department_status_idx
  on public.tickets(department_id, status);
create index if not exists tickets_user_status_idx
  on public.tickets(user_id, status);
create index if not exists tickets_channel_phone_status_idx
  on public.tickets(channel, phone, status, created_at desc);
create index if not exists tickets_channel_jid_status_idx
  on public.tickets(channel, jid, status, created_at desc);
create index if not exists messages_ticket_created_idx
  on public.messages(ticket_id, created_at);
create unique index if not exists messages_whatsapp_remote_unique_idx
  on public.messages(whatsapp_account_id, remote_message_id)
  where whatsapp_account_id is not null and remote_message_id is not null;

-- Fechamentos consolidados mantêm o histórico dos indicadores mensais mesmo
-- que a política de retenção dos atendimentos seja alterada futuramente.
create table if not exists public.performance_monthly_snapshots (
  id uuid primary key default gen_random_uuid(),
  month_start date not null,
  scope_type text not null check (scope_type in ('company', 'department', 'agent')),
  scope_id text not null,
  scope_name text,
  department_id uuid references public.departments(id) on delete set null,
  metrics jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (month_start, scope_type, scope_id)
);

create index if not exists tickets_created_at_idx on public.tickets(created_at);
create index if not exists tickets_closed_at_idx on public.tickets(closed_at) where closed_at is not null;
create index if not exists ratings_created_at_idx on public.ratings(created_at);
create index if not exists performance_monthly_scope_idx
  on public.performance_monthly_snapshots(month_start desc, scope_type, scope_id);

alter table public.performance_monthly_snapshots enable row level security;

-- Buckets privados usados no Render, cujo disco local é temporário.
insert into storage.buckets (id, name, public, file_size_limit)
values ('chat-media', 'chat-media', false, 26214400)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

insert into storage.buckets (id, name, public, file_size_limit)
values ('whatsapp-sessions', 'whatsapp-sessions', false, 52428800)
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit;

do $$
begin
  if to_regclass('public.avaliacoes') is not null then
    insert into public.ratings (ticket_id, agent_name, score, phone, jid, created_at)
    select ticket_id, agent_name, rating, phone, jid, created_at
      from public.avaliacoes a
     where not exists (
       select 1 from public.ratings r
        where r.ticket_id = a.ticket_id and r.created_at = a.created_at
     );
  end if;
end $$;

-- Tabela de contatos (clientes capturados pelo bot ou cadastrados manualmente)
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text,
  email text,
  cnpj text,
  channel text default 'WhatsApp',
  status text default 'Ativo',
  notes text,
  is_employee boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists contacts_phone_idx on public.contacts(phone);

alter table if exists public.contacts
  add column if not exists is_employee boolean not null default false;

-- Adiciona coluna contact_id na tabela tickets se não existir
alter table if exists public.tickets
  add column if not exists contact_id uuid references public.contacts(id) on delete set null;

alter table if exists public.tickets
  add column if not exists is_employee boolean not null default false;

-- Persistência de conversas internas (ausente em instalações antigas).
create table if not exists public.internal_conversations (
  id uuid primary key default gen_random_uuid(),
  type text not null default 'group' check (type in ('general', 'department', 'direct', 'group')),
  name text not null,
  department_id uuid references public.departments(id) on delete set null,
  created_by uuid references public.users(id) on delete set null,
  avatar_url text,
  last_message_text text,
  last_message_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table if not exists public.internal_conversation_participants (
  conversation_id uuid not null references public.internal_conversations(id) on delete cascade,
  user_id uuid not null references public.users(id) on delete cascade,
  last_read_at timestamptz,
  joined_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create table if not exists public.internal_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.internal_conversations(id) on delete cascade,
  sender_id uuid references public.users(id) on delete set null,
  text text not null default '',
  media_url text,
  media_type text,
  file_name text,
  reply_to_id uuid,
  reactions jsonb not null default '[]'::jsonb,
  is_pinned boolean not null default false,
  is_edited boolean not null default false,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists internal_conversations_type_department_idx
  on public.internal_conversations(type, department_id, updated_at desc);
create index if not exists internal_participants_user_idx
  on public.internal_conversation_participants(user_id, conversation_id);
create index if not exists internal_messages_conversation_created_idx
  on public.internal_messages(conversation_id, created_at);
insert into public.internal_conversations (id, type, name, last_message_text)
values ('00000000-0000-0000-0000-000000000001', 'general', 'Geral da empresa', 'Canal oficial para recados e comunicados da equipe')
on conflict (id) do nothing;
alter table public.internal_conversations enable row level security;
alter table public.internal_conversation_participants enable row level security;
alter table public.internal_messages enable row level security;

-- Solicita ao PostgREST/Supabase que atualize imediatamente o cache do schema.
create table if not exists public.ticket_collaborators (
  ticket_id text not null,
  user_id uuid not null references public.users(id) on delete cascade,
  added_by uuid references public.users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (ticket_id, user_id)
);
alter table public.ticket_collaborators drop constraint if exists ticket_collaborators_ticket_id_fkey;
alter table public.ticket_collaborators alter column ticket_id type text using ticket_id::text;
create index if not exists ticket_collaborators_user_idx on public.ticket_collaborators(user_id, created_at desc);
alter table public.ticket_collaborators enable row level security;

notify pgrst, 'reload schema';

