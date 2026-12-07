-- Follow requests, private follow rows, people lists, search and suggestions. Run: npm run db:test
begin;
create extension if not exists pgtap with schema extensions;
select no_plan();

create function pg_temp.login(uid uuid) returns void language plpgsql as $$
begin
    perform set_config('role', 'authenticated', true);
    perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
end;
$$;

-- alice public, bob private, carol and dave public, erin private, frank public
insert into auth.users (id, email, raw_user_meta_data)
select ('00000000-0000-0000-0000-0000000000' || n)::uuid, name || '@test.local', json_build_object('username', 't_' || name)
from (values ('a1', 'alice'), ('b1', 'bob'), ('c1', 'carol'), ('d1', 'dave'), ('e1', 'erin'), ('f1', 'frank')) v (n, name);
update public.users set private = true
where id in ('00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000e1');

-- carol follows alice (public) and bob (private)
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000a1');
insert into public.follows (following_id, status) values ('00000000-0000-0000-0000-0000000000b1', 'accepted');
select is((select status from public.follows where following_id = '00000000-0000-0000-0000-0000000000a1'),
          'accepted', 'following a public account is immediate');
select is((select status from public.follows where following_id = '00000000-0000-0000-0000-0000000000b1'),
          'pending', 'following a private account is a request, whatever status the client sends');
select is((select count(*)::int from public.users where id = '00000000-0000-0000-0000-0000000000b1'), 0,
          'a pending follower cannot see the private profile');
select throws_ok($$ insert into public.follows (follower_id, following_id)
                    values ('00000000-0000-0000-0000-0000000000d1', '00000000-0000-0000-0000-0000000000a1') $$,
                 '42501', null, 'nobody can follow as someone else');
select throws_ok($$ select public.accept_follow_request('00000000-0000-0000-0000-0000000000c1') $$,
                 'P0001', null, 'a follower cannot accept their own request');

-- dave can't read other people's follow rows
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.follows), 0, 'follow rows are private to the two people in them');
select is((select count(*)::int from public.get_connections('00000000-0000-0000-0000-0000000000b1', 'followers')), 0,
          'a private account''s followers are hidden from non-followers');
select results_eq($$ select followers, following from public.follow_counts('00000000-0000-0000-0000-0000000000a1') $$,
                  $$ values (1, 0) $$, 'counts are public and count only accepted follows');

-- bob sees and accepts carol's request
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
select is((select count(*)::int from public.follows where status = 'pending'), 1, 'bob sees the request to him');
select lives_ok($$ select public.accept_follow_request('00000000-0000-0000-0000-0000000000c1') $$, 'bob accepts');

select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.users where id = '00000000-0000-0000-0000-0000000000b1'), 1,
          'an accepted follower sees the private profile');
select is((select count(*)::int from public.get_connections('00000000-0000-0000-0000-0000000000b1', 'followers')), 1,
          'an accepted follower sees the private account''s followers');

-- bob following carol does not let carol's... (carol is public) but bob following dave must not expose bob to dave
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000d1');
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select is((select count(*)::int from public.users where id = '00000000-0000-0000-0000-0000000000b1'), 0,
          'being followed by a private account does not reveal it');
select is((select count(*)::int from public.get_connections('00000000-0000-0000-0000-0000000000d1', 'followers')), 0,
          'a private follower is left out of lists for people who may not view it');

-- bob removes carol as a follower
select pg_temp.login('00000000-0000-0000-0000-0000000000b1');
delete from public.follows where follower_id = '00000000-0000-0000-0000-0000000000c1';
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.follows where following_id = '00000000-0000-0000-0000-0000000000b1'), 0,
          'an account can remove a follower');

-- going public accepts waiting requests
insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000e1');
select pg_temp.login('00000000-0000-0000-0000-0000000000e1');
update public.users set private = false where id = '00000000-0000-0000-0000-0000000000e1';
select is((select status from public.follows where follower_id = '00000000-0000-0000-0000-0000000000c1'), 'accepted',
          'going public accepts pending requests');

-- friends and suggestions: carol <-> alice <-> frank
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000c1'), ('00000000-0000-0000-0000-0000000000f1');
select pg_temp.login('00000000-0000-0000-0000-0000000000f1');
insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000a1');
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select results_eq($$ select username from public.get_connections('00000000-0000-0000-0000-0000000000a1', 'friends') $$,
                  $$ values ('t_carol'), ('t_frank') $$, 'friends are mutual follows');
select results_eq($$ select username, mutual_friends from public.people_you_may_know() where username like 't\_%' $$,
                  $$ values ('t_frank', 1) $$, 'friends of friends are suggested with a mutual count');

-- blocks
select pg_temp.login('00000000-0000-0000-0000-0000000000a1');
insert into public.blocks (blocked_id) values ('00000000-0000-0000-0000-0000000000d1');
select pg_temp.login('00000000-0000-0000-0000-0000000000d1');
select throws_ok($$ insert into public.follows (following_id) values ('00000000-0000-0000-0000-0000000000a1') $$,
                 '42501', null, 'a blocked user cannot follow');
select is((select count(*)::int from public.search_people('t_ali')), 0, 'blocked users are left out of search');
select is((select count(*)::int from public.get_connections('00000000-0000-0000-0000-0000000000a1', 'friends')), 0,
          'blocked users cannot list each other''s connections');
select pg_temp.login('00000000-0000-0000-0000-0000000000c1');
select is((select count(*)::int from public.search_people('t_ali')), 1, 'search finds people by username');
select is((select count(*)::int from public.search_people('%')), 0, 'search treats % literally');

reset role;
select * from finish();
rollback;
