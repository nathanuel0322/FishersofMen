-- =====================================================================================
-- Fishers of Men: friends, church membership & administration, feed interactions,
-- church chat, events and moderation.
--
-- This migration is additive and idempotent: it only creates tables, columns,
-- functions, triggers and policies, and can be run more than once. Run it in the
-- Supabase SQL editor (or `supabase db push`) before shipping the new client.
-- =====================================================================================

-- -------------------------------------------------------------------------------------
-- Existing tables: new columns
-- -------------------------------------------------------------------------------------

alter table public.churches
    add column if not exists description   text,
    add column if not exists denomination  text,
    add column if not exists service_times text,
    add column if not exists website       text,
    add column if not exists phone         text,
    add column if not exists email         text,
    add column if not exists join_policy   text not null default 'open';

do $$ begin
    alter table public.churches
        add constraint churches_join_policy_check check (join_policy in ('open', 'approval'));
exception when duplicate_object then null; end $$;

alter table public.users
    add column if not exists name      text,
    add column if not exists bio       text,
    add column if not exists private   boolean not null default false,
    add column if not exists favorites bigint[] not null default '{}',
    add column if not exists church_id bigint;

alter table public.posts
    add column if not exists is_announcement boolean not null default false,
    add column if not exists pinned          boolean not null default false;

-- Usernames are how people find each other, so keep them unique (case-insensitive).
-- If duplicates already exist the index is skipped; clean them up and re-run.
do $$ begin
    create unique index if not exists users_username_lower_key on public.users (lower(username));
exception when unique_violation then
    raise notice 'Skipped users_username_lower_key: duplicate usernames exist';
end $$;

-- -------------------------------------------------------------------------------------
-- New tables
-- -------------------------------------------------------------------------------------

-- People who can approve church claims. Managed from the SQL editor only:
--   insert into public.platform_admins (user_id) values ('<your auth user id>');
create table if not exists public.platform_admins (
    user_id    uuid primary key references public.users (id) on delete cascade,
    created_at timestamptz not null default now()
);

-- Follow graph. Following a private account creates a pending request.
-- Two people who follow each other are shown as friends.
create table if not exists public.follows (
    follower_id  uuid not null references public.users (id) on delete cascade,
    following_id uuid not null references public.users (id) on delete cascade,
    status       text not null default 'accepted' check (status in ('pending', 'accepted')),
    created_at   timestamptz not null default now(),
    primary key (follower_id, following_id),
    check (follower_id <> following_id)
);
create index if not exists follows_following_idx on public.follows (following_id, status);

create table if not exists public.blocks (
    blocker_id uuid not null references public.users (id) on delete cascade,
    blocked_id uuid not null references public.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (blocker_id, blocked_id),
    check (blocker_id <> blocked_id)
);
create index if not exists blocks_blocked_idx on public.blocks (blocked_id);

-- A user belongs to (at most) one home church. users.church_id mirrors the active row.
create table if not exists public.church_members (
    church_id  bigint not null references public.churches (id) on delete cascade,
    user_id    uuid   not null unique references public.users (id) on delete cascade,
    role       text   not null default 'member' check (role in ('member', 'admin', 'owner')),
    status     text   not null default 'active' check (status in ('pending', 'active')),
    created_at timestamptz not null default now(),
    primary key (church_id, user_id)
);
create index if not exists church_members_church_idx on public.church_members (church_id, status);

-- Church leaders request ownership of a church listing; a platform admin reviews it.
create table if not exists public.church_claims (
    id          bigint generated always as identity primary key,
    church_id   bigint not null references public.churches (id) on delete cascade,
    user_id     uuid   not null default auth.uid() references public.users (id) on delete cascade,
    role_title  text,
    message     text,
    status      text   not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
    reviewed_by uuid references public.users (id) on delete set null,
    reviewed_at timestamptz,
    created_at  timestamptz not null default now()
);
create unique index if not exists church_claims_one_pending_idx
    on public.church_claims (church_id, user_id) where status = 'pending';

