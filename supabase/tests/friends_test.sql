-- Friends rules for FishersofMen, exercised as real signed-in users. Run with supabase/tests/run.sh.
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
-- number of friendship rows between two people, either way round, as seen by the database owner
create function pg_temp.rows_between(a uuid, b uuid) returns bigint language sql as $$
    select count(*) from public.friendships
    where (requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a) $$;
create function pg_temp.status_between(a uuid, b uuid) returns text language sql as $$
    select status from public.friendships
    where (requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a) $$;

-- alice, carol and dave: public, church 1. bob: private, church 2. eve: private, church 1.
insert into auth.users (id, email, raw_user_meta_data) values
    (:A, 'alice@example.com', '{"username": "alice"}'),
    (:B, 'bob@example.com', '{"username": "bob"}'),
    (:C, 'carol@example.com', '{"username": "carol"}'),
    (:D, 'dave@example.com', '{"username": "dave"}'),
    (:E, 'eve@example.com', '{"username": "eve"}');
update users set private = true where id in (:B, :E);
update users set bio = 'bob bio' where id = :B;
update users set church_id = 1 where id in (:A, :C, :D, :E);
update users set church_id = 2 where id = :B;

-- ---- table constraints (as the database owner, so only constraints apply)
select pg_temp.raises($$insert into friendships (requester_id, addressee_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000a')$$, 'check constraint: no self-friendship row');

set role authenticated;

-- ---- no direct writes; no self-friending
select pg_temp.as_user(:A);
select pg_temp.raises($$insert into friendships (requester_id, addressee_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')$$, 'clients cannot insert friendships directly');
select pg_temp.raises($$select send_friend_request('00000000-0000-0000-0000-00000000000a')$$, 'cannot send a friend request to yourself');
select pg_temp.raises($$select send_friend_request('00000000-0000-0000-0000-0000000000ff')$$, 'cannot send a request to a user that does not exist');
select pg_temp.raises($$select fom_can_view('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000b')$$, 'internal helpers are not callable by clients');

-- ---- sending, and no duplicates
select pg_temp.check(send_friend_request(:B) = 'request_sent', 'send a request (to a private account)');
select pg_temp.check(send_friend_request(:B) = 'request_sent', 'sending again is a no-op');
select pg_temp.check(pg_temp.rows_between(:A, :B) = 1, 'still exactly one request');
select pg_temp.raises($$update friendships set status = 'accepted'$$, 'requester cannot accept by updating the table');
select pg_temp.raises($$delete from friendships$$, 'clients cannot delete friendships directly');
select pg_temp.check((get_profile(:B) ->> 'friend_status') = 'request_sent', 'profile shows request_sent');
select pg_temp.check((get_profile(:B) ->> 'can_view')::boolean = false and get_profile(:B) ->> 'bio' is null, 'private profile stays hidden while the request is pending');
select pg_temp.check(get_profile(:B) ->> 'friends_count' is null, 'private account''s friend count hidden');
select pg_temp.raises($$select * from get_friends('00000000-0000-0000-0000-00000000000b')$$, 'private account''s friends list hidden');
select pg_temp.check((select direction from get_friend_requests() where id = :B) = 'outgoing', 'sender sees outgoing request');
select pg_temp.raises($$select accept_friend_request('00000000-0000-0000-0000-00000000000b')$$, 'sender cannot accept their own request');
reset role;
select pg_temp.raises($$insert into friendships (requester_id, addressee_id) values ('00000000-0000-0000-0000-00000000000b', '00000000-0000-0000-0000-00000000000a')$$, 'unique index: no second row for the same pair the other way round');
set role authenticated;

-- ---- a stranger can't read or act on someone else's request
select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from friendships) = 0, 'stranger cannot read other people''s requests');
select pg_temp.check((select count(*) from get_friend_requests()) = 0, 'stranger''s request list is empty');
select pg_temp.raises($$select accept_friend_request('00000000-0000-0000-0000-00000000000a')$$, 'stranger cannot accept a request sent to someone else');
select decline_friend_request(:A);
select cancel_friend_request(:B);
reset role;
select pg_temp.check(pg_temp.status_between(:A, :B) = 'pending', 'stranger cannot decline or cancel someone else''s request');
set role authenticated;

-- ---- accepting
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from friendships) = 1, 'recipient can read the request');
select pg_temp.check((select direction from get_friend_requests() where id = :A) = 'incoming', 'recipient sees incoming request');
select pg_temp.check((get_profile(:B) ->> 'friend_requests_count')::int = 1, 'own profile shows friend request count');
select accept_friend_request(:A);
select pg_temp.as_user(:A);
select pg_temp.check((get_profile(:B) ->> 'friend_status') = 'friends', 'accepted: friends');
select pg_temp.check((get_profile(:B) ->> 'can_view')::boolean and get_profile(:B) ->> 'bio' = 'bob bio', 'friends can see a private profile');
select pg_temp.check((get_profile(:B) ->> 'friends_count')::int = 1, 'friends_count');
select pg_temp.check((select count(*) from get_friends(:B) where id = :A) = 1, 'friend appears in friends list');
select pg_temp.check((get_profile(:B) ->> 'follow_status') is null, 'friendship does not create a follow');
reset role;
select pg_temp.check((select accepted_at from friendships where requester_id = :A) is not null, 'accepted_at set');
set role authenticated;

