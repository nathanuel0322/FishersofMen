-- A church's admins pin posts (announcements) to the top of its feed. Pinning is the only update clients can make
-- to a post: the column grant keeps admins from editing other people's titles or bodies.

alter table public.posts add column pinned boolean not null default false;

revoke update on public.posts from anon, authenticated;
grant update (pinned) on public.posts to authenticated;
create policy "Church admins pin posts in their feed" on public.posts
    for update to authenticated
    using (public.is_church_admin(church_id)) with check (public.is_church_admin(church_id));
