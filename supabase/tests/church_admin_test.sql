-- Church admin tools, bans, events and pinned posts. Run: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end;
$$;

-- olivia owns the church, adam is an admin, mia and max are members, oscar is an outsider
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000001' || n)::uuid, name || '@test.local', json_build_object('username', 't_' || name)
from (values ('01', 'olivia'), ('02', 'adam'), ('03', 'mia'), ('04', 'max'), ('05', 'oscar')) v (n, name);
insert into public.churches (id, name, lat, lng) values (990001, 'Test Church', 40.7, -74.0), (990002, 'Other Church', 40.8, -74.1);
update public.users set church_id = 990001 where username in ('t_olivia', 't_adam', 't_mia', 't_max');
insert into public.church_admins (church_id, user_id, role) values
    (990001, '00000000-0000-0000-0000-000000000101', 'owner'),
    (990001, '00000000-0000-0000-0000-000000000102', 'admin');
insert into public.posts (id, user_id, church_id, title) values (990001, '00000000-0000-0000-0000-000000000103', 990001, 'Hello');

-- audit fixes (20261215000000_audit_fixes.sql)
select ok(not has_table_privilege('anon', 'public.public_profiles', 'select'), 'signed-out visitors cannot list profiles');
select ok(not has_table_privilege('authenticated', 'public.public_profiles', 'insert, update, delete'),
          'nobody writes through public_profiles');
select pg_temp.login('00000000-0000-0000-0000-000000000104');
select throws_ok($$ insert into public.posts (church_id, title, pinned) values (990001, 'Look at me', true) $$,
                 '42501', null, 'members cannot pin their own post as they create it');
select pg_temp.login('00000000-0000-0000-0000-000000000103');
insert into public.blocks (blocked_id) values ('00000000-0000-0000-0000-000000000104');
select pg_temp.login('00000000-0000-0000-0000-000000000104');
select throws_ok($$ insert into public.comments (post_id, content) values (990001, 'hi') $$,
                 '42501', null, 'a blocked user cannot comment on the blocker''s post');
select throws_ok($$ insert into public.post_likes (post_id) values (990001) $$,
                 '42501', null, 'a blocked user cannot like the blocker''s post');
select pg_temp.login('00000000-0000-0000-0000-000000000103');
delete from public.blocks where blocked_id = '00000000-0000-0000-0000-000000000104';

-- members and roles
select pg_temp.login('00000000-0000-0000-0000-000000000103');
select throws_ok($$ select * from public.get_church_members(990001) $$, '42501', null, 'members cannot list members');
select pg_temp.login('00000000-0000-0000-0000-000000000102');
select results_eq($$ select username, role from public.get_church_members(990001) $$,
                  $$ values ('t_olivia', 'owner'), ('t_adam', 'admin'), ('t_max', null), ('t_mia', null) $$,
                  'admins list members, owner first');
select throws_ok($$ select public.add_church_admin(990001, '00000000-0000-0000-0000-000000000103') $$,
                 '42501', null, 'only the owner adds admins');
select throws_ok($$ select public.remove_church_admin(990001, '00000000-0000-0000-0000-000000000101') $$,
                 '42501', null, 'admins cannot remove the owner');

select pg_temp.login('00000000-0000-0000-0000-000000000101');
select throws_ok($$ select public.add_church_admin(990001, '00000000-0000-0000-0000-000000000105') $$,
                 'P0001', null, 'outsiders cannot be made admins');
select lives_ok($$ select public.add_church_admin(990001, '00000000-0000-0000-0000-000000000104') $$, 'owner adds an admin');
select lives_ok($$ select public.remove_church_admin(990001, '00000000-0000-0000-0000-000000000104') $$, 'owner removes an admin');
select throws_ok($$ select public.remove_church_admin(990001, '00000000-0000-0000-0000-000000000101') $$,
                 'P0001', null, 'the owner cannot step down without transferring');

