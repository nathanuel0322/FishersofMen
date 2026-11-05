-- FishersofMen: tools for church admins to manage their church's members and moderate reports.
--
-- Apply after 20261107120000_private_follows.sql (SQL Editor -> paste -> Run, or `supabase db push`).
-- Runs in one transaction and is safe to re-run.
--
--   * get_my_managed_churches(): the churches the caller administers, with member and open-report
--     counts, for the app's "Churches you manage" screen.
--   * Admins can make another member of their church an admin, and remove an admin (including
--     stepping down themselves), but a church always keeps at least one admin. The first admin of a
--     church is still added from the dashboard (insert into public.church_admins).
--   * Bans: an admin can ban someone from their church. It removes their membership, and a trigger
--     stops them rejoining (however church_id is changed) until an admin unbans them. Admins of that
--     church can't be banned; remove their admin role first.
--   * Reports: admins list their church's reports with get_church_reports() (the reporter isn't
--     included) and resolve them with resolve_church_report(), optionally deleting the post or
--     comment. Direct updates of public.reports by clients are revoked; the dashboard is unaffected.

begin;

do $$
begin
    if to_regclass('public.reports') is null or to_regclass('public.church_admins') is null then
        raise exception 'FishersofMen migration: apply the earlier migrations first';
    end if;
end $$;

-- ---------------------------------------------------------------------------------------------
-- Bans
-- ---------------------------------------------------------------------------------------------

create table if not exists public.church_bans (
    church_id bigint not null references public.churches (id) on delete cascade,
    user_id uuid not null references public.users (id) on delete cascade,
    banned_by uuid references public.users (id) on delete set null,
    created_at timestamptz not null default now(),
    primary key (church_id, user_id)
);
create index if not exists church_bans_user_idx on public.church_bans (user_id);

alter table public.church_bans enable row level security;
drop policy if exists fom_church_bans_select on public.church_bans;
create policy fom_church_bans_select on public.church_bans for select to authenticated
    using (public.is_church_admin(church_id::text));
revoke all on public.church_bans from anon;
revoke insert, update, delete, truncate on public.church_bans from authenticated;
grant select on public.church_bans to authenticated;

-- banned users can't join (users.church_id is written directly by the app when joining)
create or replace function public.fom_users_church_ban_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
    if new.church_id is not null
       and exists (select 1 from public.church_bans b where b.church_id::text = new.church_id::text and b.user_id = new.id) then
        raise exception 'You can''t join this church.' using errcode = '42501';
    end if;
    return new;
end $$;

drop trigger if exists fom_users_church_ban_check on public.users;
create trigger fom_users_church_ban_check before insert or update of church_id on public.users
    for each row execute function public.fom_users_church_ban_check();
revoke execute on function public.fom_users_church_ban_check() from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------------------------

create or replace function public.fom_require_church_admin(target_church bigint) returns void
language plpgsql stable security definer set search_path = public as $$
begin
    if auth.uid() is null or not public.is_church_admin(target_church::text) then
        raise exception 'Only this church''s admins can do that.' using errcode = '42501';
    end if;
end $$;
revoke execute on function public.fom_require_church_admin(bigint) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- RPCs: overview and admins
-- ---------------------------------------------------------------------------------------------

create or replace function public.get_my_managed_churches()
returns table (id bigint, name text, formatted_address text, member_count integer, admin_count integer, open_reports integer)
language sql stable security definer set search_path = public as $$
    select c.id::bigint, c.name::text, c.formatted_address::text,
           (select count(*) from public.users u where u.church_id::text = c.id::text)::integer,
           (select count(*) from public.church_admins a2 where a2.church_id = c.id)::integer,
           (select count(*) from public.reports r where r.church_id = c.id and r.status = 'open')::integer
    from public.church_admins a
    join public.churches c on c.id = a.church_id
    where a.user_id = auth.uid()
    order by lower(coalesce(c.name, ''))
$$;

