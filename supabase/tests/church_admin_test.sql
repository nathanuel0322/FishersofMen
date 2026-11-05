-- Church admin tools for FishersofMen, exercised as real signed-in users. Run with supabase/tests/run.sh.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''
\set D '''00000000-0000-0000-0000-00000000000d'''
\set E '''00000000-0000-0000-0000-00000000000e'''

create function pg_temp.as_user(u uuid) returns void language sql as $$
    select set_config('request.jwt.claims', json_build_object('sub', u)::text, false) $$;
create function pg_temp.check(ok boolean, what text) returns void language plpgsql as $$
begin
    if ok is not true then raise exception 'FAILED: %', what; end if;
    raise notice 'ok: %', what;
end $$;
create function pg_temp.raises(stmt text, what text) returns void language plpgsql as $$
begin
    begin
        execute stmt;
    exception when others then
        raise notice 'ok: % (%)', what, sqlerrm;
        return;
    end;
    raise exception 'FAILED (no error): %', what;
end $$;

-- alice: admin of church 1. bob, carol: members of church 1. dave: member of church 2.
-- eve: admin of church 2 (and a member of it).
insert into auth.users (id, email, raw_user_meta_data) values
    (:A, 'alice@example.com', '{"username": "alice"}'),
    (:B, 'bob@example.com', '{"username": "bob"}'),
    (:C, 'carol@example.com', '{"username": "carol"}'),
    (:D, 'dave@example.com', '{"username": "dave"}'),
    (:E, 'eve@example.com', '{"username": "eve"}');
update users set church_id = 1 where id in (:A, :B, :C);
update users set church_id = 2 where id in (:D, :E);
insert into church_admins values (1, :A), (2, :E);

set role authenticated;

-- ---- overview
select pg_temp.as_user(:A);
select pg_temp.check((select count(*) from get_my_managed_churches()) = 1, 'admin sees the churches they manage');
select pg_temp.check((select member_count from get_my_managed_churches() where id = 1) = 3, 'member count');
select pg_temp.check((select admin_count from get_my_managed_churches() where id = 1) = 1, 'admin count');
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from get_my_managed_churches()) = 0, 'non-admins manage no churches');

-- ---- direct writes are not allowed
select pg_temp.as_user(:A);
select pg_temp.raises($$insert into church_bans (church_id, user_id) values (1, '00000000-0000-0000-0000-00000000000c')$$, 'clients cannot insert bans directly');
select pg_temp.raises($$insert into church_admins values (1, '00000000-0000-0000-0000-00000000000b')$$, 'clients cannot insert admins directly');
update church_admins set user_id = :B;
delete from church_admins;
reset role;
select pg_temp.check((select array_agg(user_id order by user_id) from church_admins) = array[:A, :E]::uuid[], 'clients cannot change or delete admins directly');
set role authenticated;
select pg_temp.as_user(:A);

-- ---- admins
select pg_temp.as_user(:B);
select pg_temp.raises($$select add_church_admin(1, '00000000-0000-0000-0000-00000000000b')$$, 'members cannot make themselves admins');
select pg_temp.as_user(:E);
select pg_temp.raises($$select add_church_admin(1, '00000000-0000-0000-0000-00000000000b')$$, 'admin of another church cannot add admins');
select pg_temp.as_user(:A);
select pg_temp.raises($$select add_church_admin(1, '00000000-0000-0000-0000-00000000000d')$$, 'cannot make a non-member an admin');
select pg_temp.raises($$select remove_church_admin(1, '00000000-0000-0000-0000-00000000000a')$$, 'the last admin cannot step down');
select add_church_admin(1, :B);
select add_church_admin(1, :B);
select pg_temp.check((select is_admin from get_church_members(1) where id = :B), 'admin makes a member an admin (twice is a no-op)');
select remove_church_admin(1, :B);
select pg_temp.check(not (select is_admin from get_church_members(1) where id = :B), 'admin removes another admin');
select add_church_admin(1, :B);
select remove_church_admin(1, :A);
select pg_temp.check((select count(*) from get_my_managed_churches()) = 0, 'admin steps down when another admin remains');
select pg_temp.as_user(:B);
select pg_temp.check((select admin_count from get_my_managed_churches() where id = 1) = 1, 'new admin manages the church');
select add_church_admin(1, :A);