-- bans
select pg_temp.login('00000000-0000-0000-0000-000000000102');
select throws_ok($$ select public.ban_church_member(990001, '00000000-0000-0000-0000-000000000101') $$,
                 'P0001', null, 'admins cannot be banned');
select lives_ok($$ select public.ban_church_member(990001, '00000000-0000-0000-0000-000000000103') $$, 'admin bans a member');
select is((select count(*)::int from public.church_bans), 1, 'admins see their church''s bans');

select pg_temp.login('00000000-0000-0000-0000-000000000103');
select is((select church_id from public.users where id = '00000000-0000-0000-0000-000000000103'), null::bigint,
          'a ban removes the membership');
select throws_ok($$ update public.users set church_id = 990001 where id = '00000000-0000-0000-0000-000000000103' $$,
                 '42501', null, 'a banned user cannot rejoin');
select throws_ok($$ insert into public.comments (post_id, content) values (990001, 'hi') $$,
                 '42501', null, 'a banned user cannot comment in that church');
select is((select count(*)::int from public.church_bans), 0, 'banned users cannot read the ban list');
select lives_ok($$ update public.users set church_id = 990002 where id = '00000000-0000-0000-0000-000000000103' $$,
                'a banned user can join another church');

select pg_temp.login('00000000-0000-0000-0000-000000000102');
select lives_ok($$ select public.unban_church_member(990001, '00000000-0000-0000-0000-000000000103') $$, 'admin unbans');
select lives_ok($$ select public.remove_church_member(990001, '00000000-0000-0000-0000-000000000104') $$, 'admin removes a member');
select is((select count(*)::int from public.get_church_members(990001) where username = 't_max'), 0, 'removed member is gone');

-- events
select lives_ok($$ insert into public.church_events (church_id, title, starts_at) values (990001, 'Sunday service', now()) $$,
                'admins add events');
select throws_ok($$ update public.church_events set church_id = 990002 $$, '42501', null, 'events cannot move church');
select pg_temp.login('00000000-0000-0000-0000-000000000105');
select throws_ok($$ insert into public.church_events (church_id, title, starts_at) values (990001, 'Fake', now()) $$,
                 '42501', null, 'non-admins cannot add events');
select is((select count(*)::int from public.church_events where church_id = 990001), 1, 'anyone signed in sees events');
delete from public.church_events;
select is((select count(*)::int from public.church_events where church_id = 990001), 1, 'non-admins cannot delete events');

-- pinned posts
select pg_temp.login('00000000-0000-0000-0000-000000000103');
update public.posts set pinned = true where id = 990001;
select is((select pinned from public.posts where id = 990001), false, 'authors who are not admins cannot pin');
select pg_temp.login('00000000-0000-0000-0000-000000000102');
update public.posts set pinned = true where id = 990001;
select is((select pinned from public.posts where id = 990001), true, 'admins pin posts in their feed');
select throws_ok($$ update public.posts set title = 'Edited' where id = 990001 $$, '42501', null,
                 'admins cannot edit other people''s posts');

-- ownership
select pg_temp.login('00000000-0000-0000-0000-000000000101');
select throws_ok($$ select public.transfer_church_ownership(990001, '00000000-0000-0000-0000-000000000105') $$,
                 'P0001', null, 'ownership goes only to members or admins');
select lives_ok($$ select public.transfer_church_ownership(990001, '00000000-0000-0000-0000-000000000102') $$,
                'owner transfers ownership');
select results_eq($$ select role from public.church_admins where church_id = 990001 order by role desc $$,
                  $$ values ('owner'), ('admin') $$, 'the old owner stays on as an admin');
select throws_ok($$ select public.add_church_admin(990001, '00000000-0000-0000-0000-000000000104') $$,
                 '42501', null, 'the old owner lost owner rights');

reset role;
delete from auth.users where id = '00000000-0000-0000-0000-000000000102';
select results_eq($$ select user_id::text, role from public.church_admins where church_id = 990001 $$,
                  $$ values ('00000000-0000-0000-0000-000000000101', 'owner') $$,
                  'deleting the owner''s account promotes the remaining admin');

select * from finish();
rollback;
