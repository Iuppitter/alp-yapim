import { NextResponse } from 'next/server';
import { Resend } from 'resend';
import { escapeHtml, customerRelay, SYSTEM_SENDER } from '@/lib/forwardEmail';

const resend = new Resend(process.env.RESEND_API_KEY);
const FORWARD_TO = process.env.FORWARDING_EMAIL || 'muratcan.akyol739@gmail.com';

export async function POST(req: Request) {
    try {
        const body = await req.json();
        const { name, email, subject, message } = body;
        const text = (value: unknown) => escapeHtml(String(value));

        if (!name || !email || !message) {
            return NextResponse.json({ error: "Lütfen gerekli tüm alanları doldurun." }, { status: 400 });
        }

        // Yanıtlar bu adrese gelir, webhook onları info@ adresinden müşteriye aktarır.
        const sender = customerRelay(String(email).trim());

        const { data, error } = await resend.emails.send({
            from: `Web İletişim Formu <${sender ?? SYSTEM_SENDER}>`,
            to: [FORWARD_TO],
            replyTo: sender ?? email,
            subject: `Siteden Yeni Mesaj: ${subject || 'Konu Belirtilmemiş'}`,
            html: `
                <div style="font-family: sans-serif; max-width: 600px; padding: 20px;">
                    <h2 style="margin-bottom: 20px;">Web Sitenizden Yeni Bir İletişim Talebi</h2>
                    <p><strong>Gönderen:</strong> ${text(name)} (<a href="mailto:${text(email)}">${text(email)}</a>)</p>
                    <p><strong>Konu:</strong> ${text(subject || 'Belirtilmedi')}</p>
                    <hr style="margin: 20px 0; border: none; border-top: 1px solid #eee;" />
                    <p style="white-space: pre-wrap; font-size: 15px;">${text(message)}</p>
                </div>
            `,
        });

        if (error) {
            return NextResponse.json({ error }, { status: 500 });
        }

        return NextResponse.json({ success: true, data }, { status: 200 });

    } catch (err) {
        return NextResponse.json({ error: 'Mail altyapısında sorun oluştu.' }, { status: 500 });
    }
}
