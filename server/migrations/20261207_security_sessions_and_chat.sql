begin;

create table if not exists public.revoked_sessions (
  id uuid primary key,
  expires_at timestamptz not null
);
create index if not exists revoked_sessions_expiry_idx on public.revoked_sessions (expires_at);
alter table public.revoked_sessions enable row level security;
revoke all on public.revoked_sessions from anon, authenticated;
grant select, insert, update, delete on public.revoked_sessions to service_role;

create unique index if not exists internal_participants_company_key
on public.internal_conversation_participants (company_id, conversation_id, user_id);

create unique index if not exists ticket_collaborators_company_key
on public.ticket_collaborators (company_id, ticket_id, user_id);

insert into public.internal_conversations (company_id, type, name)
select companies.id, 'general', 'Geral da Empresa'
from public.companies
where not exists (
  select 1 from public.internal_conversations
  where company_id = companies.id and type = 'general'
);

create or replace function public.create_company_general_chat()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  insert into public.internal_conversations (company_id, type, name)
  values (new.id, 'general', 'Geral da Empresa');
  return new;
end
$$;

drop trigger if exists create_company_general_chat on public.companies;
create trigger create_company_general_chat
after insert on public.companies
for each row execute function public.create_company_general_chat();

commit;
