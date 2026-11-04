-- Database rules for FishersofMen, exercised as real signed-in users. Run with supabase/tests/run.sh.
\set ON_ERROR_STOP on
\set A '''00000000-0000-0000-0000-00000000000a'''
\set B '''00000000-0000-0000-0000-00000000000b'''
\set C '''00000000-0000-0000-0000-00000000000c'''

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

-- sign-ups: the auth trigger creates profile rows
insert into auth.users (id, email, raw_user_meta_data) values
    (:A, 'alice@example.com', '{"username": "alice"}'),
    (:B, 'bob@example.com', '{"username": "bob"}'),
    (:C, 'carol@example.com', '{"username": " "}');
select pg_temp.check((select username from users where id = :A) = 'alice', 'signup trigger creates profile with username');
select pg_temp.check((select username from users where id = :C) is null, 'blank username stored as null');
update users set private = true, bio = 'secret bio' where id = :B;
update users set church_id = 1 where id in (:A, :C);
update users set church_id = 2 where id = :B;
insert into church_admins values (1, :C);

set role authenticated;

-- ---- users table privacy
select pg_temp.as_user(:A);
select pg_temp.check((select count(*) from users) = 3, 'signed-in users can list profiles');
select pg_temp.check((select username from users where id = :B) = 'bob', 'public profile columns readable');
select pg_temp.raises($$select email from users$$, 'other users'' emails are not readable');
select pg_temp.raises($$select bio from users$$, 'bios are not readable directly (private accounts)');
select pg_temp.raises($$select * from users$$, 'select * is not allowed');
select pg_temp.raises($$select id from users where church_id is not null$$, 'church membership is not queryable');
select pg_temp.check((get_my_user() ->> 'email') = 'alice@example.com', 'get_my_user returns own full row');
update users set name = 'Hacked' where id = :B;
select pg_temp.check((select name from users where id = :B) is null, 'cannot update someone else''s row');
select pg_temp.raises($$update users set email = 'x@example.com' where id = '00000000-0000-0000-0000-00000000000a'$$, 'cannot change own email column');
update users set name = 'Alice' where id = :A;
select pg_temp.check((select name from users where id = :A) = 'Alice', 'can update own profile');
select pg_temp.raises($$delete from users where id = '00000000-0000-0000-0000-00000000000b'$$, 'cannot delete users directly');

-- ---- churches are read-only for clients
select pg_temp.raises($$update churches set name = 'x'$$, 'clients cannot edit churches');
select pg_temp.raises($$insert into churches (name) values ('x')$$, 'clients cannot add churches');
set role anon;
select pg_temp.as_user(null);
select pg_temp.check((select count(*) from churches) = 2, 'anon can read churches');
select pg_temp.raises($$select id from users$$, 'anon cannot read users');
select pg_temp.raises($$select get_profile('00000000-0000-0000-0000-00000000000a')$$, 'anon cannot call RPCs');
set role authenticated;

-- ---- posts, likes, comments
select pg_temp.as_user(:A);
insert into posts (user_id, church_id, title, body) values (:A, 1, 'hi', 'first post');
select pg_temp.raises($$insert into posts (user_id, church_id, title, body) values ('00000000-0000-0000-0000-00000000000a', 2, 'x', 'y')$$, 'cannot post to a church you are not in');
select pg_temp.raises($$insert into posts (user_id, church_id, title, body) values ('00000000-0000-0000-0000-00000000000c', 1, 'x', 'y')$$, 'cannot post as someone else');
insert into post_likes (post_id, user_id) select id, :A from posts where title = 'hi';
insert into comments (post_id, user_id, content) select id, :A, 'nice' from posts where title = 'hi';
select pg_temp.check((select likes from posts where title = 'hi') = 1, 'like increments posts.likes');
update posts set likes = 999;
select pg_temp.check((select likes from posts where title = 'hi') = 1, 'clients cannot edit like counts');
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from posts) = 0, 'other church cannot read posts');
select pg_temp.check((select count(*) from comments) = 0, 'other church cannot read comments');

