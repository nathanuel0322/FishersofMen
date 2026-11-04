-- FishersofMen: joining churches, posts with comments and likes, follows (with private accounts),
-- blocking, and church admins.
--
-- Apply once in the Supabase dashboard (SQL Editor -> paste -> Run), or with `supabase db push`.
-- It runs in a single transaction and is safe to re-run. It never drops or rewrites existing data:
-- it adds tables, functions and policies, and only *adds* columns to existing tables.
--
-- It expects the existing tables to look the way the app uses them, and aborts with a clear message
-- if they don't:
--   public.users.id      uuid (the same id as auth.users.id)
--   public.churches.id   an integer type
--   public.posts.id      an integer type, public.posts.user_id uuid (posts is created if missing)
--   public.users.blocked uuid[] if it already exists
--
-- After applying: make someone a church admin by inserting a row into public.church_admins
-- (Table Editor or SQL: insert into public.church_admins (church_id, user_id) values (<church>, '<uuid>');)

begin;

-- ---------------------------------------------------------------------------------------------
-- Existing tables: add the columns the app needs
-- ---------------------------------------------------------------------------------------------

alter table public.users add column if not exists church_id bigint references public.churches (id) on delete set null;
alter table public.users add column if not exists username text;
alter table public.users add column if not exists name text;
alter table public.users add column if not exists bio text;
alter table public.users add column if not exists imgurl text;
alter table public.users add column if not exists coverurl text;
alter table public.users add column if not exists private boolean not null default false;
alter table public.users add column if not exists blocked uuid[] not null default '{}';

alter table public.churches add column if not exists description text;
alter table public.churches add column if not exists website text;
alter table public.churches add column if not exists phone text;
alter table public.churches add column if not exists service_times text;

create table if not exists public.posts (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    user_id uuid not null references public.users (id) on delete cascade,
    church_id bigint not null references public.churches (id) on delete cascade,
    title text not null,
    body text not null,
    likes integer not null default 0
);
alter table public.posts add column if not exists likes integer not null default 0;

-- ---------------------------------------------------------------------------------------------
-- Check the assumptions above before building on them
-- ---------------------------------------------------------------------------------------------

create function pg_temp.coltype(tbl regclass, col text) returns text language sql stable as $$
    select format_type(atttypid, atttypmod) from pg_attribute
    where attrelid = tbl and attname = col and attnum > 0 and not attisdropped
$$;

do $$
declare
    t text;
begin
    t := pg_temp.coltype('public.users', 'id');
    if t is distinct from 'uuid' then
        raise exception 'FishersofMen migration: expected public.users.id to be uuid, found %', t;
    end if;
    t := pg_temp.coltype('public.churches', 'id');
    if t not in ('smallint', 'integer', 'bigint') then
        raise exception 'FishersofMen migration: expected public.churches.id to be an integer type, found %', t;
    end if;
    t := pg_temp.coltype('public.posts', 'id');
    if t not in ('smallint', 'integer', 'bigint') then
        raise exception 'FishersofMen migration: expected public.posts.id to be an integer type, found %', t;
    end if;
    t := pg_temp.coltype('public.posts', 'user_id');
    if t is distinct from 'uuid' then
        raise exception 'FishersofMen migration: expected public.posts.user_id to be uuid, found %', t;
    end if;
    t := pg_temp.coltype('public.users', 'blocked');
    if t is distinct from 'uuid[]' then
        raise exception 'FishersofMen migration: expected public.users.blocked to be uuid[], found %', t;
    end if;
    if pg_temp.coltype('public.posts', 'church_id') is null then
        raise exception 'FishersofMen migration: public.posts has no church_id column';
    end if;
    if to_regclass('public.comments') is not null then
        if pg_temp.coltype('public.comments', 'post_id') is null or pg_temp.coltype('public.comments', 'user_id') is null
           or pg_temp.coltype('public.comments', 'content') is null or pg_temp.coltype('public.comments', 'created_at') is null then
            raise exception 'FishersofMen migration: public.comments exists but lacks post_id/user_id/content/created_at';
        end if;
    end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- New tables
-- ---------------------------------------------------------------------------------------------

create table if not exists public.comments (
    id bigint generated always as identity primary key,
    post_id bigint not null references public.posts (id) on delete cascade,
    user_id uuid not null references public.users (id) on delete cascade,
    content text not null check (char_length(content) between 1 and 2000),
    created_at timestamptz not null default now()
);
create index if not exists comments_post_id_idx on public.comments (post_id, created_at);

create table if not exists public.post_likes (
    post_id bigint not null references public.posts (id) on delete cascade,
    user_id uuid not null references public.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (post_id, user_id)
);
create index if not exists post_likes_user_id_idx on public.post_likes (user_id);

