-- Emails the app owner about new reports (and, from the next migration, church claims) through the notify-moderator
-- Edge Function. Reads two Vault secrets (see README): project_url and moderator_webhook_secret. Until both exist,
-- rows still save and simply no email goes out. pg_net sends the request in the background, so a slow or failing
-- email never blocks or fails the insert.
create extension if not exists pg_net with schema extensions;

create function public.notify_moderator() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
    project_url text := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url');
    webhook_secret text := (select decrypted_secret from vault.decrypted_secrets where name = 'moderator_webhook_secret');
begin
    if project_url is not null and webhook_secret is not null then
        perform net.http_post(
            url := project_url || '/functions/v1/notify-moderator',
            headers := jsonb_build_object('Content-Type', 'application/json', 'x-webhook-secret', webhook_secret),
            body := jsonb_build_object('table', tg_table_name, 'id', new.id)
        );
    end if;
    return new;
end;
$$;

create trigger on_report_created after insert on public.reports
    for each row execute function public.notify_moderator();
