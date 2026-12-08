-- Tools for a church's admins: see who belongs to the church, remove or ban members, and (for the owner) add and
-- remove admins and hand ownership to someone else.
--
-- Membership is users.church_id. Admins are rows in church_admins; a church's first admin still comes from an
-- approved claim. A church keeps exactly one owner: the owner can't be removed or banned, only replaced through
-- transfer_church_ownership, and if the owner's account is deleted the longest-serving admin takes over.

create table public.church_bans (
    church_id bigint not null references public.churches on delete cascade,
    user_id uuid not null references public.users on delete cascade,
    banned_by uuid references public.users on delete set null,
    created_at timestamptz not null default now(),
    primary key (church_id, user_id)
);
create index church_bans_user_idx on public.church_bans (user_id);

alter table public.church_bans enable row level security;
create policy "Church admins see their bans" on public.church_bans
    for select to authenticated using (public.is_church_admin(church_id));
-- Changes go through ban_church_member and unban_church_member.

-- Banned people can't make the church their home church, so they can't post in its feed.
create function public.check_church_ban() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if new.church_id is not null and exists (
        select 1 from public.church_bans b where b.church_id = new.church_id and b.user_id = new.id
    ) then
        raise exception 'You can''t join this church.' using errcode = '42501';
    end if;
    return new;
end;
$$;
create trigger on_user_church_changed before insert or update of church_id on public.users
    for each row execute function public.check_church_ban();

create function public.is_banned_from(target_church_id bigint) returns boolean
language sql stable security definer set search_path = '' as $$
    select exists (
        select 1 from public.church_bans b where b.church_id = target_church_id and b.user_id = auth.uid()
    );
$$;

-- Nor comment in it.
create policy "Banned users don't comment in that church" on public.comments
    as restrictive for insert to authenticated
    with check (not public.is_banned_from(public.church_of_post(post_id)));

create function public.church_role(target_church_id bigint, member uuid) returns text
language sql stable security definer set search_path = '' as $$
    select a.role from public.church_admins a where a.church_id = target_church_id and a.user_id = member;
$$;
revoke execute on function public.church_role(bigint, uuid) from public, anon, authenticated;

create function public.require_church_role(target_church_id bigint, roles text[]) returns void
language plpgsql stable security definer set search_path = '' as $$
begin
    if auth.uid() is null or not coalesce(public.church_role(target_church_id, auth.uid()) = any (roles), false) then
        raise exception 'Only this church''s % can do that.',
            case when roles = array['owner'] then 'owner' else 'admins' end
            using errcode = '42501';
    end if;
end;
$$;
revoke execute on function public.require_church_role(bigint, text[]) from public, anon, authenticated;

-- Members and admins of a church, for its admins. Admins are listed even if they've moved to another church.
create function public.get_church_members(target_church_id bigint)
returns table (id uuid, username text, name text, imgurl text, role text, is_member boolean)
language plpgsql stable security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner', 'admin']);
    return query
        select u.id, u.username, u.name, u.imgurl, a.role, u.church_id is not distinct from target_church_id
        from public.users u
        left join public.church_admins a on a.church_id = target_church_id and a.user_id = u.id
        where u.church_id = target_church_id or a.user_id is not null
        order by case a.role when 'owner' then 0 when 'admin' then 1 else 2 end, u.username;
end;
$$;

