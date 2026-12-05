-- SaaS tenant foundation for Brisoft Desk.
-- Run once in the Supabase SQL editor after backing up the project.
-- Existing records are preserved in the tenant "Workspace atual".

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(160) NOT NULL,
  slug varchar(180) NOT NULL UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  onboarding_completed_at timestamptz
);

INSERT INTO public.companies (id, name, slug)
VALUES ('00000000-0000-4000-8000-000000000001', 'Workspace atual', 'workspace-atual')
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.users ADD COLUMN IF NOT EXISTS company_id uuid;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS auth_user_id uuid;
ALTER TABLE public.users ADD COLUMN IF NOT EXISTS onboarding_completed_at timestamptz;
CREATE UNIQUE INDEX IF NOT EXISTS users_auth_user_id_key ON public.users (auth_user_id) WHERE auth_user_id IS NOT NULL;

DO $$
DECLARE
  table_name text;
  tenant_tables text[] := ARRAY[
    'users', 'departments', 'clients', 'contacts', 'supervisor_departments',
    'tickets', 'ticket_collaborators', 'messages', 'contact_notes', 'ratings',
    'avaliacoes', 'performance_monthly_snapshots', 'quick_messages', 'system_settings',
    'internal_conversations', 'internal_conversation_participants', 'internal_messages'
  ];
  constraint_name text;
BEGIN
  FOREACH table_name IN ARRAY tenant_tables LOOP
    IF to_regclass(format('public.%I', table_name)) IS NULL OR NOT EXISTS (
      SELECT 1 FROM pg_class WHERE oid = to_regclass(format('public.%I', table_name)) AND relkind IN ('r', 'p')
    ) THEN
      CONTINUE;
    END IF;

    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS company_id uuid', table_name);
    EXECUTE format(
      'UPDATE public.%I SET company_id = $1 WHERE company_id IS NULL',
      table_name
    ) USING '00000000-0000-4000-8000-000000000001'::uuid;
    EXECUTE format('ALTER TABLE public.%I ALTER COLUMN company_id SET NOT NULL', table_name);

    constraint_name := table_name || '_company_id_fkey';
    IF NOT EXISTS (
      SELECT 1 FROM pg_constraint WHERE conname = constraint_name
        AND conrelid = format('public.%I', table_name)::regclass
    ) THEN
      EXECUTE format(
        'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (company_id) REFERENCES public.companies(id) ON DELETE CASCADE',
        table_name, constraint_name
      );
    END IF;

    EXECUTE format('CREATE INDEX IF NOT EXISTS %I ON public.%I (company_id)', table_name || '_company_id_idx', table_name);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', table_name);
  END LOOP;

  UPDATE public.users SET onboarding_completed_at = now()
  WHERE company_id = '00000000-0000-4000-8000-000000000001' AND onboarding_completed_at IS NULL;
END $$;

-- Tenant-local names and snapshots may repeat in different workspaces.
ALTER TABLE public.departments DROP CONSTRAINT IF EXISTS departments_name_key;
CREATE UNIQUE INDEX IF NOT EXISTS departments_company_name_key
  ON public.departments (company_id, name);

ALTER TABLE public.performance_monthly_snapshots
  DROP CONSTRAINT IF EXISTS performance_monthly_snapshots_month_start_scope_type_scope_id_key;
CREATE UNIQUE INDEX IF NOT EXISTS performance_snapshots_company_scope_key
  ON public.performance_monthly_snapshots (company_id, month_start, scope_type, scope_id);

DROP INDEX IF EXISTS public.tickets_whatsapp_group_idx;
CREATE UNIQUE INDEX IF NOT EXISTS tickets_company_whatsapp_group_idx
  ON public.tickets (company_id, channel, group_jid)
  WHERE is_group = true AND group_jid IS NOT NULL;

-- system_settings is keyed within a company, never globally across tenants.
DO $$
DECLARE pk_name text;
BEGIN
  SELECT c.conname INTO pk_name
  FROM pg_constraint c
  WHERE c.conrelid = 'public.system_settings'::regclass AND c.contype = 'p';
  IF pk_name IS NOT NULL THEN
    EXECUTE format('ALTER TABLE public.system_settings DROP CONSTRAINT %I', pk_name);
  END IF;
