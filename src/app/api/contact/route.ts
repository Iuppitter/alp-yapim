import { NextResponse } from 'next/server';
import { checkBotId } from 'botid/server';
import { Resend } from 'resend';
import { escapeHtml, customerRelay, SYSTEM_SENDER } from '@/lib/forwardEmail';

const FORWARD_TO = process.env.FORWARDING_EMAIL || 'muratcan.akyol739@gmail.com';

// The form shares Resend's daily quota with info@ (received mail counts too). Once this share of
// it is used, the form stops, so that a flood of messages can't also block info@.
const FORM_QUOTA_SHARE = 0.6;

const LIMITS = { name: 100, email: 254, subject: 200, message: 5000 };

function fail(message: string, status: number) {
    return NextResponse.json({ error: message }, { status });
}

// If the check itself is down, let the message through: the quota limit below still holds.
async function isBot() {
    try {
        return (await checkBotId()).isBot;
    } catch (error) {
        console.error('[contact] bot check failed', error);
        return false;
    }
}

export async function POST(req: Request) {
    try {
        if (await isBot()) return fail('Mesaj gönderilemedi.', 403);

        const body = await req.json().catch(() => null);
        const field = (key: keyof typeof LIMITS) => (typeof body?.[key] === 'string' ? body[key].trim() : '');
        const [name, email, subject, message] = [field('name'), field('email'), field('subject'), field('message')];

        if (!name || !message || !/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/.test(email)) {
            return fail('Lütfen gerekli tüm alanları doldurun.', 400);
        }
        if (Object.entries({ name, email, subject, message }).some(([key, value]) => value.length > LIMITS[key as keyof typeof LIMITS])) {
            return fail('Mesaj çok uzun.', 400);
        }

        const resend = new Resend(process.env.RESEND_API_KEY);

        const usage = await resend.usage.get();
        const daily = usage.data?.emails.daily;
        if (usage.error) console.error('[contact] could not read the quota', usage.error);
        if (daily?.limit && daily.used >= daily.limit * FORM_QUOTA_SHARE) {
            console.error('[contact] daily form quota reached', daily);
            return fail('Mesaj gönderilemedi.', 429);
        }

        // Yanıtlar bu adrese gelir, webhook onları info@ adresinden müşteriye aktarır.
        const sender = customerRelay(email);

        const { error } = await resend.emails.send({
            from: `Web İletişim Formu <${sender ?? SYSTEM_SENDER}>`,
            to: [FORWARD_TO],
            replyTo: sender ?? email,
            subject: `Siteden Yeni Mesaj: ${subject.replace(/\s+/g, ' ') || 'Konu Belirtilmemiş'}`,
            html: `
                <div style="font-family: sans-serif; max-width: 600px; padding: 20px;">
                    <h2 style="margin-bottom: 20px;">Web Sitenizden Yeni Bir İletişim Talebi</h2>
                    <p><strong>Gönderen:</strong> ${escapeHtml(name)} (<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>)</p>
                    <p><strong>Konu:</strong> ${escapeHtml(subject || 'Belirtilmedi')}</p>
                    <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;" />
                    <p style="white-space: pre-wrap; font-size: 15px;">${escapeHtml(message)}</p>
                </div>
            `,
        });

        if (error) {
            console.error('[contact] could not send', error);
            return fail('Mesaj gönderilemedi.', 500);
        }

        return NextResponse.json({ success: true });
    } catch (error) {
        console.error('[contact] unexpected error', error);
        return fail('Mesaj gönderilemedi.', 500);
    }
}