-- ---- bans
select pg_temp.as_user(:B);
select pg_temp.raises($$select ban_church_member(1, '00000000-0000-0000-0000-00000000000a')$$, 'admins cannot be banned');
select pg_temp.raises($$select ban_church_member(1, '00000000-0000-0000-0000-00000000000b')$$, 'cannot ban yourself');
select pg_temp.as_user(:E);
select pg_temp.raises($$select ban_church_member(1, '00000000-0000-0000-0000-00000000000c')$$, 'admin of another church cannot ban');
select pg_temp.raises($$select * from get_church_bans(1)$$, 'admin of another church cannot list bans');
select pg_temp.as_user(:A);
select ban_church_member(1, :C);
reset role;
select pg_temp.check((select church_id from users where id = :C) is null, 'ban removes membership');
set role authenticated;
select pg_temp.check((select count(*) from get_church_bans(1) where id = :C) = 1, 'admin lists bans');
select pg_temp.as_user(:C);
select pg_temp.raises($$update users set church_id = 1 where id = '00000000-0000-0000-0000-00000000000c'$$, 'banned user cannot rejoin');
select pg_temp.check((select count(*) from church_bans) = 0, 'banned user cannot read the ban list');
update users set church_id = 2 where id = :C;
reset role;
select pg_temp.check((select church_id::text from users where id = :C) = '2', 'banned user can join another church');
set role authenticated;
select pg_temp.as_user(:D);
select pg_temp.check((select count(*) from church_bans) = 0, 'other members cannot read bans');
select pg_temp.as_user(:A);
select unban_church_member(1, :C);
select pg_temp.as_user(:C);
update users set church_id = 1 where id = :C;
reset role;
select pg_temp.check((select church_id::text from users where id = :C) = '1', 'unbanned user can rejoin');
set role authenticated;

-- ---- reports
select pg_temp.as_user(:B);
insert into posts (user_id, church_id, title, body) values (:B, 1, 'spam', 'buy now');
insert into comments (post_id, user_id, content) select id, :B, 'rude comment' from posts where title = 'spam';
select pg_temp.as_user(:C);
select report_content('post', (select id::text from posts where title = 'spam'), 'spam');
select report_content('comment', (select id::text from comments where content = 'rude comment'), 'rude');
select pg_temp.as_user(:A);
select report_content('post', (select id::text from posts where title = 'spam'), 'also spam');
select pg_temp.check((select open_reports from get_my_managed_churches() where id = 1) = 3, 'open report count');
select pg_temp.check((select count(*) from get_church_reports(1)) = 3, 'admin lists open reports');
select pg_temp.check((select bool_and(content_exists) from get_church_reports(1)), 'content_exists while the content is there');
select pg_temp.check((select reported_user_id from get_church_reports(1) where target_type = 'comment') = :B, 'reported user included');
select pg_temp.raises($$update reports set status = 'resolved'$$, 'reports cannot be updated directly');
select pg_temp.as_user(:E);
select pg_temp.raises($$select * from get_church_reports(1)$$, 'admin of another church cannot list reports');
select pg_temp.raises($$select resolve_church_report((select max(id) from reports))$$, 'admin of another church cannot resolve reports');
select pg_temp.as_user(:C);
select pg_temp.raises($$select * from get_church_reports(1)$$, 'members cannot list reports');
select pg_temp.as_user(:A);
select resolve_church_report((select id from get_church_reports(1) where target_type = 'comment'));
reset role;
select pg_temp.check(exists (select 1 from comments where content = 'rude comment'), 'resolving without removing keeps the content');
set role authenticated;
select pg_temp.check((select count(*) from get_church_reports(1)) = 2, 'resolved reports leave the open list');
select pg_temp.check((select count(*) from get_church_reports(1, true)) = 3, 'resolved reports still listed with include_resolved');
select resolve_church_report((select min(id) from get_church_reports(1) where target_type = 'post'), true);
reset role;
select pg_temp.check(not exists (select 1 from posts where title = 'spam'), 'resolving with remove_content deletes the post');
select pg_temp.check((select count(*) from reports where status = 'open') = 0, 'other open reports about the same post are resolved too');
set role authenticated;
select pg_temp.check(not (select bool_or(content_exists) from get_church_reports(1, true) where target_type = 'post'), 'content_exists false once removed');
