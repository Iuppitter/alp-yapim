import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import {
    buildAlert,
    buildForward,
    buildReply,
    buildReplyFailure,
    ownerReplyTarget,
    parseRawEmail,
} from '@/lib/forwardEmail';

// Large attachments are downloaded and re-uploaded here.
export const maxDuration = 60;

const FORWARD_TO = process.env.FORWARDING_EMAIL || 'muratcan.akyol739@gmail.com';

// A non-2xx response makes Resend retry the event later.
function fail(step: string, error: unknown) {
    console.error(`[mail forward] ${step}`, error);
    return NextResponse.json({ error: step }, { status: 500 });
}

// At most once a day: Resend ignores a repeated idempotency key for 24 hours.
async function alertOwner(resend: Resend) {
    const { error } = await resend.emails.send(buildAlert(FORWARD_TO), {
        idempotencyKey: `mail-alert/${new Date().toISOString().slice(0, 10)}`,
    });
    if (error) console.error('[mail forward] could not alert the owner', error);
}

// Rate limits and outages pass on a retry; a rejected domain or key needs the owner.
async function alertIfBlocked(resend: Resend, error: { statusCode: number | null }) {
    if ([400, 401, 403].includes(error.statusCode ?? 0)) await alertOwner(resend);
}

export async function POST(req: Request) {
    const resend = new Resend(process.env.RESEND_API_KEY);
    const payload = await req.text();
    const secret = process.env.RESEND_WEBHOOK_SECRET;

    let event: { type?: string; data?: { email_id?: string; id?: string } };
    try {
        event = secret
            ? (resend.webhooks.verify({
                  payload,
                  headers: {
                      id: req.headers.get('svix-id') ?? '',
                      timestamp: req.headers.get('svix-timestamp') ?? '',
                      signature: req.headers.get('svix-signature') ?? '',
                  },
                  webhookSecret: secret,
              }) as typeof event)
            : JSON.parse(payload);
    } catch {
        return NextResponse.json({ error: 'Invalid webhook' }, { status: 400 });
    }

    if (event?.type === 'domain.updated' && event.data?.id) {
        // Ask Resend instead of trusting the event, which anyone could post here.
        const domain = await resend.domains.get(event.data.id);
        if (domain.error) return fail('could not read the domain', domain.error);
        const broken = ['failed', 'partially_failed'].includes(domain.data.status);
        if (broken) await alertOwner(resend);
        return NextResponse.json({ success: true });
    }

    // Forwarding also emits events (email.sent, ...); reacting to those would loop.
    const emailId = event?.type === 'email.received' ? event.data?.email_id : undefined;
    if (!emailId) return NextResponse.json({ ignored: true });

    try {
        const received = await resend.emails.receiving.get(emailId);
        if (received.error) return fail('could not read the received email', received.error);

        const rawUrl = received.data.raw?.download_url;
        if (!rawUrl) return fail('raw email is not available', emailId);

        const raw = await fetch(rawUrl);
        if (!raw.ok) return fail('could not download the raw email', raw.status);

        const email = await parseRawEmail(await raw.arrayBuffer());

        const target = ownerReplyTarget(email, FORWARD_TO);
        if (target) {
            const lookup = target.emailId ? await resend.emails.receiving.get(target.emailId) : undefined;
            const original = target.customer ? { from: target.customer } : lookup?.data;
            let problem = lookup?.error;
            if (original) {
                const reply = await resend.emails.send(buildReply(email, original, target.address), {
                    idempotencyKey: `reply/${emailId}`,
                });
                problem = reply.error;
            }
            if (!problem) return NextResponse.json({ success: true });

            // Worth retrying: rate limit, bad key, outage. Anything else won't fix itself.
            const code = problem.statusCode ?? 500;
            if (code >= 500 || [401, 403, 429].includes(code)) {
                await alertIfBlocked(resend, problem);
                return fail('could not send the reply', problem);
            }

            console.error('[mail forward] reply not sent', problem);
            const reason = code === 404 ? 'Asıl e-posta Resend\'den silinmiş (30 gün saklanıyor).' : problem.message;
            const notice = await resend.emails.send(buildReplyFailure(email, FORWARD_TO, reason), {
                idempotencyKey: `reply-failure/${emailId}`,
            });
            if (notice.error) {
                await alertIfBlocked(resend, notice.error);
                return fail('could not report the failed reply', notice.error);
            }
            return NextResponse.json({ success: false });
        }

        // The idempotency key stops webhook retries from delivering the same email twice.
        let sent = await resend.emails.send(buildForward(email, emailId, FORWARD_TO), {
            idempotencyKey: `forward/${emailId}`,
        });

        // Rejected as invalid (too large, blocked file type): retrying can't help, so send a link instead.
        const status = sent.error?.statusCode ?? 0;
        if (email.attachments.length > 0 && [400, 413, 422].includes(status)) {
            console.error('[mail forward] sending without attachments', sent.error);
            sent = await resend.emails.send(buildForward(email, emailId, FORWARD_TO, rawUrl), {
                idempotencyKey: `forward-link/${emailId}`,
            });
        }

        if (sent.error) {
            await alertIfBlocked(resend, sent.error);
            return fail('could not send the forward', sent.error);
        }
        return NextResponse.json({ success: true });
    } catch (error) {
        return fail('unexpected error', error);
    }
}