-- make a member of the church an admin
create or replace function public.add_church_admin(target_church bigint, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    if not exists (select 1 from public.users u where u.id = member and u.church_id::text = target_church::text) then
        raise exception 'Only members of this church can be made admins.';
    end if;
    insert into public.church_admins (church_id, user_id) values (target_church, member)
    on conflict do nothing;
end $$;

-- remove an admin (or step down yourself); the church keeps at least one admin
create or replace function public.remove_church_admin(target_church bigint, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    -- lock this church's admin rows so two admins can't remove each other at the same moment
    perform 1 from public.church_admins where church_id = target_church for update;
    if not exists (select 1 from public.church_admins where church_id = target_church and user_id = member) then
        return;
    end if;
    if (select count(*) from public.church_admins where church_id = target_church) <= 1 then
        raise exception 'A church needs at least one admin. Make someone else an admin first.';
    end if;
    delete from public.church_admins where church_id = target_church and user_id = member;
end $$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: bans
-- ---------------------------------------------------------------------------------------------

create or replace function public.ban_church_member(target_church bigint, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    if member = auth.uid() then raise exception 'You can''t ban yourself.'; end if;
    if not exists (select 1 from public.users where id = member) then
        raise exception 'This account isn''t available.';
    end if;
    if exists (select 1 from public.church_admins where church_id = target_church and user_id = member) then
        raise exception 'Church admins can''t be banned. Remove their admin role first.';
    end if;
    insert into public.church_bans (church_id, user_id, banned_by) values (target_church, member, auth.uid())
    on conflict do nothing;
    update public.users set church_id = null where id = member and church_id::text = target_church::text;
end $$;

create or replace function public.unban_church_member(target_church bigint, member uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    delete from public.church_bans where church_id = target_church and user_id = member;
end $$;

create or replace function public.get_church_bans(target_church bigint)
returns table (id uuid, username text, name text, imgurl text, banned_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    return query
        select u.id, u.username::text, u.name::text, u.imgurl::text, b.created_at
        from public.church_bans b join public.users u on u.id = b.user_id
        where b.church_id = target_church
        order by b.created_at desc;
end $$;

-- ---------------------------------------------------------------------------------------------
-- RPCs: reports
-- ---------------------------------------------------------------------------------------------

-- the church's reports, newest first; the reporter is deliberately left out
create or replace function public.get_church_reports(target_church bigint, include_resolved boolean default false)
returns table (
    id bigint, created_at timestamptz, target_type text, target_id text, reason text, status text,
    content_snapshot text, content_exists boolean, post_id bigint,
    reported_user_id uuid, reported_username text, reported_name text, reported_imgurl text
)
language plpgsql stable security definer set search_path = public as $$
begin
    perform public.fom_require_church_admin(target_church);
    return query
        select r.id, r.created_at, r.target_type, r.target_id, r.reason, r.status, r.content_snapshot,
               case r.target_type
                   when 'post' then exists (select 1 from public.posts p where p.id::text = r.target_id)
                   when 'comment' then exists (select 1 from public.comments c where c.id::text = r.target_id)
                   else false
               end,
               case r.target_type
                   when 'post' then (select p.id::bigint from public.posts p where p.id::text = r.target_id)
                   when 'comment' then (select c.post_id::bigint from public.comments c where c.id::text = r.target_id)
               end,
               u.id, u.username::text, u.name::text, u.imgurl::text
        from public.reports r
        left join public.users u on u.id = r.reported_user_id
        where r.church_id = target_church and (include_resolved or r.status = 'open')
        order by r.created_at desc;
end $$;

-- mark a report resolved, optionally deleting the reported post or comment
create or replace function public.resolve_church_report(report_id bigint, remove_content boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare
    r public.reports;
begin
    select * into r from public.reports where id = report_id for update;
    if not found or r.church_id is null then raise exception 'That report isn''t available.'; end if;
    perform public.fom_require_church_admin(r.church_id::bigint);
    if remove_content then
        if r.target_type = 'post' then
            delete from public.posts where id::text = r.target_id and church_id::text = r.church_id::text;
        elsif r.target_type = 'comment' then
            delete from public.comments c using public.posts p
            where c.id::text = r.target_id and p.id = c.post_id and p.church_id::text = r.church_id::text;
        end if;
    end if;
    -- other open reports about the same content are settled too
    update public.reports set status = 'resolved'
    where church_id = r.church_id and status = 'open'
      and (id = r.id or (target_type = r.target_type and target_id = r.target_id));
end $$;

-- reports change only through resolve_church_report (admins could previously update any column)
revoke update on public.reports from authenticated;

revoke execute on function public.get_my_managed_churches() from public, anon;
revoke execute on function public.add_church_admin(bigint, uuid) from public, anon;
revoke execute on function public.remove_church_admin(bigint, uuid) from public, anon;
revoke execute on function public.ban_church_member(bigint, uuid) from public, anon;
revoke execute on function public.unban_church_member(bigint, uuid) from public, anon;
revoke execute on function public.get_church_bans(bigint) from public, anon;
revoke execute on function public.get_church_reports(bigint, boolean) from public, anon;
revoke execute on function public.resolve_church_report(bigint, boolean) from public, anon;
grant execute on function public.get_my_managed_churches() to authenticated;
grant execute on function public.add_church_admin(bigint, uuid) to authenticated;
grant execute on function public.remove_church_admin(bigint, uuid) to authenticated;
grant execute on function public.ban_church_member(bigint, uuid) to authenticated;
grant execute on function public.unban_church_member(bigint, uuid) to authenticated;
grant execute on function public.get_church_bans(bigint) to authenticated;
grant execute on function public.get_church_reports(bigint, boolean) to authenticated;
grant execute on function public.resolve_church_report(bigint, boolean) to authenticated;

commit;
