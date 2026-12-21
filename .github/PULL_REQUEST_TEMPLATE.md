## Summary
<!-- Briefly describe what changed and why. -->

## Type of Change
- [ ] Feature (`feat`)
- [ ] Bug fix (`fix`)
- [ ] UI / styling (`ui`)
- [ ] Security / RLS (`security`)
- [ ] Documentation / chore (`docs` / `chore`)

## Checklist
- [ ] Tested locally in both **Light** and **Dark** themes (and mobile if UI changed)
- [ ] No console/JS errors
- [ ] Consistent `?v=...` query strings across HTML files (CI check)
- [ ] Bumped `CACHE_NAME` in `cloudflare-pages-site/sw.js` if core cached assets changed
- [ ] Added an idempotent SQL migration in `supabase/migrations/` if schema/RLS changed
- [ ] Used `public.safe_auth_uid()` instead of raw `auth.uid()` in any Auth0-reachable SQL
- [ ] No secrets, `.env`, CSV exports, zips, or scratch files committed
