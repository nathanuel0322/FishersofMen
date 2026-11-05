-- FishersofMen: mutual friends (requests, accept/decline/cancel, unfriend), friends lists on
-- profiles, and "people you may know".
--
-- Apply after 20261105120000_security_and_store_readiness.sql (SQL Editor -> paste -> Run, or
-- `supabase db push`). Runs in one transaction and is safe to re-run. It adds a table, functions,
-- triggers and policies. The only existing function it replaces is get_profile(), which gains friend
-- fields (everything it returned before is unchanged). If you ever re-run
-- 20261104120000_social_features.sql on its own, re-run this file afterwards so get_profile() keeps
-- the friend fields.
--
-- Friendships sit next to follows; they don't replace them:
--   * Following is one-way (private accounts approve followers). Friends is mutual: one person sends a
--     request, the other accepts it. Sending a request to someone who already sent you one accepts it.
--   * An accepted friend can see a private account's profile, the same as an accepted follower. The
--     private account consented by accepting (or sending) the request.
--   * Rows are only readable by the two people in them. Clients never write the table directly: every
--     change goes through the RPCs below, which check blocks and privacy.
--   * Friends lists come from get_friends(), only for accounts the caller is allowed to view, and
--     leave out private accounts the caller isn't allowed to view, so a private user's friendships
--     aren't exposed through a public friend's list. People-you-may-know follows the same rule.
--   * Blocking (either block_user() or a direct update of users.blocked) deletes any friendship or
--     request between the two, in either direction, and neither can send a new one while blocked.

begin;

do $$
begin
    if to_regclass('public.reports') is null or to_regclass('public.follows') is null then
        raise exception 'FishersofMen migration: apply 20261104120000_social_features.sql and '
            '20261105120000_security_and_store_readiness.sql first';
    end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------------------------

-- one row per pair of people: requester_id sent the request, addressee_id received it
create table if not exists public.friendships (
    requester_id uuid not null references public.users (id) on delete cascade,
    addressee_id uuid not null references public.users (id) on delete cascade,
    status text not null default 'pending' check (status in ('pending', 'accepted')),
    created_at timestamptz not null default now(),
    accepted_at timestamptz,
    primary key (requester_id, addressee_id),
    constraint friendships_not_self check (requester_id <> addressee_id)
);
-- at most one row per pair, whichever way round it was sent
create unique index if not exists friendships_pair_idx
    on public.friendships (least(requester_id, addressee_id), greatest(requester_id, addressee_id));
create index if not exists friendships_addressee_idx on public.friendships (addressee_id, status);

-- ---------------------------------------------------------------------------------------------
-- Internal helpers (not callable by clients; used by the security definer RPCs below)
-- ---------------------------------------------------------------------------------------------

create or replace function public.fom_blocked_between(a uuid, b uuid) returns boolean
language sql stable set search_path = public as $$
    select exists (
        select 1 from public.users
        where (id = a and b = any (blocked)) or (id = b and a = any (blocked))
    )
$$;

create or replace function public.fom_are_friends(a uuid, b uuid) returns boolean
language sql stable set search_path = public as $$
    select exists (
        select 1 from public.friendships
        where status = 'accepted'
          and ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a))
    )
$$;

-- whether viewer may see target's private details (bio, church, friends): themselves, a public
-- account, an accepted follower, or a friend. Blocks are checked separately by the callers.
create or replace function public.fom_can_view(viewer uuid, target uuid) returns boolean
language sql stable set search_path = public as $$
    select viewer is not null and target is not null and (
        viewer = target
        or exists (select 1 from public.users where id = target and not coalesce(private, false))
        or exists (select 1 from public.follows where follower_id = viewer and following_id = target and status = 'accepted')
        or public.fom_are_friends(viewer, target)
    )
$$;

-- the caller's relationship to target: 'friends', 'request_sent', 'request_received' or null
create or replace function public.fom_friend_status(me uuid, target uuid) returns text
language sql stable set search_path = public as $$
    select case
        when f.status = 'accepted' then 'friends'
        when f.requester_id = me then 'request_sent'
        else 'request_received'
    end
    from public.friendships f
    where (f.requester_id = me and f.addressee_id = target) or (f.requester_id = target and f.addressee_id = me)