-- ---- declining and cancelling
select pg_temp.as_user(:C);
select send_friend_request(:D);
select pg_temp.as_user(:D);
select decline_friend_request(:C);
reset role;
select pg_temp.check(pg_temp.rows_between(:C, :D) = 0, 'decline removes the request');
set role authenticated;
select pg_temp.as_user(:C);
select send_friend_request(:D);
select cancel_friend_request(:D);
reset role;
select pg_temp.check(pg_temp.rows_between(:C, :D) = 0, 'cancel removes the request');
set role authenticated;

-- ---- sending to someone who already sent you one accepts it
select pg_temp.as_user(:D);
select send_friend_request(:C);
select pg_temp.as_user(:C);
select pg_temp.check(send_friend_request(:D) = 'friends', 'crossed requests become a friendship');
reset role;
select pg_temp.check(pg_temp.rows_between(:C, :D) = 1 and pg_temp.status_between(:C, :D) = 'accepted', 'one accepted row for the pair');
set role authenticated;

-- ---- people you may know (now: A-B, C-D)
select pg_temp.as_user(:A);
select send_friend_request(:C);
select pg_temp.as_user(:C);
select accept_friend_request(:A);
select pg_temp.as_user(:E);
select send_friend_request(:C);
select pg_temp.as_user(:C);
select accept_friend_request(:E);
-- friendships: A-B, C-D, A-C, C-E (eve is private)
select pg_temp.as_user(:A);
select pg_temp.check((select mutual_friends from get_people_you_may_know() where id = :D) = 1, 'friend of a friend suggested, with mutual count');
select pg_temp.check((select same_church from get_people_you_may_know() where id = :D), 'shared church flagged');
select pg_temp.check(not exists (select 1 from get_people_you_may_know() where id in (:A, :B, :C)), 'suggestions leave out yourself and current friends');
select pg_temp.check(not exists (select 1 from get_people_you_may_know() where id = :E), 'private accounts you cannot view are never suggested (church or friend of friend)');
select pg_temp.check((select array_agg(id order by id) from get_friends(:C)) = array[:A, :D]::uuid[], 'public friend''s list hides their private friends');
select pg_temp.check((get_profile(:C) ->> 'friends_count')::int = 2, 'friends_count matches the visible list');
select pg_temp.check((get_profile(:D) ->> 'mutual_friends_count')::int = 1, 'mutual_friends_count');
select pg_temp.check((select is_my_friend from get_friends(:C) where id = :A) = false and (select is_my_friend from get_friends(:C) where id = :D) = false, 'is_my_friend is false for yourself and non-friends');
select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from get_friends(:C)) = 3, 'own friends list includes private friends');
select pg_temp.as_user(:B);
select pg_temp.check((select mutual_friends from get_people_you_may_know() where id = :C) = 1, 'friend of a friend from another church suggested');
select pg_temp.check(not (select same_church from get_people_you_may_know() where id = :C), 'no shared church');
select pg_temp.as_user(:D);
select pg_temp.raises($$select * from get_friends('00000000-0000-0000-0000-00000000000b')$$, 'friend of a friend cannot see a private account''s friends');
select pg_temp.check(not exists (select 1 from get_people_you_may_know() where id = :E), 'private church member not suggested to a church member');
select pg_temp.as_user(:E);
select pg_temp.check(exists (select 1 from get_people_you_may_know() where id = :A), 'private users still get suggestions of public accounts');

