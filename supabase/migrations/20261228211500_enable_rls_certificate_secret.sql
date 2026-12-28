-- Enable Row Level Security on private.certificate_secret (defense in depth).
-- No browser policies added: only service_role / SECURITY DEFINER owner functions can read it.
alter table private.certificate_secret enable row level security;
