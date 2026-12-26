-- Expose and seed `discord_preview` on `public_site_settings` so the
-- interactive mini Discord UI on the homepage can be edited from Mission Control.
-- Safe & idempotent: keeps all previously allowlisted public keys intact.

DROP POLICY IF EXISTS "public_read_site_settings" ON public.site_settings;
CREATE POLICY "public_read_site_settings" ON public.site_settings
  FOR SELECT TO anon, authenticated
  USING (key IN (
    'social_links', 'contact_email', 'secondary_contact_email',
    'community_intro', 'homepage_copy', 'brand_logo_url',
    'announcement_bar', 'event_categories', 'member_profile_overrides',
    'page_visibility', 'leaderboard_enabled', 'home_tracks',
    'events_placeholder', 'team_page', 'home_blog_series', 'discord_preview'
  ));

CREATE OR REPLACE VIEW public.public_site_settings
WITH (security_invoker = false) AS
SELECT key, value, updated_at
FROM public.site_settings
WHERE key IN (
  'social_links', 'contact_email', 'secondary_contact_email',
  'community_intro', 'homepage_copy', 'brand_logo_url',
  'announcement_bar', 'event_categories', 'member_profile_overrides',
  'page_visibility', 'leaderboard_enabled', 'home_tracks',
  'events_placeholder', 'team_page', 'home_blog_series', 'discord_preview'
);

GRANT SELECT ON public.public_site_settings TO anon, authenticated;

INSERT INTO public.site_settings (key, value, updated_at)
VALUES (
  'discord_preview',
  '{
    "enabled": true,
    "server_name": "GDG on Campus SRU",
    "verified": true,
    "invite_url": "https://discord.gg/htSJMNcdZs",
    "cta_label": "Join Server",
    "channels": [
      {
        "slug": "announcements",
        "topic": "Chapter updates, sessions & deadlines",
        "messages": [
          { "author": "GDG Lead", "initials": "GL", "color": "b", "tag": "LEAD", "time": "Today at 10:15 AM", "text": "Open Source Initiative is coming up on @everyone Jan 11 — RSVP on the site to grab your QR pass.", "reactions": "" },
          { "author": "Dev Team", "initials": "DT", "color": "g", "tag": "CORE", "time": "Today at 10:18 AM", "text": "No prior pull requests needed. We''ll walk through your first fork and PR live at the session.", "reactions": "🚀 14, ❤️ 9" }
        ]
      },
      {
        "slug": "study-help",
        "topic": "Code doubts, Cloud labs & exam prep",
        "messages": [
          { "author": "Ananya", "initials": "AN", "color": "y", "tag": "", "time": "Yesterday at 8:42 PM", "text": "Anyone debugging their first Cloud Run Dockerfile? Happy to share my minimal template.", "reactions": "" },
          { "author": "Rohan", "initials": "RH", "color": "r", "tag": "", "time": "Yesterday at 8:49 PM", "text": "Drop the build log here — just got mine deployed without the port timeout error.", "reactions": "🙏 6, 💡 4" }
        ]
      },
      {
        "slug": "project-teams",
        "topic": "Find builders, designers & hackathon squads",
        "messages": [
          { "author": "Karthik", "initials": "KR", "color": "r", "tag": "", "time": "Today at 9:05 AM", "text": "Looking for 1 UI/UX designer and 1 backend dev for our campus transit mini-app.", "reactions": "" },
          { "author": "Meera", "initials": "MR", "color": "b", "tag": "", "time": "Today at 9:12 AM", "text": "Count me in for Figma! Let''s sync in voice lounge after afternoon labs.", "reactions": "🔥 8" }
        ]
      },
      {
        "slug": "events",
        "topic": "Session reminders, slides & check-in info",
        "messages": [
          { "author": "GDG Bot", "initials": "GB", "color": "p", "tag": "APP", "time": "Today at 8:00 AM", "text": "Upcoming: Open Source Initiative · Mon, Jan 11 · 11:15 am IST · In-Person (Venue TBA)", "reactions": "" },
          { "author": "Sneha", "initials": "SN", "color": "g", "tag": "", "time": "Today at 8:24 AM", "text": "Bringing my laptop with Git already set up. See everyone there!", "reactions": "✅ 21" }
        ]
      }
    ]
  }'::jsonb,
  now()
)
ON CONFLICT (key) DO NOTHING;

NOTIFY pgrst, 'reload schema';
