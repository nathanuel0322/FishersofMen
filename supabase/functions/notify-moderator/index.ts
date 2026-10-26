// Emails the app owner about new reports and church claims. Called by the notify_moderator database trigger, not by
// the app.
//
// Secrets (`npx supabase secrets set NAME=value`):
//   MODERATOR_WEBHOOK_SECRET  shared with the trigger through the moderator_webhook_secret Vault secret
//   RESEND_API_KEY            from resend.com; without it the email is only logged
//   MODERATOR_EMAIL_TO        where the emails go
//   MODERATOR_EMAIL_FROM      optional; defaults to Resend's test sender, which can only email your own Resend address
import { createClient } from "npm:@supabase/supabase-js@2";

const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
const webhookSecret = Deno.env.get("MODERATOR_WEBHOOK_SECRET");
const resendKey = Deno.env.get("RESEND_API_KEY");
const to = Deno.env.get("MODERATOR_EMAIL_TO");
const from = Deno.env.get("MODERATOR_EMAIL_FROM") ?? "Fishers of Men <onboarding@resend.dev>";

type Email = { subject: string; text: string };

Deno.serve(async (req) => {
    if (!webhookSecret || req.headers.get("x-webhook-secret") !== webhookSecret) {
        return new Response("Unauthorized", { status: 401 });
    }

    const { table, id } = await req.json();
    const email = table === "reports" ? await reportEmail(id) : table === "church_claims" ? await claimEmail(id) : null;
    if (!email) return new Response("Not found", { status: 404 });

    if (!resendKey || !to) {
        console.log(`Email not configured; would have sent:\n${email.subject}\n\n${email.text}`);
        return Response.json({ sent: false });
    }

    // Plain text only, so user-written content can't inject markup into the email.
    const res = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to, subject: email.subject, text: email.text }),
    });
    if (!res.ok) {
        console.error("Resend rejected the email", res.status, await res.text());
        return new Response("Email failed", { status: 502 });
    }
    return Response.json({ sent: true });
});

async function reportEmail(id: number): Promise<Email | null> {
    const { data, error } = await supabase
        .from("reports")
        .select(
            `id, created_at, reason, post_id, comment_id,
             reporter:public_profiles!reports_reporter_id_fkey(username),
             reported:public_profiles!reports_reported_user_id_fkey(id, username, name),
             post:posts(title, body),
             comment:comments(content)`
        )
        .eq("id", id)
        .single();
    if (error || !data) {
        console.error("Couldn't load report", id, error);
        return null;
    }

    // deno-lint-ignore no-explicit-any
    const r = data as any;
    const target = r.post_id ? `post #${r.post_id}` : r.comment_id ? `comment #${r.comment_id}` : "a user";
    const lines = [
        `@${r.reporter?.username ?? "unknown"} reported ${target} for: ${r.reason}`,
        "",
        `Reported user: @${r.reported?.username ?? "unknown"}${r.reported?.name ? ` (${r.reported.name})` : ""}`,
        `Reported user id: ${r.reported?.id ?? "-"}`,
    ];
    if (r.post) lines.push("", "Post:", r.post.title, r.post.body);
    if (r.comment) lines.push("", "Comment:", r.comment.content);
    lines.push(
        "",
        "App Review expects action within 24 hours. In the Supabase dashboard's Table Editor, delete the post or",
        "comment, or delete the user under Authentication → Users (that removes everything they posted).",
        "",
        `Report #${r.id}, ${new Date(r.created_at).toUTCString()}`
    );
    return { subject: `Report: ${target} — ${r.reason}`, text: lines.join("\n") };
}

async function claimEmail(id: number): Promise<Email | null> {
    const { data, error } = await supabase
        .from("church_claims")
        .select(
            `id, created_at, role_title, contact_email, contact_phone, message,
             claimant:public_profiles!church_claims_user_id_fkey(username, name),
             church:churches(id, name, formatted_address, website, phone, verified)`
        )
        .eq("id", id)
        .single();
    if (error || !data) {
        console.error("Couldn't load claim", id, error);
        return null;
    }

    // deno-lint-ignore no-explicit-any
    const c = data as any;
    const church = c.church;
    const lines = [
        `@${c.claimant?.username ?? "unknown"}${c.claimant?.name ? ` (${c.claimant.name})` : ""} says they are`,
        `"${c.role_title}" at ${church.name} and wants to manage its listing.`,
        "",
        `Their contact email: ${c.contact_email}`,
        `Their contact phone: ${c.contact_phone ?? "-"}`,
    ];
    if (c.message) lines.push(`Their note: ${c.message}`);
    lines.push(
        "",
        "Church on file:",
        `  ${church.name}`,
        `  ${church.formatted_address ?? "No address"}`,
        `  Website: ${church.website ?? "none"}`,
        `  Phone: ${church.phone ?? "none"}`,
        church.verified ? "  Already verified: approving adds them as an additional admin." : "  Not yet verified."
    );
    lines.push("", verificationHint(c.contact_email, church.website, church.phone));
    lines.push(
        "",
        "To approve: Supabase dashboard → Table Editor → church_claims → row " + c.id + " → set status to approved.",
        "Or run in the SQL editor:",
        `  update church_claims set status = 'approved' where id = ${c.id};`,
        "To decline, set status to rejected instead.",
        "",
        `Claim #${c.id}, ${new Date(c.created_at).toUTCString()}`
    );
    return { subject: `Church claim: ${church.name}`, text: lines.join("\n") };
}

/** Points out the quick check: a contact email on the church's own web domain. */
function verificationHint(contactEmail: string, website: string | null, phone: string | null) {
    const emailDomain = contactEmail.split("@")[1]?.toLowerCase();
    let siteDomain: string | null = null;
    try {
        if (website) siteDomain = new URL(/^https?:\/\//.test(website) ? website : `https://${website}`).hostname;
    } catch {
        siteDomain = null;
    }
    siteDomain = siteDomain?.toLowerCase().replace(/^www\./, "") ?? null;

    if (emailDomain && siteDomain && (emailDomain === siteDomain || emailDomain.endsWith(`.${siteDomain}`))) {
        return `✓ Their email is on the church's own domain (${siteDomain}). Reply to it to confirm, then approve.`;
    }
    return phone
        ? `Their email isn't on the church's domain. Call the church at ${phone} (the number on file, not theirs) to confirm.`
        : "Their email isn't on the church's domain and no church phone is on file. Look the church up and call it to confirm.";
}