-- status is decided by a trigger: 'pending' when the followed account is private, else 'accepted'
create table if not exists public.follows (
    follower_id uuid not null references public.users (id) on delete cascade,
    following_id uuid not null references public.users (id) on delete cascade,
    status text not null default 'accepted' check (status in ('pending', 'accepted')),
    created_at timestamptz not null default now(),
    primary key (follower_id, following_id),
    check (follower_id <> following_id)
);
create index if not exists follows_following_id_idx on public.follows (following_id, status);

-- managed from the dashboard; there is no way to become an admin from the app
create table if not exists public.church_admins (
    church_id bigint not null references public.churches (id) on delete cascade,
    user_id uuid not null references public.users (id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (church_id, user_id)
);

-- ---------------------------------------------------------------------------------------------
-- Helpers used by policies (security definer so they can read users/church_admins under RLS)
-- church ids are compared as text so this works whatever type users/posts.church_id use
-- ---------------------------------------------------------------------------------------------

create or replace function public.my_church_id() returns text
language sql stable security definer set search_path = public as $$
    select church_id::text from public.users where id = auth.uid()
$$;

create or replace function public.is_church_admin(target_church text) returns boolean
language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.church_admins
        where church_id::text = target_church and user_id = auth.uid()
    )
$$;

create or replace function public.can_see_post(target_post bigint) returns boolean
language sql stable security definer set search_path = public as $$
    select exists (
        select 1 from public.posts p
        where p.id = target_post
          and (p.church_id::text = public.my_church_id() or public.is_church_admin(p.church_id::text))
    )
$$;

-- ---------------------------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------------------------