create table if not exists public.church_events (
    id          bigint generated always as identity primary key,
    church_id   bigint not null references public.churches (id) on delete cascade,
    title       text   not null check (char_length(title) between 1 and 120),
    description text,
    location    text,
    starts_at   timestamptz not null,
    ends_at     timestamptz,
    created_by  uuid default auth.uid() references public.users (id) on delete set null,
    created_at  timestamptz not null default now(),
    check (ends_at is null or ends_at >= starts_at)
);
create index if not exists church_events_church_idx on public.church_events (church_id, starts_at);

create table if not exists public.post_likes (
    post_id    bigint not null references public.posts (id) on delete cascade,
    user_id    uuid   not null default auth.uid() references public.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);

create table if not exists public.post_comments (
    id         bigint generated always as identity primary key,
    post_id    bigint not null references public.posts (id) on delete cascade,
    user_id    uuid   not null default auth.uid() references public.users (id) on delete cascade,
    body       text   not null check (char_length(body) between 1 and 1000),
    created_at timestamptz not null default now()
);
create index if not exists post_comments_post_idx on public.post_comments (post_id, created_at);

-- Group chat for each church's members.
create table if not exists public.church_messages (
    id         bigint generated always as identity primary key,
    church_id  bigint not null references public.churches (id) on delete cascade,
    user_id    uuid   not null default auth.uid() references public.users (id) on delete cascade,
    body       text   not null check (char_length(body) between 1 and 2000),
    created_at timestamptz not null default now()
);
create index if not exists church_messages_church_idx on public.church_messages (church_id, id desc);

create table if not exists public.reports (
    id          bigint generated always as identity primary key,
    reporter_id uuid not null default auth.uid() references public.users (id) on delete cascade,
    target_type text not null check (target_type in ('user', 'post', 'comment', 'message', 'church')),
    target_id   text not null,
    reason      text not null check (char_length(reason) between 1 and 500),
    status      text not null default 'open' check (status in ('open', 'resolved')),
    created_at  timestamptz not null default now()
);

-- -------------------------------------------------------------------------------------
-- Helper functions (security definer so RLS policies can call them without recursion)
-- -------------------------------------------------------------------------------------

create or replace function public.is_platform_admin()
returns boolean language sql stable security definer set search_path = public as $$
    select exists (select 1 from platform_admins where user_id = auth.uid());
$$;

create or replace function public.is_church_member(cid bigint)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from church_members
        where church_id = cid and user_id = auth.uid() and status = 'active'
    );
$$;

create or replace function public.is_church_admin(cid bigint)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from church_members
        where church_id = cid and user_id = auth.uid() and status = 'active' and role in ('admin', 'owner')
    );
$$;

create or replace function public.is_blocked_pair(a uuid, b uuid)
returns boolean language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from blocks
        where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
    );
$$;

-- -------------------------------------------------------------------------------------
-- Triggers
-- -------------------------------------------------------------------------------------

-- Create the public profile row when someone signs up. Never blocks sign-up.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    begin
        insert into public.users (id, email, username)
        values (new.id, new.email, nullif(trim(new.raw_user_meta_data ->> 'username'), ''))
        on conflict (id) do nothing;
    exception when others then
        raise warning 'handle_new_user could not create profile for %: %', new.id, sqlerrm;
    end;
    return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
    after insert on auth.users
    for each row execute function public.handle_new_user();

-- Follow requests to private accounts start out pending.
create or replace function public.follows_before_insert()
returns trigger language plpgsql security definer set search_path = public as $$
declare
    target_private boolean;
begin
    if public.is_blocked_pair(new.follower_id, new.following_id) then
        raise exception 'You can''t follow this account';
    end if;
    select coalesce(private, false) into target_private from users where id = new.following_id;
    new.status := case when target_private then 'pending' else 'accepted' end;
    new.created_at := now();
    return new;
