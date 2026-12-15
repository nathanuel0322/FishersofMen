-- Fixes from the 2026-12-15 audit: five places where the database allowed more than the app does.

-- 1. public_profiles is a plain view over public.users, so it reads and writes as its owner, past row-level
--    security, and Supabase's default privileges gave anon and authenticated every right on it. Anyone with the
--    publishable key could list every user, and rename, un-private or delete them through the view.
revoke all on public.public_profiles from anon, authenticated;
grant select on public.public_profiles to authenticated;

-- 2. Only UPDATE of pinned was restricted, so a member could pin their own post by creating it pinned.
drop policy "Members post to their church" on public.posts;
create policy "Members post to their church" on public.posts
    for insert to authenticated with check (
        user_id = auth.uid()
        and church_id = (select u.church_id from public.users u where u.id = auth.uid())
        and not pinned
    );

-- 3. Likes and comments only checked who was writing, so a blocked user could still like or comment on the
--    blocker's post (the blocker never saw it; everyone else did). A post you can't read can't be liked or
--    commented on: "Posts are readable unless blocked" already hides it in both directions.
drop policy "Users like as themselves" on public.post_likes;
create policy "Users like as themselves" on public.post_likes
    for insert to authenticated with check (
        user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id)
    );
drop policy "Users comment as themselves" on public.comments;
create policy "Users comment as themselves" on public.comments
    for insert to authenticated with check (
        user_id = auth.uid() and exists (select 1 from public.posts p where p.id = post_id)
    );

-- 4. The public buckets took files of any type and size. The app only uploads JPEGs (uploadImage in
--    client/components/GlobalFunctions.ts); add a type here if that changes.
update storage.buckets
set file_size_limit = 10485760, allowed_mime_types = array['image/jpeg']
where id in ('avatars', 'church-photos');

-- 5. transfer_church_ownership checked the caller's role before locking, so two transfers started together could
--    both pass the check and leave two owners. Lock first: the second one then sees the first's result.
create or replace function public.transfer_church_ownership(target_church_id bigint, new_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform 1 from public.church_admins where church_id = target_church_id for update;
    perform public.require_church_role(target_church_id, array['owner']);
    if new_owner = auth.uid() then
        raise exception 'You already own this church.';
    end if;
    if public.church_role(target_church_id, new_owner) is null and not exists (
        select 1 from public.users u where u.id = new_owner and u.church_id = target_church_id
    ) then
        raise exception 'Only members of this church can become its owner.';
    end if;
    update public.church_admins set role = 'admin' where church_id = target_church_id and user_id = auth.uid();
    insert into public.church_admins (church_id, user_id, role) values (target_church_id, new_owner, 'owner')
    on conflict (church_id, user_id) do update set role = 'owner';
end;
$$;