$$;

revoke execute on function public.fom_blocked_between(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fom_are_friends(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fom_can_view(uuid, uuid) from public, anon, authenticated;
revoke execute on function public.fom_friend_status(uuid, uuid) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------

-- backstop for the RPCs: no friendship (or acceptance) between blocked users
create or replace function public.fom_friendships_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if public.fom_blocked_between(new.requester_id, new.addressee_id) then
        raise exception 'You can''t add this account.';
    end if;
    if tg_op = 'UPDATE' and (new.requester_id <> old.requester_id or new.addressee_id <> old.addressee_id) then
        raise exception 'A friendship''s people can''t be changed.';
    end if;
    if new.status = 'accepted' and new.accepted_at is null then
        new.accepted_at := now();
    end if;
    return new;
end $$;

drop trigger if exists fom_friendships_guard on public.friendships;
create trigger fom_friendships_guard before insert or update on public.friendships
    for each row execute function public.fom_friendships_guard();

-- blocking someone removes friendships, requests and follows between the two, both ways. This runs
-- on any change to users.blocked, so it also covers clients that update the column directly
-- instead of calling block_user().
create or replace function public.fom_users_blocked_cleanup() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    delete from public.friendships
    where (requester_id = new.id and addressee_id = any (new.blocked))
       or (addressee_id = new.id and requester_id = any (new.blocked));
    delete from public.follows
    where (follower_id = new.id and following_id = any (new.blocked))
       or (following_id = new.id and follower_id = any (new.blocked));
    return null;
end $$;

drop trigger if exists fom_users_blocked_cleanup on public.users;
create trigger fom_users_blocked_cleanup after update of blocked on public.users
    for each row when (new.blocked is distinct from old.blocked)
    execute function public.fom_users_blocked_cleanup();

revoke execute on function public.fom_friendships_guard() from public, anon, authenticated;
revoke execute on function public.fom_users_blocked_cleanup() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Row level security: read your own rows; no direct writes
-- ---------------------------------------------------------------------------------------------

alter table public.friendships enable row level security;
drop policy if exists fom_friendships_select on public.friendships;
create policy fom_friendships_select on public.friendships for select to authenticated
    using (requester_id = auth.uid() or addressee_id = auth.uid());
revoke all on public.friendships from anon;
revoke insert, update, delete, truncate on public.friendships from authenticated;
grant select on public.friendships to authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPCs: requests
-- ---------------------------------------------------------------------------------------------

-- Send a friend request. Returns 'request_sent', or 'friends' if target had already sent the caller
-- a request (which this accepts) or they're already friends. Sending again is a no-op.
create or replace function public.send_friend_request(target uuid) returns text
language plpgsql security definer set search_path = public as $$
declare
    me uuid := auth.uid();
    existing public.friendships;
begin
    if me is null then raise exception 'Not signed in.'; end if;
    if target is null or target = me then raise exception 'You can''t add yourself as a friend.'; end if;
    if not exists (select 1 from public.users where id = target) then
        raise exception 'This account isn''t available.';
    end if;
    if public.fom_blocked_between(me, target) then
        raise exception 'You can''t add this account.' using errcode = '42501';
    end if;

    select * into existing from public.friendships
    where (requester_id = me and addressee_id = target) or (requester_id = target and addressee_id = me)
    for update;
    if found then
        if existing.status = 'accepted' then return 'friends'; end if;
        if existing.requester_id = me then return 'request_sent'; end if;
        update public.friendships set status = 'accepted'
        where requester_id = target and addressee_id = me;
        return 'friends';
    end if;

    insert into public.friendships (requester_id, addressee_id) values (me, target);
    return 'request_sent';
exception when unique_violation then
    -- the other person sent one at the same moment; whatever row won, report the current state
    return public.fom_friend_status(me, target);
end $$;

create or replace function public.accept_friend_request(requester uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is null then raise exception 'Not signed in.'; end if;
    update public.friendships set status = 'accepted'
    where requester_id = requester and addressee_id = auth.uid() and status = 'pending';
    if not found then raise exception 'That friend request isn''t available anymore.'; end if;
end $$;

create or replace function public.decline_friend_request(requester uuid) returns void
language sql security definer set search_path = public as $$
    delete from public.friendships
    where requester_id = requester and addressee_id = auth.uid() and status = 'pending'
$$;

create or replace function public.cancel_friend_request(target uuid) returns void
language sql security definer set search_path = public as $$
    delete from public.friendships
    where requester_id = auth.uid() and addressee_id = target and status = 'pending'
$$;

create or replace function public.remove_friend(target uuid) returns void
language sql security definer set search_path = public as $$
    delete from public.friendships
    where status = 'accepted'
      and ((requester_id = auth.uid() and addressee_id = target) or (requester_id = target and addressee_id = auth.uid()))
$$;

-- the caller's pending requests, both received ('incoming') and sent ('outgoing')
create or replace function public.get_friend_requests()
returns table (id uuid, username text, name text, imgurl text, direction text, created_at timestamptz)
language sql stable security definer set search_path = public as $$
    select u.id, u.username::text, u.name::text, u.imgurl::text,
           case when f.addressee_id = auth.uid() then 'incoming' else 'outgoing' end,
           f.created_at
    from public.friendships f
    join public.users u on u.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
    where f.status = 'pending' and auth.uid() in (f.requester_id, f.addressee_id)
      and not public.fom_blocked_between(auth.uid(), u.id)
    order by f.created_at desc
$$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: friends lists and suggestions
-- ---------------------------------------------------------------------------------------------

-- target's friends, if the caller may view target. Leaves out anyone blocked either way with the
-- caller, and private accounts the caller may not view. is_my_friend marks the caller's own friends.
create or replace function public.get_friends(target uuid)
returns table (id uuid, username text, name text, imgurl text, is_my_friend boolean, friends_since timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare
    me uuid := auth.uid();
begin
    if me is null then raise exception 'Not signed in.'; end if;
    if not exists (select 1 from public.users u where u.id = target) or public.fom_blocked_between(me, target) then
        raise exception 'This account isn''t available.';
    end if;
    if not public.fom_can_view(me, target) then
        raise exception 'This account is private.' using errcode = '42501';
    end if;
    return query
        select u.id, u.username::text, u.name::text, u.imgurl::text,
               (u.id <> me and public.fom_are_friends(me, u.id)),
               f.accepted_at
        from public.friendships f
        join public.users u on u.id = case when f.requester_id = target then f.addressee_id else f.requester_id end
        where f.status = 'accepted' and target in (f.requester_id, f.addressee_id)
          and (u.id = me or (public.fom_can_view(me, u.id) and not public.fom_blocked_between(me, u.id)))
        order by lower(coalesce(u.name, u.username, ''));
end $$;

-- Suggestions: friends of the caller's friends, and members of the caller's church. Leaves out
-- the caller, current friends, anyone with a pending request either way, anyone blocked either way,
-- and private accounts the caller may not view (so it never reveals a private account's church or
-- friendships). Ordered by mutual friends, then shared church.
create or replace function public.get_people_you_may_know(max_results integer default 20)
returns table (id uuid, username text, name text, imgurl text, mutual_friends integer, same_church boolean)
language sql stable security definer set search_path = public as $$
    with my_friends as (
        select case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end as friend_id
        from public.friendships f
        where f.status = 'accepted' and auth.uid() in (f.requester_id, f.addressee_id)
    ),
    friends_of_friends as (
        select case when f.requester_id = mf.friend_id then f.addressee_id else f.requester_id end as candidate,
               mf.friend_id
        from public.friendships f
        join my_friends mf on mf.friend_id in (f.requester_id, f.addressee_id)
        where f.status = 'accepted'
    ),
    church_members as (
        select u.id as candidate from public.users u
        where public.my_church_id() is not null and u.church_id::text = public.my_church_id()
    ),
    candidates as (
        select candidate from friends_of_friends
        union
        select candidate from church_members
    )
    select u.id, u.username::text, u.name::text, u.imgurl::text,
           (select count(distinct fof.friend_id) from friends_of_friends fof where fof.candidate = u.id)::integer,
           coalesce(u.church_id::text = public.my_church_id(), false)
    from candidates c
    join public.users u on u.id = c.candidate
    where auth.uid() is not null
      and u.id <> auth.uid()
      and not exists (
          select 1 from public.friendships f
          where (f.requester_id = auth.uid() and f.addressee_id = u.id) or (f.requester_id = u.id and f.addressee_id = auth.uid())
      )
      and not public.fom_blocked_between(auth.uid(), u.id)
      and public.fom_can_view(auth.uid(), u.id)
    order by 5 desc, 6 desc, lower(coalesce(u.name, u.username, ''))
    limit least(greatest(coalesce(max_results, 20), 1), 50)
$$;

-- ---------------------------------------------------------------------------------------------
-- get_profile: as before, plus friend_status, friends_count, mutual_friends_count and (on your own
-- profile) friend_requests_count. Friends can now see a private profile, like accepted followers.
-- ---------------------------------------------------------------------------------------------

create or replace function public.get_profile(target uuid) returns json
language plpgsql stable security definer set search_path = public as $$
declare
    me uuid := auth.uid();
    u public.users;
    my_status text;
    visible boolean;
begin
    select * into u from public.users where id = target;
    if not found or coalesce(me = any (u.blocked), false) then
        return null;
    end if;
    select status into my_status from public.follows where follower_id = me and following_id = target;
    visible := public.fom_can_view(me, target);
    return json_build_object(
        'id', u.id,
        'username', u.username,
        'name', u.name,
        'imgurl', u.imgurl,
        'coverurl', u.coverurl,
        'private', coalesce(u.private, false),
        'follow_status', my_status,
        'friend_status', case when target <> me then public.fom_friend_status(me, target) end,
        'can_view', visible,
        'followers_count', (select count(*) from public.follows where following_id = target and status = 'accepted'),
        'following_count', (select count(*) from public.follows where follower_id = target and status = 'accepted'),
        'pending_requests_count', case when target = me then
            (select count(*) from public.follows where following_id = target and status = 'pending') end,
        'friend_requests_count', case when target = me then
            (select count(*) from public.friendships where addressee_id = target and status = 'pending') end,
        -- counts what get_friends(target) would list for the caller
        'friends_count', case when visible then
            (select count(*) from public.friendships f
             join public.users fu on fu.id = case when f.requester_id = target then f.addressee_id else f.requester_id end
             where f.status = 'accepted' and target in (f.requester_id, f.addressee_id)
               and (fu.id = me or (public.fom_can_view(me, fu.id) and not public.fom_blocked_between(me, fu.id)))) end,
        'mutual_friends_count', case when visible and target <> me then
            (select count(*) from public.friendships f
             where f.status = 'accepted' and me in (f.requester_id, f.addressee_id)
               and public.fom_are_friends(target, case when f.requester_id = me then f.addressee_id else f.requester_id end)) end,
        'bio', case when visible then u.bio end,
        'church', case when visible then
            (select json_build_object('id', c.id, 'name', c.name) from public.churches c where c.id::text = u.church_id::text) end
    );
end $$;

-- clean up anything left between already-blocked pairs (a no-op on a fresh install)
delete from public.friendships f
where public.fom_blocked_between(f.requester_id, f.addressee_id);

revoke execute on function public.send_friend_request(uuid) from public, anon;
revoke execute on function public.accept_friend_request(uuid) from public, anon;
revoke execute on function public.decline_friend_request(uuid) from public, anon;
revoke execute on function public.cancel_friend_request(uuid) from public, anon;
revoke execute on function public.remove_friend(uuid) from public, anon;
revoke execute on function public.get_friend_requests() from public, anon;
revoke execute on function public.get_friends(uuid) from public, anon;
revoke execute on function public.get_people_you_may_know(integer) from public, anon;
revoke execute on function public.get_profile(uuid) from public, anon;
grant execute on function public.send_friend_request(uuid) to authenticated;
grant execute on function public.accept_friend_request(uuid) to authenticated;
grant execute on function public.decline_friend_request(uuid) to authenticated;
grant execute on function public.cancel_friend_request(uuid) to authenticated;
grant execute on function public.remove_friend(uuid) to authenticated;
grant execute on function public.get_friend_requests() to authenticated;
grant execute on function public.get_friends(uuid) to authenticated;
grant execute on function public.get_people_you_may_know(integer) to authenticated;
grant execute on function public.get_profile(uuid) to authenticated;

commit;
