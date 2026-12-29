import { isUtf8 } from 'node:buffer';
import PostalMime, { type Address, type Attachment, type Email } from 'postal-mime';
import type { CreateEmailOptions } from 'resend';

// Not info@: Gmail sends as that address, so it would treat these emails as the owner's own
// and ignore Reply-To. Mail sent here still arrives, Resend receives for the whole domain.
export const SYSTEM_SENDER = 'gelen@alp-yapim.com';

function mailboxes(list: Address[] | undefined) {
    return (list ?? []).flatMap((entry) => entry.group ?? [entry]).filter((m) => m.address);
}

function describe(list: Address[] | undefined) {
    return mailboxes(list)
        .map((m) => (m.name ? `${m.name} <${m.address}>` : m.address))
        .join(', ');
}

function escapeHtml(value: string) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// The original sender can't be used in From (it would fail DMARC), so it goes in the display name.
function fromHeader(email: Email) {
    const [sender] = mailboxes(email.from ? [email.from] : undefined);
    if (!sender) return `Bilinmeyen gönderen <${SYSTEM_SENDER}>`;
    const label = sender.name ? `${sender.name} (${sender.address})` : sender.address;
    return `"${label.replace(/["\\\r\n]/g, ' ').trim()}" <${SYSTEM_SENDER}>`;
}

const EXTENSIONS: Record<string, string> = {
    'message/rfc822': 'eml',
    'text/calendar': 'ics',
    'image/jpeg': 'jpg',
    'image/png': 'png',
    'image/gif': 'gif',
    'application/pdf': 'pdf',
};

function attachmentName(attachment: Attachment, index: number) {
    return attachment.filename || `ek-${index + 1}.${EXTENSIONS[attachment.mimeType] ?? 'bin'}`;
}

/**
 * Some Turkish mail servers send unencoded ISO-8859-9 headers with no charset, which turns
 * letters in the subject into "\uFFFD". Re-encode such headers as UTF-8 and leave the body as is.
 */
function normalizeHeaders(raw: Buffer) {
    const ends = ['\r\n\r\n', '\n\n'].map((gap) => raw.indexOf(gap)).filter((index) => index >= 0);
    const headers = raw.subarray(0, ends.length ? Math.min(...ends) : raw.length);
    if (isUtf8(headers)) return raw;
    const decoded = new TextDecoder('windows-1254').decode(headers);
    return Buffer.concat([Buffer.from(decoded, 'utf8'), raw.subarray(headers.length)]);
}

/** Parses bytes, not a string: decoding first would corrupt non-UTF-8 (e.g. ISO-8859-9) emails. */
export function parseRawEmail(raw: ArrayBuffer) {
    return PostalMime.parse(normalizeHeaders(Buffer.from(raw)), { attachmentEncoding: 'base64', forceRfc822Attachments: true });
}

function withNote(email: Email, lines: string[]) {
    const text = lines.join('\n');
    const html = `<div style="font:13px sans-serif;color:#666;border-bottom:1px solid #ddd;padding-bottom:12px;margin-bottom:16px">${lines
        .map((line) => escapeHtml(line).replace(/https:\/\/\S+/g, (url) => `<a href="${url}">${url}</a>`))
        .join('<br>')}</div>`;

    let body = email.html;
    if (body) {
        // Insert after <body> so a full HTML document stays valid.
        body = /<body[^>]*>/i.test(body) ? body.replace(/<body[^>]*>/i, (tag) => tag + html) : html + body;
    }
    // For HTML-only emails, leave text out so Resend derives it from the HTML.
    return { html: body, text: body && !email.text ? undefined : `${text}\n\n${email.text ?? ''}` };
}

/**
 * Rebuilds a received email so it reads like the original in the personal inbox.
 * With `rawUrl`, attachments are left out and the note links to the complete original instead.
 */
export function buildForward(email: Email, to: string, rawUrl?: string): CreateEmailOptions {
    const replyTo = mailboxes(email.replyTo?.length ? email.replyTo : email.from ? [email.from] : undefined);

    const note = [`Kimden: ${describe(email.from ? [email.from] : undefined) || 'Bilinmiyor'}`];
    if (email.to?.length) note.push(`Kime: ${describe(email.to)}`);
    if (email.cc?.length) note.push(`Bilgi (Cc): ${describe(email.cc)}`);
    if (rawUrl) {
        const names = email.attachments.map(attachmentName).join(', ');
        note.push(`Ekler bu e-postaya sığmadı veya eklenemedi: ${names}`);
        note.push(`Eklerle birlikte asıl e-posta (.eml, bağlantı kısa süre geçerli): ${rawUrl}`);
        note.push('Bağlantı kapandıysa e-posta Resend panelinde Emails > Receiving altında duruyor.');
    }
    const { html, text } = withNote(email, note);

    // Lets the customer's email app keep replies in the same conversation.
    const references = [email.references, email.messageId].filter(Boolean).join(' ').replace(/\s+/g, ' ');

    return {
        from: fromHeader(email),
        to: [to],
        replyTo: replyTo.map((m) => m.address),
        subject: email.subject || '(konu yok)',
        ...(html ? { html, text } : { text: text ?? '' }),
        ...(references ? { headers: { References: references } } : {}),
        attachments: rawUrl
            ? undefined
            : email.attachments.map((attachment, index) => ({
                  filename: attachmentName(attachment, index),
                  content: attachment.content as string,
                  contentType: attachment.mimeType,
                  contentId: attachment.contentId?.replace(/^<|>$/g, '') || undefined,
              })),
    };
}
