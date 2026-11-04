-- FishersofMen: lock down users/churches, create profiles on signup, account deletion, reporting.
--
-- Apply after 20261104120000_social_features.sql (SQL Editor -> paste -> Run, or `supabase db push`).
-- Runs in one transaction and is safe to re-run.
--
-- What changes for existing data/clients:
--   * public.users gets row level security and column-level grants. Signed-in users can read only
--     id, username, name, imgurl, coverurl and private of other users; their own full row comes from
--     get_my_user(). Emails, bios, churches, favorites and block lists are no longer readable by others.
--     The anon key can no longer read or write users at all.
--   * public.churches gets row level security: readable by everyone, writable only with the service
--     role key (the dashboard, or a server/script using SUPABASE_SERVICE_ROLE_KEY) or by church admins
--     through update_church_profile(). If something loads churches with the anon key, switch it to the
--     service role key.
--   * The last statement lists any older policies on users/posts/churches that this migration didn't
--     create. Policies are permissive (OR-ed together), so review those and drop any that grant more
--     than intended, e.g. "Enable update for all users".

begin;

do $$
begin
    if to_regclass('public.follows') is null then
        raise exception 'FishersofMen migration: apply 20261104120000_social_features.sql first';
    end if;
    if not exists (
        select 1 from pg_index i
        where i.indrelid = 'public.users'::regclass and i.indisunique and i.indnatts = 1
          and i.indkey[0] = (select attnum from pg_attribute where attrelid = 'public.users'::regclass and attname = 'id')
    ) then
        raise exception 'FishersofMen migration: public.users.id needs a primary key or unique constraint';
    end if;
end $$;

alter table public.users add column if not exists email text;
alter table public.users add column if not exists favorites bigint[] not null default '{}';

-- Profile rows are created here, so the app doesn't depend on a client-side insert. This also covers
-- sign-ups that need email confirmation, where the app has no session to insert with.
do $$
declare
    blocking text;
begin
    select string_agg(column_name, ', ') into blocking
    from information_schema.columns
    where table_schema = 'public' and table_name = 'users'
      and is_nullable = 'NO' and column_default is null and is_identity = 'NO' and is_generated = 'NEVER'
      and column_name not in ('id', 'email', 'username');
    if blocking is not null then
        raise exception 'FishersofMen migration: public.users has required columns without defaults (%); '
            'the signup trigger can''t fill them. Give them defaults or make them nullable, then re-run.', blocking;
    end if;
end $$;

create or replace function public.fom_handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    insert into public.users (id, email, username)
    values (new.id, new.email, nullif(trim(new.raw_user_meta_data ->> 'username'), ''))
    on conflict do nothing;
    return new;
end $$;

drop trigger if exists fom_on_auth_user_created on auth.users;
create trigger fom_on_auth_user_created after insert on auth.users
    for each row execute function public.fom_handle_new_user();

-- backfill accounts that signed up without getting a profile row
insert into public.users (id, email, username)
select a.id, a.email, nullif(trim(a.raw_user_meta_data ->> 'username'), '')
from auth.users a
where not exists (select 1 from public.users u where u.id = a.id)
on conflict do nothing;

-- ---------------------------------------------------------------------------------------------
-- users: row level security + column privileges
-- ---------------------------------------------------------------------------------------------

alter table public.users enable row level security;

drop policy if exists fom_users_select on public.users;
create policy fom_users_select on public.users for select to authenticated using (true);
drop policy if exists fom_users_insert on public.users;
create policy fom_users_insert on public.users for insert to authenticated with check (id = auth.uid());
drop policy if exists fom_users_update on public.users;
create policy fom_users_update on public.users for update to authenticated
    using (id = auth.uid()) with check (id = auth.uid());
-- no delete policy: accounts are removed with delete_my_account()

revoke all on public.users from anon;
revoke all on public.users from authenticated;
grant select (id, username, name, imgurl, coverurl, private) on public.users to authenticated;
grant insert (id, email, username) on public.users to authenticated;
grant update (username, name, bio, imgurl, coverurl, private, church_id, favorites, blocked) on public.users to authenticated;

-- the caller's own full row
create or replace function public.get_my_user() returns json
language sql stable security definer set search_path = public as $$
    select row_to_json(u) from public.users u where u.id = auth.uid()
$$;

create or replace function public.unblock_user(target uuid) returns void
language sql security definer set search_path = public as $$
    update public.users set blocked = array_remove(blocked, target) where id = auth.uid()
$$;

-- members of a church, for that church's admins
create or replace function public.get_church_members(target_church bigint)
returns table (id uuid, username text, name text, imgurl text, is_admin boolean)
language plpgsql stable security definer set search_path = public as $$
begin
    if not public.is_church_admin(target_church::text) then
        raise exception 'Only this church''s admins can see its members.' using errcode = '42501';
    end if;
    return query
        select u.id, u.username::text, u.name::text, u.imgurl::text,
               exists (select 1 from public.church_admins a where a.church_id = target_church and a.user_id = u.id)
        from public.users u
        where u.church_id::text = target_church::text
        order by lower(coalesce(u.name, u.username, ''));
