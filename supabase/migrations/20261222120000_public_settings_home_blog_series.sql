-- Expose `home_blog_series` on `public_site_settings` so the public Home page
-- reflects the exact Blog Series selection chosen in Mission Control.
-- Safe & idempotent: keeps all previously allowlisted public keys intact.

CREATE OR REPLACE VIEW public.public_site_settings
WITH (security_invoker = false) AS
SELECT key, value, updated_at
FROM public.site_settings
WHERE key IN (
  'social_links', 'contact_email', 'secondary_contact_email',
  'community_intro', 'homepage_copy', 'brand_logo_url',
  'announcement_bar', 'event_categories', 'member_profile_overrides',
  'page_visibility', 'leaderboard_enabled', 'home_tracks',
  'events_placeholder', 'team_page', 'home_blog_series'
);

GRANT SELECT ON public.public_site_settings TO anon, authenticated;
