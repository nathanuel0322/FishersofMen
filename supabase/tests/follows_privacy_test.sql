-- Follow-row privacy for FishersofMen, exercised as real signed-in users. Run with supabase/tests/run.sh.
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

-- alice follows bob (private, accepted) and has a pending request to carol (private)
insert into auth.users (id, email, raw_user_meta_data) values
    (:A, 'alice@example.com', '{"username": "alice"}'),
    (:B, 'bob@example.com', '{"username": "bob"}'),
    (:C, 'carol@example.com', '{"username": "carol"}');
update users set private = true where id in (:B, :C);

set role authenticated;
select pg_temp.as_user(:A);
insert into follows (follower_id, following_id) values (:A, :B), (:A, :C);
select pg_temp.as_user(:B);
update follows set status = 'accepted' where follower_id = :A and following_id = :B;

-- ---- a stranger can't read other people's follow rows
select pg_temp.as_user(:C);
select pg_temp.check((select count(*) from follows where following_id = :B) = 0, 'stranger cannot see who follows a private account');
select pg_temp.check((select count(*) from follows where follower_id = :A and following_id = :B) = 0, 'stranger cannot see who an account follows');
select pg_temp.check((select count(*) from follows) = 1, 'only rows you are part of are readable');

-- ---- each side still sees its own rows, and follow requests still work
select pg_temp.check((select status from follows where follower_id = :A) = 'pending', 'private account sees requests sent to it');
update follows set status = 'accepted' where follower_id = :A and following_id = :C;
select pg_temp.as_user(:A);
select pg_temp.check((select count(*) from follows where follower_id = :A and status = 'accepted') = 2, 'follower sees their own follows');
select pg_temp.as_user(:B);
select pg_temp.check((select count(*) from follows) = 1, 'followed account sees its follower row');
delete from follows where follower_id = :A and following_id = :B;
reset role;
select pg_temp.check(not exists (select 1 from follows where following_id = :B), 'followed account can still remove a follower');
set role authenticated;
select pg_temp.as_user(:A);
insert into follows (follower_id, following_id) values (:A, :B);

-- ---- counts are still public through get_profile
select pg_temp.as_user(:B);
update follows set status = 'accepted' where follower_id = :A and following_id = :B;
select pg_temp.as_user(:C);
select pg_temp.check((get_profile(:B) ->> 'followers_count')::int = 1, 'followers_count still visible to others');
select pg_temp.check((get_profile(:A) ->> 'following_count')::int = 2, 'following_count still visible to others');
select pg_temp.check((get_profile(:A) ->> 'follow_status') is null, 'stranger''s own follow status unaffected');

-- ---- anon
set role anon;
select pg_temp.as_user(null);
select pg_temp.raises($$select count(*) from follows$$, 'anon cannot read follows');
