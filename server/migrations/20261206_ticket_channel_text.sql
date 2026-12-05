-- Account-specific channels use whatsapp:<account ID>.
BEGIN;
SET LOCAL lock_timeout = '5s';
ALTER TABLE public.tickets ALTER COLUMN channel TYPE text;
NOTIFY pgrst, 'reload schema';
COMMIT;