end $$;

drop trigger if exists follows_before_insert on public.follows;
create trigger follows_before_insert
    before insert on public.follows
    for each row execute function public.follows_before_insert();

-- Going public accepts everyone who was waiting.
create or replace function public.users_after_privacy_change()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    if coalesce(old.private, false) and not coalesce(new.private, false) then
        update follows set status = 'accepted' where following_id = new.id and status = 'pending';
    end if;
    return new;
end $$;

drop trigger if exists users_after_privacy_change on public.users;
create trigger users_after_privacy_change
    after update of private on public.users
    for each row execute function public.users_after_privacy_change();

-- Blocking someone removes any follow relationship in either direction.
create or replace function public.blocks_after_insert()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    delete from follows
    where (follower_id = new.blocker_id and following_id = new.blocked_id)
       or (follower_id = new.blocked_id and following_id = new.blocker_id);
    return new;
end $$;

drop trigger if exists blocks_after_insert on public.blocks;
create trigger blocks_after_insert
    after insert on public.blocks
    for each row execute function public.blocks_after_insert();

-- Keep users.church_id (used by the feed) in sync with the user's active membership.
create or replace function public.sync_user_home_church()
returns trigger language plpgsql security definer set search_path = public as $$
begin
    if tg_op = 'DELETE' then
        update users set church_id = null where id = old.user_id;
        return old;
    end if;
    update users
    set church_id = case when new.status = 'active' then new.church_id else null end
    where id = new.user_id;
    return new;
end $$;

drop trigger if exists church_members_sync_home on public.church_members;
create trigger church_members_sync_home
    after insert or update or delete on public.church_members
    for each row execute function public.sync_user_home_church();

-- Backfill memberships for anyone who already had a church_id set.
insert into public.church_members (church_id, user_id, role, status)
select u.church_id::text::bigint, u.id, 'member', 'active'
from public.users u
where u.church_id is not null
  and u.church_id::text ~ '^\d+$'
  and exists (select 1 from public.churches c where c.id = u.church_id::text::bigint)
on conflict do nothing;

-- -------------------------------------------------------------------------------------
-- RPCs (multi-step actions with their own permission checks)
-- -------------------------------------------------------------------------------------

create or replace function public.respond_follow_request(follower uuid, accept boolean)
returns void language plpgsql security definer set search_path = public as $$
begin
    if accept then
        update follows set status = 'accepted'
        where follower_id = follower and following_id = auth.uid() and status = 'pending';
    else
        delete from follows
        where follower_id = follower and following_id = auth.uid() and status = 'pending';
    end if;
end $$;

-- Join (or request to join) a church. Leaves the user's previous church.
-- Returns the resulting membership status: 'active' or 'pending'.
create or replace function public.join_church(cid bigint)
returns text language plpgsql security definer set search_path = public as $$
declare
    v_policy text;
    existing church_members%rowtype;
    v_status text;
begin
    if auth.uid() is null then raise exception 'Not signed in'; end if;

    select join_policy into v_policy from churches where id = cid;
    if not found then raise exception 'Church not found'; end if;

    select * into existing from church_members where user_id = auth.uid();
    if found then
        if existing.church_id = cid then return existing.status; end if;
        if existing.role = 'owner' and existing.status = 'active' then
            raise exception 'Transfer ownership of your current church before joining another';
        end if;
        delete from church_members where user_id = auth.uid();
    end if;

    v_status := case when v_policy = 'approval' then 'pending' else 'active' end;
    insert into church_members (church_id, user_id, role, status) values (cid, auth.uid(), 'member', v_status);
    return v_status;
end $$;

create or replace function public.leave_church()
returns void language plpgsql security definer set search_path = public as $$
begin
    if exists (
        select 1 from church_members where user_id = auth.uid() and role = 'owner' and status = 'active'
    ) then
        raise exception 'Transfer ownership before leaving your church';
    end if;
    delete from church_members where user_id = auth.uid();