end $$;

-- ---------------------------------------------------------------------------------------------
-- churches: public read, no client writes
-- ---------------------------------------------------------------------------------------------

alter table public.churches enable row level security;
drop policy if exists fom_churches_select on public.churches;
create policy fom_churches_select on public.churches for select to anon, authenticated using (true);
revoke insert, update, delete, truncate on public.churches from anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Reports (App Store guideline 1.2: user-generated content must be reportable)
-- Review them in the dashboard (Table Editor -> reports). A church's admins can also read reports
-- about content in their church.
-- ---------------------------------------------------------------------------------------------

create table if not exists public.reports (
    id bigint generated always as identity primary key,
    created_at timestamptz not null default now(),
    reporter_id uuid references public.users (id) on delete set null,
    target_type text not null check (target_type in ('post', 'comment', 'user')),
    target_id text not null,
    reported_user_id uuid references public.users (id) on delete set null,
    church_id bigint references public.churches (id) on delete set null,
    -- copy of the reported text, kept even if the content is later deleted
    content_snapshot text,
    reason text not null check (char_length(reason) between 1 and 500),
    status text not null default 'open' check (status in ('open', 'resolved'))
);
create index if not exists reports_status_idx on public.reports (status, created_at desc);

alter table public.reports enable row level security;
drop policy if exists fom_reports_admin_select on public.reports;
create policy fom_reports_admin_select on public.reports for select to authenticated
    using (church_id is not null and public.is_church_admin(church_id::text));
drop policy if exists fom_reports_admin_update on public.reports;
create policy fom_reports_admin_update on public.reports for update to authenticated
    using (church_id is not null and public.is_church_admin(church_id::text));
revoke all on public.reports from anon;
revoke insert, delete on public.reports from authenticated;

-- fills in the reported user, church and a snapshot server-side so they can't be spoofed
create or replace function public.report_content(target_type text, target_id text, reason text) returns void
language plpgsql security definer set search_path = public as $$
declare
    me uuid := auth.uid();
    offender uuid;
    church bigint;
    snapshot text;
begin
    if me is null then raise exception 'Not signed in.'; end if;
    if target_type = 'post' then
        select p.user_id, p.church_id::text::bigint, p.title || E'\n\n' || p.body into offender, church, snapshot
        from public.posts p where p.id = target_id::bigint and public.can_see_post(p.id);
    elsif target_type = 'comment' then
        select c.user_id, p.church_id::text::bigint, c.content into offender, church, snapshot
        from public.comments c join public.posts p on p.id = c.post_id
        where c.id = target_id::bigint and public.can_see_post(p.id);
    elsif target_type = 'user' then
        select u.id, null, coalesce(u.username, '') || coalesce(E'\n' || u.name, '') || coalesce(E'\n' || u.bio, '')
        into offender, church, snapshot
        from public.users u where u.id = target_id::uuid;
    else
        raise exception 'Unknown report type.';
    end if;
    if offender is null then raise exception 'That content isn''t available.'; end if;
    if offender = me then raise exception 'You can''t report yourself.'; end if;
    insert into public.reports (reporter_id, target_type, target_id, reported_user_id, church_id, content_snapshot, reason)
    values (me, target_type, target_id, offender, church, snapshot, left(trim(reason), 500));
end $$;

-- ---------------------------------------------------------------------------------------------
-- Account deletion (App Store guideline 5.1.1(v): apps with sign-up must offer in-app deletion)
-- Deletes the user's posts (with their comments/likes), comments, likes, follows, admin roles,
-- profile row and auth account. Uploaded images in Backblaze are not removed by this.
-- ---------------------------------------------------------------------------------------------

create or replace function public.delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
declare
    me uuid := auth.uid();
begin
    if me is null then raise exception 'Not signed in.'; end if;
    delete from public.posts where user_id = me;
    update public.users set blocked = array_remove(blocked, me) where me = any (blocked);
    delete from public.users where id = me;
    delete from auth.users where id = me;
end $$;

revoke execute on function public.get_my_user() from public, anon;
revoke execute on function public.unblock_user(uuid) from public, anon;
revoke execute on function public.get_church_members(bigint) from public, anon;
revoke execute on function public.report_content(text, text, text) from public, anon;
revoke execute on function public.delete_my_account() from public, anon;
grant execute on function public.get_my_user() to authenticated;
grant execute on function public.unblock_user(uuid) to authenticated;
grant execute on function public.get_church_members(bigint) to authenticated;
grant execute on function public.report_content(text, text, text) to authenticated;
grant execute on function public.delete_my_account() to authenticated;

commit;

-- Review these: policies on these tables that this migration didn't create (empty is good)
select tablename, policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in ('users', 'posts', 'churches') and policyname not like 'fom\_%';
