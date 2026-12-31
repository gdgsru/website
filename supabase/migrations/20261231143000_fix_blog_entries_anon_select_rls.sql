-- Fix HTTP 401 / 42501 on public_blog_list & blog_entries for anonymous visitors.
-- Previously, blog_entries_select evaluated `OR (SELECT has_perm('blog'))` for role `anon`,
-- which does not have EXECUTE on public.has_perm(text). Split into role-scoped policies
-- matching public.blog_series (anon/authenticated see published rows; authenticated RBAC
-- editors see drafts/all rows).

DROP POLICY IF EXISTS blog_entries_select ON public.blog_entries;

CREATE POLICY blog_entries_public_read
  ON public.blog_entries
  FOR SELECT
  TO anon, authenticated
  USING (status = 'published'::text);

CREATE POLICY blog_entries_rbac_read
  ON public.blog_entries
  FOR SELECT
  TO authenticated
  USING ((SELECT public.has_perm('blog'::text)));