end $$;

create or replace function public.approve_church_member(cid bigint, member uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
    if not public.is_church_admin(cid) then raise exception 'Only church admins can do that'; end if;
    update church_members set status = 'active' where church_id = cid and user_id = member and status = 'pending';
end $$;

-- Admins can remove members and decline requests; only the owner can remove admins.
create or replace function public.remove_church_member(cid bigint, member uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
    my_role     text;
    target_role text;
begin
    select role into my_role from church_members
    where church_id = cid and user_id = auth.uid() and status = 'active';
    select role into target_role from church_members where church_id = cid and user_id = member;

    if my_role is null or my_role = 'member' then raise exception 'Only church admins can do that'; end if;
    if target_role is null then return; end if;
    if target_role = 'owner' then raise exception 'The owner can''t be removed'; end if;
    if target_role = 'admin' and my_role <> 'owner' then raise exception 'Only the owner can remove admins'; end if;

    delete from church_members where church_id = cid and user_id = member;
end $$;

-- Owner-only. Making someone else the owner demotes the current owner to admin.
create or replace function public.set_church_member_role(cid bigint, member uuid, new_role text)
returns void language plpgsql security definer set search_path = public as $$
begin
    if new_role not in ('member', 'admin', 'owner') then raise exception 'Invalid role'; end if;
    if not exists (
        select 1 from church_members
        where church_id = cid and user_id = auth.uid() and role = 'owner' and status = 'active'
    ) then
        raise exception 'Only the church owner can change roles';
    end if;
    if member = auth.uid() then raise exception 'Transfer ownership to someone else instead'; end if;
    if not exists (
        select 1 from church_members where church_id = cid and user_id = member and status = 'active'
    ) then
        raise exception 'That person isn''t an active member';
    end if;

    if new_role = 'owner' then
        update church_members set role = 'admin' where church_id = cid and user_id = auth.uid();
    end if;
    update church_members set role = new_role where church_id = cid and user_id = member;
end $$;

-- Platform admins approve or reject a church claim. Approval makes the claimant the owner.
create or replace function public.review_church_claim(claim_id bigint, approve boolean)
returns void language plpgsql security definer set search_path = public as $$
declare
    claim church_claims%rowtype;
begin
    if not public.is_platform_admin() then raise exception 'Only platform admins can review claims'; end if;

    select * into claim from church_claims where id = claim_id and status = 'pending';
    if not found then raise exception 'Claim not found or already reviewed'; end if;

    if approve then
        if exists (
            select 1 from church_members
            where church_id = claim.church_id and role = 'owner' and user_id <> claim.user_id
        ) then
            raise exception 'This church already has an owner';
        end if;
        if exists (
            select 1 from church_members
            where user_id = claim.user_id and role = 'owner' and church_id <> claim.church_id
        ) then
            raise exception 'This person already owns another church';
        end if;

        delete from church_members where user_id = claim.user_id and church_id <> claim.church_id;
        insert into church_members (church_id, user_id, role, status)
        values (claim.church_id, claim.user_id, 'owner', 'active')
        on conflict (church_id, user_id) do update set role = 'owner', status = 'active';

        -- Any other pending claims for this church are now moot.
        update church_claims
        set status = 'rejected', reviewed_by = auth.uid(), reviewed_at = now()
        where church_id = claim.church_id and status = 'pending' and id <> claim.id;
    end if;

    update church_claims
    set status = case when approve then 'approved' else 'rejected' end,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    where id = claim.id;
end $$;

-- Required by the App Store for apps with account creation.
create or replace function public.delete_own_account()
returns void language plpgsql security definer set search_path = public, auth as $$
declare
    uid uuid := auth.uid();
begin
    if uid is null then raise exception 'Not signed in'; end if;
    if exists (select 1 from church_members where user_id = uid and role = 'owner' and status = 'active') then
        raise exception 'Transfer ownership of your church before deleting your account';
    end if;
    delete from public.posts where user_id = uid;
    delete from public.users where id = uid;
    delete from auth.users where id = uid;
end $$;

-- Only signed-in users may call the RPCs.
do $$
declare
    fn text;
begin
    foreach fn in array array[
        'public.respond_follow_request(uuid, boolean)',
        'public.join_church(bigint)',
        'public.leave_church()',
        'public.approve_church_member(bigint, uuid)',
        'public.remove_church_member(bigint, uuid)',
        'public.set_church_member_role(bigint, uuid, text)',
        'public.review_church_claim(bigint, boolean)',
        'public.delete_own_account()'
    ] loop
        execute format('revoke execute on function %s from public, anon', fn);
        execute format('grant execute on function %s to authenticated', fn);
    end loop;
end $$;

-- -------------------------------------------------------------------------------------
-- Feed view: posts with counts, hiding anyone the viewer has blocked (or who blocked them)
-- -------------------------------------------------------------------------------------

create or replace view public.feed_posts with (security_invoker = true) as
select
    p.*,
    (select count(*) from public.post_likes l where l.post_id = p.id)::int    as like_count,
    (select count(*) from public.post_comments c where c.post_id = p.id)::int as comment_count,
    exists (select 1 from public.post_likes l where l.post_id = p.id and l.user_id = auth.uid()) as liked_by_me
from public.posts p
where not public.is_blocked_pair(auth.uid(), p.user_id);

-- -------------------------------------------------------------------------------------
-- Row level security
-- -------------------------------------------------------------------------------------

alter table public.platform_admins enable row level security;
alter table public.follows         enable row level security;
alter table public.blocks          enable row level security;
alter table public.church_members  enable row level security;
alter table public.church_claims   enable row level security;
alter table public.church_events   enable row level security;
alter table public.post_likes      enable row level security;
alter table public.post_comments   enable row level security;
alter table public.church_messages enable row level security;
alter table public.reports         enable row level security;
alter table public.posts           enable row level security;
-- Without RLS on these, any signed-in user could edit any church listing or anyone's profile.
-- Anything that writes them with the anon key (e.g. a church import script) must use the service role key instead.
alter table public.churches        enable row level security;
alter table public.users           enable row level security;

-- Policies are dropped and recreated so this file can be re-run.
do $$
declare
    r record;
begin
    for r in
        select policyname, tablename from pg_policies
        where schemaname = 'public' and policyname like 'fom:%'
    loop
        execute format('drop policy %I on public.%I', r.policyname, r.tablename);
    end loop;
end $$;

-- platform_admins: readable only through is_platform_admin().

-- follows
create policy "fom: read accepted or own follows" on public.follows for select to authenticated
    using (status = 'accepted' or follower_id = auth.uid() or following_id = auth.uid());
create policy "fom: follow as yourself" on public.follows for insert to authenticated
    with check (follower_id = auth.uid());
create policy "fom: unfollow or remove follower" on public.follows for delete to authenticated
    using (follower_id = auth.uid() or following_id = auth.uid());

-- blocks
create policy "fom: read own blocks" on public.blocks for select to authenticated
    using (blocker_id = auth.uid());
create policy "fom: block as yourself" on public.blocks for insert to authenticated
    with check (blocker_id = auth.uid());
create policy "fom: unblock" on public.blocks for delete to authenticated
    using (blocker_id = auth.uid());

-- church_members: changes go through the RPCs above.
create policy "fom: read memberships" on public.church_members for select to authenticated
    using (status = 'active' or user_id = auth.uid() or public.is_church_admin(church_id));

-- church_claims
create policy "fom: read own claims" on public.church_claims for select to authenticated
    using (user_id = auth.uid() or public.is_platform_admin());
create policy "fom: submit claim" on public.church_claims for insert to authenticated
    with check (user_id = auth.uid() and status = 'pending' and reviewed_by is null);

-- church_events
create policy "fom: read events" on public.church_events for select to authenticated using (true);
create policy "fom: admins add events" on public.church_events for insert to authenticated
    with check (public.is_church_admin(church_id));
create policy "fom: admins edit events" on public.church_events for update to authenticated
    using (public.is_church_admin(church_id)) with check (public.is_church_admin(church_id));
create policy "fom: admins delete events" on public.church_events for delete to authenticated
    using (public.is_church_admin(church_id));

-- churches: everyone can browse; church admins can edit their listing.
create policy "fom: anyone reads churches" on public.churches for select to anon, authenticated using (true);
create policy "fom: church admins update church" on public.churches for update to authenticated
    using (public.is_church_admin(id)) with check (public.is_church_admin(id));

-- users: profiles are public (sign-up checks username availability before signing in);
-- people can only create and edit their own row.
create policy "fom: anyone reads profiles" on public.users for select to anon, authenticated using (true);
create policy "fom: create own profile" on public.users for insert to authenticated
    with check (id = auth.uid());
create policy "fom: edit own profile" on public.users for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());

-- posts
create policy "fom: read posts" on public.posts for select to authenticated using (true);
create policy "fom: members post to their church" on public.posts for insert to authenticated
    with check (
        user_id = auth.uid()
        and public.is_church_member(church_id::text::bigint)
        and (not is_announcement or public.is_church_admin(church_id::text::bigint))
    );
create policy "fom: authors and admins edit posts" on public.posts for update to authenticated
    using (user_id = auth.uid() or public.is_church_admin(church_id::text::bigint))
    with check (user_id = auth.uid() or public.is_church_admin(church_id::text::bigint));
create policy "fom: authors and admins delete posts" on public.posts for delete to authenticated
    using (user_id = auth.uid() or public.is_church_admin(church_id::text::bigint));

-- post_likes
create policy "fom: read likes" on public.post_likes for select to authenticated using (true);
create policy "fom: like as yourself" on public.post_likes for insert to authenticated
    with check (user_id = auth.uid());
create policy "fom: unlike" on public.post_likes for delete to authenticated
    using (user_id = auth.uid());

-- post_comments
create policy "fom: read comments" on public.post_comments for select to authenticated using (true);
create policy "fom: members comment" on public.post_comments for insert to authenticated
    with check (
        user_id = auth.uid()
        and exists (
            select 1 from public.posts p
            where p.id = post_id and public.is_church_member(p.church_id::text::bigint)
        )
    );
create policy "fom: authors and admins delete comments" on public.post_comments for delete to authenticated
    using (
        user_id = auth.uid()
        or exists (
            select 1 from public.posts p
            where p.id = post_id and public.is_church_admin(p.church_id::text::bigint)
        )
    );

-- church_messages
create policy "fom: members read chat" on public.church_messages for select to authenticated
    using (public.is_church_member(church_id));
create policy "fom: members send chat" on public.church_messages for insert to authenticated
    with check (user_id = auth.uid() and public.is_church_member(church_id));
create policy "fom: authors and admins delete chat" on public.church_messages for delete to authenticated
    using (user_id = auth.uid() or public.is_church_admin(church_id));

-- reports
create policy "fom: file reports" on public.reports for insert to authenticated
    with check (reporter_id = auth.uid());
create policy "fom: read own reports" on public.reports for select to authenticated
    using (reporter_id = auth.uid() or public.is_platform_admin());

-- -------------------------------------------------------------------------------------
-- Realtime
-- -------------------------------------------------------------------------------------

do $$
declare
    t text;
begin
    foreach t in array array['posts', 'post_comments', 'church_messages', 'follows'] loop
        begin
            execute format('alter publication supabase_realtime add table public.%I', t);
        exception when duplicate_object then null;
        end;
    end loop;
end $$;