-- ---- follows and private accounts
select pg_temp.as_user(:A);
insert into follows (follower_id, following_id, status) values (:A, :B, 'accepted');
select pg_temp.check((select status from follows where follower_id = :A and following_id = :B) = 'pending', 'following a private account creates a pending request');
select pg_temp.check((get_profile(:B) ->> 'can_view')::boolean = false and get_profile(:B) ->> 'bio' is null, 'private profile hidden while pending');
update follows set status = 'accepted' where follower_id = :A and following_id = :B;
select pg_temp.check((select status from follows where following_id = :B) = 'pending', 'follower cannot accept own request');
select pg_temp.as_user(:B);
select pg_temp.check((get_profile(:B) ->> 'pending_requests_count')::int = 1, 'owner sees pending request count');
update follows set status = 'accepted' where follower_id = :A and following_id = :B;
select pg_temp.as_user(:A);
select pg_temp.check(get_profile(:B) ->> 'bio' = 'secret bio', 'accepted follower sees private bio');
select pg_temp.check((get_profile(:B) ->> 'followers_count')::int = 1, 'followers_count');
insert into follows (follower_id, following_id) values (:A, :C) on conflict do nothing;
select pg_temp.check((select status from follows where following_id = :C) = 'accepted', 'public account: follow accepted immediately');
select pg_temp.raises($$insert into follows (follower_id, following_id) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000c')$$, 'cannot follow on behalf of someone else');

-- ---- blocking
select pg_temp.as_user(:B);
select block_user(:A);
select pg_temp.check((select count(*) from follows where follower_id = :A and following_id = :B) = 0, 'block removes follow');
select pg_temp.check((get_my_user() -> 'blocked')::jsonb @> to_jsonb(array[:A::text]), 'blocked list updated');
select pg_temp.as_user(:A);
select pg_temp.check(get_profile(:B) is null, 'blocked user cannot see blocker profile');
select pg_temp.raises($$insert into follows (follower_id, following_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')$$, 'blocked user cannot follow');
select pg_temp.as_user(:B);
select unblock_user(:A);
select pg_temp.check(json_array_length(get_my_user() -> 'blocked') = 0, 'unblock_user');

-- ---- going public accepts pending requests
reset role;
update users set private = true where id = :C;
delete from follows;
set role authenticated;
select pg_temp.as_user(:A);
insert into follows (follower_id, following_id) values (:A, :C) on conflict do nothing;
select pg_temp.as_user(:C);
update users set private = false where id = :C;
select pg_temp.check((select status from follows where following_id = :C) = 'accepted', 'switching to public accepts pending requests');

-- ---- church admins (carol administers church 1)
select pg_temp.as_user(:A);
select pg_temp.raises($$select update_church_profile(1, 'd', 'w', 'p', 's')$$, 'non-admin cannot edit church');
select pg_temp.raises($$select remove_church_member('00000000-0000-0000-0000-00000000000c')$$, 'non-admin cannot remove members');
select pg_temp.raises($$select * from get_church_members(1)$$, 'non-admin cannot list members');
select pg_temp.as_user(:C);
select pg_temp.check((update_church_profile(1, ' Welcome ', '', 'p', 'Sun 10am')).description = 'Welcome', 'admin edits church (trimmed)');
select pg_temp.check((select website from churches where id = 1) is null, 'blank website stored as null');
select pg_temp.check((select count(*) from get_church_members(1)) = 2, 'admin lists members');
select pg_temp.check((select is_admin from get_church_members(1) where id = :C), 'members list marks admins');
select pg_temp.raises($$select update_church_profile(2, 'd', 'w', 'p', 's')$$, 'admin of church 1 cannot edit church 2');
select pg_temp.raises($$select remove_church_member('00000000-0000-0000-0000-00000000000b')$$, 'admin cannot remove member of another church');
select pg_temp.raises($$select remove_church_member('00000000-0000-0000-0000-00000000000c')$$, 'admins cannot be removed');

-- ---- reports
select pg_temp.as_user(:C);
select report_content('post', (select id::text from posts where title = 'hi'), 'spam');
select pg_temp.raises($$select report_content('user', '00000000-0000-0000-0000-00000000000c', 'x')$$, 'cannot report yourself');
select pg_temp.as_user(:B);
select pg_temp.raises($$select report_content('post', (select max(id)::text from posts), 'x')$$, 'cannot report a post you cannot see');
select report_content('user', :A, 'rude');
select pg_temp.check((select count(*) from reports) = 0, 'non-admins cannot read reports');
select pg_temp.raises($$insert into reports (target_type, target_id, reason) values ('user', 'x', 'y')$$, 'reports only via report_content');
select pg_temp.as_user(:C);
select pg_temp.check((select content_snapshot from reports) = E'hi\n\nfirst post', 'church admin sees reports for their church, with snapshot');
select pg_temp.check((select reported_user_id from reports) = :A, 'reported user filled in server-side');
reset role;
select pg_temp.check((select count(*) from reports) = 2, 'all reports stored');
set role authenticated;

-- ---- admin moderation and removal
select pg_temp.as_user(:C);
delete from posts where title = 'hi';
select pg_temp.check((select count(*) from posts) = 0, 'admin can delete posts in their church');
select remove_church_member(:A);
reset role;
select pg_temp.check((select church_id from users where id = :A) is null, 'admin removes member');
select pg_temp.check((select count(*) from comments) = 0 and (select count(*) from post_likes) = 0, 'comments/likes cascade with post');

-- ---- account deletion
update users set church_id = 1 where id = :A;
update users set blocked = array[:A::uuid] where id = :B;
set role authenticated;
select pg_temp.as_user(:A);
insert into posts (user_id, church_id, title, body) values (:A, 1, 'bye', 'last post');
insert into follows (follower_id, following_id) values (:A, :C) on conflict do nothing;
select delete_my_account();
reset role;
select pg_temp.check(not exists (select 1 from auth.users where id = :A), 'auth account deleted');
select pg_temp.check(not exists (select 1 from users where id = :A), 'profile deleted');
select pg_temp.check(not exists (select 1 from posts where user_id = :A), 'posts deleted');
select pg_temp.check(not exists (select 1 from follows where follower_id = :A), 'follows deleted');
select pg_temp.check((select blocked from users where id = :B) = '{}', 'removed from others'' block lists');
select pg_temp.check((select count(*) from reports where reported_user_id is null) = 2, 'reports kept after deletion');
