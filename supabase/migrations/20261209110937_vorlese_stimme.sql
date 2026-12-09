-- Vorlesen: gewählte Stimme pro Nutzer. null = Standard (männlich).
alter table public.settings
  add column vorlese_stimme text null
  constraint settings_vorlese_stimme_check check (vorlese_stimme in ('WEIBLICH', 'MAENNLICH'));