-- Owner only: make a member of the church an admin.
create function public.add_church_admin(target_church_id bigint, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner']);
    if not exists (select 1 from public.users u where u.id = member and u.church_id = target_church_id) then
        raise exception 'Only members of this church can be made admins.';
    end if;
    insert into public.church_admins (church_id, user_id, role) values (target_church_id, member, 'admin')
    on conflict do nothing;
end;
$$;

-- The owner removes an admin, or an admin steps down. The owner can't be removed this way.
create function public.remove_church_admin(target_church_id bigint, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    if member = auth.uid() then
        perform public.require_church_role(target_church_id, array['owner', 'admin']);
    else
        perform public.require_church_role(target_church_id, array['owner']);
    end if;
    if public.church_role(target_church_id, member) = 'owner' then
        raise exception 'Transfer ownership before stepping down.';
    end if;
    delete from public.church_admins where church_id = target_church_id and user_id = member;
end;
$$;

-- Owner only: hand the church to another member or admin. The previous owner stays on as an admin.
create function public.transfer_church_ownership(target_church_id bigint, new_owner uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner']);
    -- Lock the church's admin rows so two transfers can't interleave.
    perform 1 from public.church_admins where church_id = target_church_id for update;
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

-- If the owner's account is deleted, the longest-serving admin becomes owner.
create function public.promote_next_church_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
    if old.role = 'owner' and not exists (
        select 1 from public.church_admins a where a.church_id = old.church_id and a.role = 'owner'
    ) then
        update public.church_admins set role = 'owner'
        where (church_id, user_id) = (
            select a.church_id, a.user_id from public.church_admins a
            where a.church_id = old.church_id order by a.created_at limit 1
        );
    end if;
    return null;
end;
$$;
create trigger on_church_owner_removed after delete on public.church_admins
    for each row execute function public.promote_next_church_owner();

-- Admins remove someone from the church (they can rejoin). Admins must lose their role first.
create function public.remove_church_member(target_church_id bigint, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner', 'admin']);
    if public.church_role(target_church_id, member) is not null then
        raise exception 'Remove their admin role first.';
    end if;
    update public.users set church_id = null where id = member and church_id = target_church_id;
end;
$$;

-- Admins ban someone: removes them from the church and stops them rejoining or commenting there until unbanned.
create function public.ban_church_member(target_church_id bigint, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner', 'admin']);
    if member = auth.uid() then
        raise exception 'You can''t ban yourself.';
    end if;
    if public.church_role(target_church_id, member) is not null then
        raise exception 'Church admins can''t be banned. Remove their admin role first.';
    end if;
    if not exists (select 1 from public.users u where u.id = member) then
        raise exception 'This account isn''t available.';
    end if;
    insert into public.church_bans (church_id, user_id, banned_by) values (target_church_id, member, auth.uid())
    on conflict do nothing;
    update public.users set church_id = null where id = member and church_id = target_church_id;
end;
$$;

create function public.unban_church_member(target_church_id bigint, member uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner', 'admin']);
    delete from public.church_bans where church_id = target_church_id and user_id = member;
end;
$$;

create function public.get_church_bans(target_church_id bigint)
returns table (id uuid, username text, name text, imgurl text, banned_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
    perform public.require_church_role(target_church_id, array['owner', 'admin']);
    return query
        select u.id, u.username, u.name, u.imgurl, b.created_at
        from public.church_bans b join public.users u on u.id = b.user_id
        where b.church_id = target_church_id
        order by b.created_at desc;
end;
$$;

revoke execute on function public.get_church_members(bigint) from public, anon;
revoke execute on function public.add_church_admin(bigint, uuid) from public, anon;
revoke execute on function public.remove_church_admin(bigint, uuid) from public, anon;
revoke execute on function public.transfer_church_ownership(bigint, uuid) from public, anon;
revoke execute on function public.remove_church_member(bigint, uuid) from public, anon;
revoke execute on function public.ban_church_member(bigint, uuid) from public, anon;
revoke execute on function public.unban_church_member(bigint, uuid) from public, anon;
revoke execute on function public.get_church_bans(bigint) from public, anon;
grant execute on function public.get_church_members(bigint) to authenticated;
grant execute on function public.add_church_admin(bigint, uuid) to authenticated;
grant execute on function public.remove_church_admin(bigint, uuid) to authenticated;
grant execute on function public.transfer_church_ownership(bigint, uuid) to authenticated;
grant execute on function public.remove_church_member(bigint, uuid) to authenticated;
grant execute on function public.ban_church_member(bigint, uuid) to authenticated;
grant execute on function public.unban_church_member(bigint, uuid) to authenticated;
grant execute on function public.get_church_bans(bigint) to authenticated;
