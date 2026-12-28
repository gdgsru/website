-- Expose and seed `studio_tools` on `public_site_settings` so Design Studio (`/studio/`)
-- can read global tool visibility toggles controlled from Mission Control (`/admin/#/studio`).
-- Safe & idempotent: keeps all previously allowlisted public keys intact and preserves
-- `security_invoker = true` (no Security Definer View regression).

DROP POLICY IF EXISTS "public_read_site_settings" ON public.site_settings;
CREATE POLICY "public_read_site_settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (key IN (
    'social_links', 'contact_email', 'secondary_contact_email',
    'community_intro', 'homepage_copy', 'brand_logo_url',
    'announcement_bar', 'event_categories', 'member_profile_overrides',
    'page_visibility', 'leaderboard_enabled', 'home_tracks',
    'events_placeholder', 'team_page', 'home_blog_series', 'discord_preview',
    'studio_tools'
  ));

CREATE OR REPLACE VIEW public.public_site_settings
WITH (security_invoker = true) AS
SELECT key, value, updated_at
FROM public.site_settings
WHERE key IN (
  'social_links', 'contact_email', 'secondary_contact_email',
  'community_intro', 'homepage_copy', 'brand_logo_url',
  'announcement_bar', 'event_categories', 'member_profile_overrides',
  'page_visibility', 'leaderboard_enabled', 'home_tracks',
  'events_placeholder', 'team_page', 'home_blog_series', 'discord_preview',
  'studio_tools'
);

GRANT SELECT ON public.public_site_settings TO anon, authenticated;

INSERT INTO public.site_settings (key, value, updated_at)
VALUES (
  'studio_tools',
  '{
    "brand": true,
    "library": true,
    "badges": true,
    "templates": true,
    "naming": true,
    "editor": true,
    "poster": true,
    "letterhead": true,
    "signature": true,
    "id_cards": true
  }'::jsonb,
  now()
)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
