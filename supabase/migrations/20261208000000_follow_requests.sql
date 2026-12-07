-- Follow requests for private accounts, private follow rows, and the people screens (followers, following, friends,
-- search, suggestions).
--
-- Following a private account now creates a pending request that the account accepts or declines. A private
-- profile is visible to its owner and to its accepted followers. Two people who follow each other are friends.
-- Follow rows are readable only by the two people in them; lists and counts come from the functions below, which
-- leave out anyone blocked either way and private accounts the caller may not view.

alter table public.follows
    add column status text not null default 'accepted' check (status in ('pending', 'accepted'));

-- Before this migration a private account's followers could not see it unless it followed them back. Keep that:
-- existing follows of private accounts become requests, except mutual ones (which already granted access).
update public.follows f set status = 'pending'
from public.users u
where u.id = f.following_id
  and u.private
  and not exists (
      select 1 from public.follows back where back.follower_id = f.following_id and back.following_id = f.follower_id
  );

create index follows_following_status_idx on public.follows (following_id, status);
drop index public.follows_following_idx;

-- True when user a and user b have blocked each other in either direction.
create function public.is_blocked_pair(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.blocks bl
        where (bl.blocker_id = a and bl.blocked_id = b) or (bl.blocker_id = b and bl.blocked_id = a)
    );
$$;
revoke execute on function public.is_blocked_pair(uuid, uuid) from public, anon, authenticated;

-- The server decides a new follow's status; clients can't skip the request or follow across a block.
create function public.prepare_follow() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if public.is_blocked_pair(new.follower_id, new.following_id) then
        raise exception 'You can''t follow this account.' using errcode = '42501';
    end if;
    new.status := case
        when (select u.private from public.users u where u.id = new.following_id) then 'pending'
        else 'accepted'
    end;
    new.created_at := now();
    return new;
end;
$$;
create trigger on_follow_insert before insert on public.follows
    for each row execute function public.prepare_follow();

-- Going public accepts everyone who was waiting.
create function public.accept_requests_when_public() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if old.private and not new.private then
        update public.follows set status = 'accepted' where following_id = new.id and status = 'pending';
    end if;
    return new;
end;
$$;
create trigger on_user_privacy_changed after update of private on public.users
    for each row execute function public.accept_requests_when_public();

