-- Drop the 10 empty legacy_*_20261012 backup tables left over from the Oct 12 schema migration.
-- Verified prior to execution: 0 rows in all 10 tables, 0 views/RPCs/active tables reference them.
-- Guarded with a row-count check so this migration fails closed if any table is non-empty.

do $$
declare
  v_table text;
  v_count bigint;
  v_tables text[] := array[
    'legacy_point_awards_20261012',
    'legacy_leaderboard_periods_20261012',
    'legacy_member_profiles_20261012',
    'legacy_public_leaderboard_cache_20261012',
    'legacy_audit_logs_20261012',
    'legacy_blog_posts_20261012',
    'legacy_certificates_20261012',
    'legacy_contact_messages_20261012',
    'legacy_events_20261012',
    'legacy_team_members_20261012'
  ];
begin
  foreach v_table in array v_tables loop
    if to_regclass(format('public.%I', v_table)) is not null then
      execute format('select count(*) from public.%I', v_table) into v_count;
      if v_count > 0 then
        raise exception 'Refusing to drop non-empty table public.% (% rows)', v_table, v_count;
      end if;
    end if;
  end loop;
end $$;

-- Drop in FK-safe order (legacy_point_awards_20261012 references periods & profiles).
drop table if exists public.legacy_point_awards_20261012;
drop table if exists public.legacy_leaderboard_periods_20261012;
drop table if exists public.legacy_member_profiles_20261012;
drop table if exists public.legacy_public_leaderboard_cache_20261012;
drop table if exists public.legacy_audit_logs_20261012;
drop table if exists public.legacy_blog_posts_20261012;
drop table if exists public.legacy_certificates_20261012;
drop table if exists public.legacy_contact_messages_20261012;
drop table if exists public.legacy_events_20261012;
drop table if exists public.legacy_team_members_20261012;