-- keep posts.likes in step with post_likes (clients can't update posts directly)
create or replace function public.fom_post_likes_count() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if tg_op = 'INSERT' then
        update public.posts set likes = likes + 1 where id = new.post_id;
    else
        update public.posts set likes = greatest(likes - 1, 0) where id = old.post_id;
    end if;
    return null;
end $$;

drop trigger if exists fom_post_likes_count on public.post_likes;
create trigger fom_post_likes_count after insert or delete on public.post_likes
    for each row execute function public.fom_post_likes_count();

create or replace function public.fom_follows_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if exists (select 1 from public.users where id = new.following_id and new.follower_id = any (blocked))
       or exists (select 1 from public.users where id = new.follower_id and new.following_id = any (blocked)) then
        raise exception 'You can''t follow this account.';
    end if;
    select case when coalesce(private, false) then 'pending' else 'accepted' end into new.status
    from public.users where id = new.following_id;
    return new;
end $$;

drop trigger if exists fom_follows_before_insert on public.follows;
create trigger fom_follows_before_insert before insert on public.follows
    for each row execute function public.fom_follows_before_insert();

-- the only allowed update is accepting a request
create or replace function public.fom_follows_before_update() returns trigger
language plpgsql as $$
begin
    if new.follower_id <> old.follower_id or new.following_id <> old.following_id or new.status <> 'accepted' then
        raise exception 'Only accepting a follow request is allowed.';
    end if;
    return new;
end $$;

drop trigger if exists fom_follows_before_update on public.follows;
create trigger fom_follows_before_update before update on public.follows
    for each row execute function public.fom_follows_before_update();

-- switching an account to public accepts its pending requests
create or replace function public.fom_users_went_public() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    update public.follows set status = 'accepted' where following_id = new.id and status = 'pending';
    return null;
end $$;

drop trigger if exists fom_users_went_public on public.users;
create trigger fom_users_went_public after update of private on public.users
    for each row when (coalesce(old.private, false) and not coalesce(new.private, false))
    execute function public.fom_users_went_public();

-- ---------------------------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------------------------

-- posts: church members (and that church's admins) can read; members post as themselves to their
-- own church; authors and church admins can delete
alter table public.posts enable row level security;
drop policy if exists fom_posts_select on public.posts;
create policy fom_posts_select on public.posts for select to authenticated
    using (church_id::text = public.my_church_id() or public.is_church_admin(church_id::text));
drop policy if exists fom_posts_insert on public.posts;
create policy fom_posts_insert on public.posts for insert to authenticated
    with check (user_id = auth.uid() and church_id::text = public.my_church_id());
drop policy if exists fom_posts_delete on public.posts;
create policy fom_posts_delete on public.posts for delete to authenticated
    using (user_id = auth.uid() or public.is_church_admin(church_id::text));

alter table public.comments enable row level security;
drop policy if exists fom_comments_select on public.comments;
create policy fom_comments_select on public.comments for select to authenticated
    using (public.can_see_post(post_id));
drop policy if exists fom_comments_insert on public.comments;
create policy fom_comments_insert on public.comments for insert to authenticated
    with check (user_id = auth.uid() and public.can_see_post(post_id));
drop policy if exists fom_comments_delete on public.comments;
create policy fom_comments_delete on public.comments for delete to authenticated
    using (
        user_id = auth.uid()
        or exists (select 1 from public.posts p where p.id = post_id and public.is_church_admin(p.church_id::text))
    );

alter table public.post_likes enable row level security;
drop policy if exists fom_post_likes_select on public.post_likes;
create policy fom_post_likes_select on public.post_likes for select to authenticated
    using (public.can_see_post(post_id));
drop policy if exists fom_post_likes_insert on public.post_likes;
create policy fom_post_likes_insert on public.post_likes for insert to authenticated
    with check (user_id = auth.uid() and public.can_see_post(post_id));
drop policy if exists fom_post_likes_delete on public.post_likes;
create policy fom_post_likes_delete on public.post_likes for delete to authenticated
    using (user_id = auth.uid());

-- follower counts are public; you can follow as yourself, accept requests to you, and remove
-- either side of a follow you're part of
alter table public.follows enable row level security;
drop policy if exists fom_follows_select on public.follows;
create policy fom_follows_select on public.follows for select to authenticated using (true);
drop policy if exists fom_follows_insert on public.follows;
create policy fom_follows_insert on public.follows for insert to authenticated
    with check (follower_id = auth.uid());
drop policy if exists fom_follows_update on public.follows;
create policy fom_follows_update on public.follows for update to authenticated
    using (following_id = auth.uid()) with check (following_id = auth.uid());
drop policy if exists fom_follows_delete on public.follows;
create policy fom_follows_delete on public.follows for delete to authenticated
    using (follower_id = auth.uid() or following_id = auth.uid());

alter table public.church_admins enable row level security;
drop policy if exists fom_church_admins_select on public.church_admins;
create policy fom_church_admins_select on public.church_admins for select to authenticated using (true);

-- ---------------------------------------------------------------------------------------------
-- RPCs
-- ---------------------------------------------------------------------------------------------

-- Another user's profile, with private details only for themselves and accepted followers.
-- Returns null if the user doesn't exist or has blocked the caller.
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
    visible := coalesce(target = me, false) or not coalesce(u.private, false) or coalesce(my_status = 'accepted', false);
    return json_build_object(
        'id', u.id,
        'username', u.username,
        'name', u.name,
        'imgurl', u.imgurl,
        'coverurl', u.coverurl,
        'private', coalesce(u.private, false),
        'follow_status', my_status,
        'can_view', visible,
        'followers_count', (select count(*) from public.follows where following_id = target and status = 'accepted'),
        'following_count', (select count(*) from public.follows where follower_id = target and status = 'accepted'),
        'pending_requests_count', case when target = me then
            (select count(*) from public.follows where following_id = target and status = 'pending') end,
        'bio', case when visible then u.bio end,
        'church', case when visible then
            (select json_build_object('id', c.id, 'name', c.name) from public.churches c where c.id::text = u.church_id::text) end
    );
end $$;

-- block: add to the caller's blocked list and remove any follow between the two
create or replace function public.block_user(target uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    if auth.uid() is null then raise exception 'Not signed in.'; end if;
    if target = auth.uid() then raise exception 'You can''t block yourself.'; end if;
    update public.users set blocked = array_append(coalesce(blocked, '{}'), target)
    where id = auth.uid() and not coalesce(target = any (blocked), false);
    delete from public.follows
    where (follower_id = auth.uid() and following_id = target) or (follower_id = target and following_id = auth.uid());
end $$;

create or replace function public.update_church_profile(
    target_church bigint, new_description text, new_website text, new_phone text, new_service_times text
) returns public.churches
language plpgsql security definer set search_path = public as $$
declare
    updated public.churches;
begin
    if not public.is_church_admin(target_church::text) then
        raise exception 'Only this church''s admins can edit it.' using errcode = '42501';
    end if;
    update public.churches
    set description = nullif(trim(new_description), ''),
        website = nullif(trim(new_website), ''),
        phone = nullif(trim(new_phone), ''),
        service_times = nullif(trim(new_service_times), '')
    where id = target_church
    returning * into updated;
    return updated;
end $$;

create or replace function public.remove_church_member(member uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
    member_church text;
begin
    select church_id::text into member_church from public.users where id = member;
    if member_church is null or not public.is_church_admin(member_church) then
        raise exception 'Only this church''s admins can remove members.' using errcode = '42501';
    end if;
    if exists (select 1 from public.church_admins where church_id::text = member_church and user_id = member) then
        raise exception 'Church admins can''t be removed here.';
    end if;
    update public.users set church_id = null where id = member;
end $$;

revoke execute on function public.get_profile(uuid) from public, anon;
revoke execute on function public.block_user(uuid) from public, anon;
revoke execute on function public.update_church_profile(bigint, text, text, text, text) from public, anon;
revoke execute on function public.remove_church_member(uuid) from public, anon;
grant execute on function public.get_profile(uuid) to authenticated;
grant execute on function public.block_user(uuid) to authenticated;
grant execute on function public.update_church_profile(bigint, text, text, text, text) to authenticated;
grant execute on function public.remove_church_member(uuid) to authenticated;

commit;