-- Accepted followers, not people the owner follows, can see a private profile.
create or replace function public.can_view_profile(profile_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select profile_id = auth.uid()
        or not (select u.private from public.users u where u.id = profile_id)
        or exists (
            select 1 from public.follows f
            where f.follower_id = auth.uid() and f.following_id = profile_id and f.status = 'accepted'
        );
$$;

-- Follow rows: only the two people in them. Removing a follower (or declining a request) is a delete by the
-- followed account.
drop policy "Follows are readable" on public.follows;
create policy "Users see their own follows" on public.follows
    for select to authenticated using (follower_id = auth.uid() or following_id = auth.uid());
create policy "Users remove their followers" on public.follows
    for delete to authenticated using (following_id = auth.uid());

create function public.accept_follow_request(follower uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    update public.follows set status = 'accepted'
    where follower_id = follower and following_id = auth.uid() and status = 'pending';
    if not found then
        raise exception 'That follow request isn''t available anymore.';
    end if;
end;
$$;

-- Accepted followers and following, counted for any profile (counts aren't private).
create function public.follow_counts(profile_id uuid)
returns table (followers integer, following integer)
language sql stable security definer set search_path = '' as $$
    select
        (select count(*) from public.follows f where f.following_id = profile_id and f.status = 'accepted')::integer,
        (select count(*) from public.follows f where f.follower_id = profile_id and f.status = 'accepted')::integer;
$$;

-- Whether the caller may list target's relationships: target is visible to them and not blocked either way.
create function public.can_list_people(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
    select auth.uid() is not null
        and (target = auth.uid() or not public.is_blocked_pair(auth.uid(), target))
        and public.can_view_profile(target);
$$;
revoke execute on function public.can_list_people(uuid) from public, anon, authenticated;

-- A profile's followers, following or friends (mutual follows). Empty when the caller may not view the profile.
-- Leaves out anyone blocked either way with the caller, and private accounts the caller may not view, so a private
-- account's relationships don't show up in a public account's lists.
create function public.get_connections(profile_id uuid, kind text)
returns table (id uuid, username text, name text, imgurl text, private boolean, followed_by_me boolean)
language sql stable security definer set search_path = '' as $$
    with people as (
        select f.follower_id as person from public.follows f
        where kind = 'followers' and f.following_id = profile_id and f.status = 'accepted'
        union
        select f.following_id from public.follows f
        where kind = 'following' and f.follower_id = profile_id and f.status = 'accepted'
        union
        select f.following_id from public.follows f
        join public.follows back
            on back.follower_id = f.following_id and back.following_id = f.follower_id and back.status = 'accepted'
        where kind = 'friends' and f.follower_id = profile_id and f.status = 'accepted'
    )
    select u.id, u.username, u.name, u.imgurl, u.private,
           exists (select 1 from public.follows mine
                   where mine.follower_id = auth.uid() and mine.following_id = u.id and mine.status = 'accepted')
    from people p
    join public.users u on u.id = p.person
    where public.can_list_people(profile_id)
      and (u.id = auth.uid() or (not public.is_blocked_pair(auth.uid(), u.id) and public.can_view_profile(u.id)))
    order by lower(coalesce(u.name, u.username));
$$;

-- People search by username or name. Private accounts are findable (so people can request to follow them), but
-- anyone blocked either way is not.
create function public.search_people(query text)
returns table (id uuid, username text, name text, imgurl text, private boolean)
language sql stable security definer set search_path = '' as $$
    with q as (
        select '%' || replace(replace(replace(lower(trim(query)), '\', '\\'), '%', '\%'), '_', '\_') || '%' as pattern
    )
    select u.id, u.username, u.name, u.imgurl, u.private
    from public.users u, q
    where auth.uid() is not null
      and char_length(trim(query)) >= 2
      and u.id <> auth.uid()
      and (u.username like q.pattern or lower(coalesce(u.name, '')) like q.pattern)
      and not public.is_blocked_pair(auth.uid(), u.id)
    order by (u.username = lower(trim(query))) desc, u.username
    limit 30;
$$;

-- Suggestions: friends of the caller's friends, and members of the caller's church. Leaves out the caller, anyone
-- they already follow or have asked to follow, anyone blocked either way, and private accounts they may not view
-- (so it never reveals a private account's church or friends). Most mutual friends first, then same church.
create function public.people_you_may_know(max_results integer default 20)
returns table (id uuid, username text, name text, imgurl text, mutual_friends integer, same_church boolean)
language sql stable security definer set search_path = '' as $$
    with my_friends as (
        select f.following_id as friend from public.follows f
        join public.follows back
            on back.follower_id = f.following_id and back.following_id = f.follower_id and back.status = 'accepted'
        where f.follower_id = auth.uid() and f.status = 'accepted'
    ),
    friends_of_friends as (
        select f.following_id as candidate, mf.friend from my_friends mf
        join public.follows f on f.follower_id = mf.friend and f.status = 'accepted'
        join public.follows back
            on back.follower_id = f.following_id and back.following_id = f.follower_id and back.status = 'accepted'
    ),
    my_church as (
        select u.church_id from public.users u where u.id = auth.uid()
    ),
    candidates as (
        select candidate from friends_of_friends
        union
        select u.id from public.users u, my_church c where c.church_id is not null and u.church_id = c.church_id
    )
    select u.id, u.username, u.name, u.imgurl,
           (select count(distinct fof.friend) from friends_of_friends fof where fof.candidate = u.id)::integer,
           coalesce(u.church_id = (select church_id from my_church), false)
    from candidates c
    join public.users u on u.id = c.candidate
    where auth.uid() is not null
      and u.id <> auth.uid()
      and not exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.following_id = u.id)
      and not public.is_blocked_pair(auth.uid(), u.id)
      and public.can_view_profile(u.id)
    order by 5 desc, 6 desc, u.username
    limit least(greatest(coalesce(max_results, 20), 1), 50);
$$;

revoke execute on function public.accept_follow_request(uuid) from public, anon;
revoke execute on function public.follow_counts(uuid) from public, anon;
revoke execute on function public.get_connections(uuid, text) from public, anon;
revoke execute on function public.search_people(text) from public, anon;
revoke execute on function public.people_you_may_know(integer) from public, anon;
grant execute on function public.accept_follow_request(uuid) to authenticated;
grant execute on function public.follow_counts(uuid) to authenticated;
grant execute on function public.get_connections(uuid, text) to authenticated;
grant execute on function public.search_people(text) to authenticated;
grant execute on function public.people_you_may_know(integer) to authenticated;
