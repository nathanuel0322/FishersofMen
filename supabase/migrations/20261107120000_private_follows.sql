-- FishersofMen: follow rows are readable only by the two people in them.
--
-- Apply after 20261106120000_friends.sql (SQL Editor -> paste -> Run, or `supabase db push`).
-- Runs in one transaction and is safe to re-run.
--
-- Before this, fom_follows_select was `using (true)`: any signed-in user could query the follows
-- table directly and see who a private account follows, who follows it, and its pending requests.
-- The app only reads its own rows (your follow status, requests sent to you); follower and
-- following counts come from get_profile(), which is security definer and unaffected.

begin;

do $$
begin
    if to_regclass('public.follows') is null then
        raise exception 'FishersofMen migration: apply 20261104120000_social_features.sql first';
    end if;
end $$;

drop policy if exists fom_follows_select on public.follows;
create policy fom_follows_select on public.follows for select to authenticated
    using (follower_id = auth.uid() or following_id = auth.uid());
revoke all on public.follows from anon;

commit;