-- ---- blocking hides and cancels friendships both ways
select pg_temp.as_user(:A);
select pg_temp.check(exists (select 1 from get_people_you_may_know() where id = :D), 'dave suggested before the block');
select pg_temp.as_user(:B);
select block_user(:A);
reset role;
select pg_temp.check(pg_temp.rows_between(:A, :B) = 0, 'block_user removes the friendship');
set role authenticated;
select pg_temp.raises($$select send_friend_request('00000000-0000-0000-0000-00000000000a')$$, 'blocker cannot send a request to the blocked user');
select pg_temp.as_user(:A);
select pg_temp.raises($$select send_friend_request('00000000-0000-0000-0000-00000000000b')$$, 'blocked user cannot send a request');
select pg_temp.check(get_profile(:B) is null, 'blocked user cannot see the blocker''s profile');
-- dave blocks alice by updating users.blocked directly (not via block_user)
select pg_temp.as_user(:D);
select send_friend_request(:A);
update users set blocked = array[:A::uuid] where id = :D;
reset role;
select pg_temp.check(pg_temp.rows_between(:A, :D) = 0, 'a direct update of users.blocked also cancels pending requests');
set role authenticated;
select pg_temp.as_user(:A);
select pg_temp.check(not exists (select 1 from get_people_you_may_know() where id = :D), 'blocker no longer suggested to the blocked user');
select pg_temp.check(not exists (select 1 from get_friends(:C) where id = :D), 'blocker hidden from the blocked user''s view of mutual friends'' lists');
select pg_temp.check((get_profile(:C) ->> 'friends_count')::int = 1, 'friends_count excludes the blocker');
select pg_temp.check((select count(*) from get_friend_requests()) = 0, 'no requests left between blocked users');
select pg_temp.as_user(:D);
select pg_temp.check(not exists (select 1 from get_friends(:C) where id = :A), 'blocked user hidden from the blocker''s view too');
select pg_temp.check(not exists (select 1 from get_people_you_may_know() where id = :A), 'blocked user not suggested to the blocker');
select pg_temp.raises($$select * from get_friends('00000000-0000-0000-0000-00000000000a')$$, 'blocker cannot list the blocked user''s friends');
reset role;
select pg_temp.raises($$insert into friendships (requester_id, addressee_id) values ('00000000-0000-0000-0000-00000000000a', '00000000-0000-0000-0000-00000000000d')$$, 'trigger backstop: no friendship rows between blocked users');
set role authenticated;
-- unblocking doesn't restore anything, but allows a new request
select pg_temp.as_user(:B);
select unblock_user(:A);
select pg_temp.as_user(:A);
select pg_temp.check(get_profile(:B) ->> 'friend_status' is null, 'unblocking does not restore the friendship');
select pg_temp.check(send_friend_request(:B) = 'request_sent', 'can send a request after being unblocked');

-- ---- unfriend
select pg_temp.as_user(:C);
select remove_friend(:E);
reset role;
select pg_temp.check(pg_temp.rows_between(:C, :E) = 0, 'remove_friend');
set role authenticated;
select pg_temp.as_user(:A);
select remove_friend(:B);
reset role;
select pg_temp.check(pg_temp.status_between(:A, :B) = 'pending', 'remove_friend leaves pending requests alone (cancel those instead)');
set role authenticated;
select pg_temp.as_user(:E);
select pg_temp.raises($$select * from get_friends('00000000-0000-0000-0000-00000000000b')$$, 'former friend loses access to a private account''s friends');

-- ---- anon
set role anon;
select pg_temp.as_user(null);
select pg_temp.raises($$select send_friend_request('00000000-0000-0000-0000-00000000000a')$$, 'anon cannot send requests');
select pg_temp.raises($$select count(*) from friendships$$, 'anon cannot read friendships');
select pg_temp.raises($$select * from get_people_you_may_know()$$, 'anon cannot get suggestions');
set role authenticated;

-- ---- account deletion removes friendships
select pg_temp.as_user(:A);
select delete_my_account();
reset role;
select pg_temp.check(not exists (select 1 from friendships where :A in (requester_id, addressee_id)), 'friendships deleted with the account');
select pg_temp.check(pg_temp.rows_between(:C, :D) = 1, 'other friendships kept');
