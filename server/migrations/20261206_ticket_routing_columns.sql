-- Columns used when the chatbot routes a ticket and when service is outside business hours.
BEGIN;
ALTER TABLE public.tickets
  ADD COLUMN IF NOT EXISTS department text,
  ADD COLUMN IF NOT EXISTS scheduled_queue_at timestamptz;
NOTIFY pgrst, 'reload schema';
COMMIT;