END $$;
ALTER TABLE public.system_settings ADD CONSTRAINT system_settings_company_key_pkey PRIMARY KEY (company_id, key);

-- RLS defaults to deny for browser/anon roles. The private server service key is
-- the only application credential allowed to reach these tables and is scoped
-- by the server request context before every query.
ALTER TABLE public.companies ENABLE ROW LEVEL SECURITY;

-- A company_id filter alone is not enough if a row could point to another
-- company's related record. Composite references enforce same-company links.
DO $$
DECLARE
  target_table text;
  relation record;
  fk_name text;
  delete_action text;
BEGIN
  FOREACH target_table IN ARRAY ARRAY[
    'users', 'departments', 'clients', 'contacts', 'tickets', 'messages', 'contact_notes',
    'ratings', 'avaliacoes', 'performance_monthly_snapshots', 'quick_messages',
    'internal_conversations', 'internal_conversation_participants', 'internal_messages'
  ] LOOP
    IF to_regclass(format('public.%I', target_table)) IS NOT NULL AND EXISTS (
      SELECT 1 FROM information_schema.columns WHERE table_schema = 'public' AND table_name = target_table AND column_name = 'id'
    ) THEN
      EXECUTE format('CREATE UNIQUE INDEX IF NOT EXISTS %I ON public.%I (id, company_id)', target_table || '_id_company_key', target_table);
    END IF;
  END LOOP;

  FOR relation IN
    SELECT * FROM (VALUES
      ('contacts', 'client_id', 'clients', 'SET NULL'),
      ('tickets', 'client_id', 'clients', 'SET NULL'),
      ('tickets', 'contact_id', 'contacts', 'SET NULL'),
      ('tickets', 'user_id', 'users', 'SET NULL'),
      ('tickets', 'department_id', 'departments', 'SET NULL'),
      ('messages', 'ticket_id', 'tickets', 'CASCADE'),
      ('messages', 'user_id', 'users', 'SET NULL'),
      ('contact_notes', 'contact_id', 'contacts', 'CASCADE'),
      ('contact_notes', 'user_id', 'users', 'SET NULL'),
      ('ratings', 'ticket_id', 'tickets', 'CASCADE'),
      ('ratings', 'client_id', 'clients', 'SET NULL'),
      ('quick_messages', 'department_id', 'departments', 'SET NULL'),
      ('supervisor_departments', 'user_id', 'users', 'CASCADE'),
      ('supervisor_departments', 'department_id', 'departments', 'CASCADE'),
      ('internal_conversations', 'department_id', 'departments', 'SET NULL'),
      ('internal_conversation_participants', 'conversation_id', 'internal_conversations', 'CASCADE'),
      ('internal_conversation_participants', 'user_id', 'users', 'CASCADE'),
      ('internal_messages', 'conversation_id', 'internal_conversations', 'CASCADE'),
      ('internal_messages', 'sender_id', 'users', 'CASCADE')
    ) AS relations(source_table, source_column, target_table, on_delete)
  LOOP
    IF to_regclass(format('public.%I', relation.source_table)) IS NULL
      OR to_regclass(format('public.%I', relation.target_table)) IS NULL
      OR NOT EXISTS (
        SELECT 1 FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = relation.source_table AND column_name = relation.source_column
      ) THEN
      CONTINUE;
    END IF;

    fk_name := relation.source_table || '_' || relation.source_column || '_company_fkey';
    IF EXISTS (
      SELECT 1 FROM pg_constraint
      WHERE conrelid = format('public.%I', relation.source_table)::regclass AND conname = fk_name
    ) THEN
      CONTINUE;
    END IF;

    IF relation.on_delete = 'SET NULL' THEN
      delete_action := format('ON DELETE SET NULL (%I)', relation.source_column);
    ELSE
      delete_action := 'ON DELETE CASCADE';
    END IF;
    EXECUTE format(
      'ALTER TABLE public.%I ADD CONSTRAINT %I FOREIGN KEY (%I, company_id) REFERENCES public.%I (id, company_id) %s NOT VALID',
      relation.source_table, fk_name, relation.source_column, relation.target_table, delete_action
    );
  END LOOP;
END $$;
