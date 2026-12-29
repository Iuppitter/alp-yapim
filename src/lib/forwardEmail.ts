import { isUtf8 } from 'node:buffer';
import PostalMime, { addressParser, type Address, type Attachment, type Email } from 'postal-mime';
import type { CreateEmailOptions } from 'resend';

const DOMAIN = 'alp-yapim.com';
const PUBLIC_ADDRESS = `info@${DOMAIN}`;

// Not info@: Gmail sends as that address, so it would treat these emails as the owner's own
// and ignore Reply-To. Mail sent here still arrives, Resend receives for the whole domain.
export const SYSTEM_SENDER = `gelen@${DOMAIN}`;

// Forwards and form messages come from an address that spells out the customer's, so that a plain
// Reply in any email app comes back to the webhook, which passes it on from info@.
// ahmet@x.com becomes ahmet=x.com@alp-yapim.com ("form=" is how the first form messages began).
const HOST = DOMAIN.replace('.', '\\.');
const CUSTOMER_PATTERN = new RegExp(`(?:form=)?([^=@\\s<>]+)=([^=@\\s<>]+)@${HOST}`, 'i');

/** The reply address for a customer, or undefined when theirs doesn't fit in one. */
export function customerRelay(customer: string) {
    if (!/^[\w.+-]+@[\w.-]+$/.test(customer)) return undefined;
    const local = customer.replace('@', '=');
    // Mail servers allow 64 characters before the @.
    return local.length <= 64 ? `${local}@${DOMAIN}` : undefined;
}

// For the rest the address names the received email, which is then looked up in Resend (kept 30 days).
const lookupRelay = (emailId: string) => `yanit-${emailId}@${DOMAIN}`;
const LOOKUP_PATTERN = new RegExp(`yanit-([0-9a-f-]{36})@${HOST}`, 'i');

function mailboxes(list: Address[] | undefined) {
    return (list ?? []).flatMap((entry) => entry.group ?? [entry]).filter((m) => m.address);
}

function describe(list: Address[] | undefined) {
    return mailboxes(list)
        .map((m) => (m.name ? `${m.name} <${m.address}>` : m.address))
        .join(', ');
}

export function escapeHtml(value: string) {
    return value
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
}

// The original sender can't be used in From (it would fail DMARC), so it goes in the display name.
function fromHeader(email: Email, address: string) {
    const [sender] = mailboxes(email.from ? [email.from] : undefined);
    if (!sender) return `Bilinmeyen gönderen <${address}>`;
    const label = sender.name ? `${sender.name} (${sender.address})` : sender.address;
    return `"${label.replace(/["\\\r\n]/g, ' ').trim()}" <${address}>`;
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

function toAttachments(email: Email) {
    return email.attachments.map((attachment, index) => ({
        filename: attachmentName(attachment, index),
        content: attachment.content as string,
        contentType: attachment.mimeType,
        contentId: attachment.contentId?.replace(/^<|>$/g, '') || undefined,
    }));
}

// Lets the customer's email app keep replies in the same conversation.
function joinIds(...ids: (string | undefined)[]) {
    return [...new Set(ids.join(' ').split(/\s+/).filter(Boolean))].join(' ');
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
export function buildForward(email: Email, emailId: string, to: string, rawUrl?: string): CreateEmailOptions {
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

    const references = joinIds(email.references, email.messageId);
    const answerTo = email.replyTo?.length ? mailboxes(email.replyTo) : mailboxes(email.from ? [email.from] : undefined);
    const relay = answerTo.length === 1 ? customerRelay(answerTo[0].address ?? '') : undefined;

    return {
        from: fromHeader(email, relay ?? lookupRelay(emailId)),
        to: [to],
        subject: email.subject || '(konu yok)',
        ...(html ? { html, text } : { text: text ?? '' }),
        ...(references ? { headers: { References: references } } : {}),
        attachments: rawUrl
            ? undefined
            : toAttachments(email),
    };
}

function parseTarget(recipient: string): ReplyTarget | undefined {
    const lookup = recipient.match(LOOKUP_PATTERN);
    if (lookup) return { address: lookup[0], emailId: lookup[1] };
    const relay = recipient.match(CUSTOMER_PATTERN);
    return relay ? { address: relay[0], customer: `${relay[1]}@${relay[2]}` } : undefined;
}

type ReplyTarget = { address: string; emailId?: string; customer?: string };

/**
 * What this email answers (a forward or a form message), if the owner really sent it.
 * Reply addresses can be guessed, so this check alone stops strangers from sending as info@.
 */
export function ownerReplyTarget(email: Email, owner: string): ReplyTarget | undefined {
    // Repeated headers could make the mail server and this parser look at different addresses.
    const count = (key: string) => email.headers.filter((header) => header.key === key).length;
    if (count('from') !== 1 || count('to') !== 1) return undefined;

    // Only To, which the sender's mail server signs. The delivery address isn't signed, so an old
    // email from the owner could be sent again to any reply address.
    const target = mailboxes(email.to).map((m) => parseTarget(m.address ?? '')).find(Boolean);
    // email.from holds only the first address, so read the header itself.
    const senders = mailboxes(addressParser(email.headers.find((header) => header.key === 'from')?.value ?? ''));
    const sender = senders.length === 1 ? senders[0].address?.toLowerCase() : undefined;
    if (!target || !sender || ![owner.toLowerCase(), PUBLIC_ADDRESS].includes(sender)) return undefined;

    // From can be forged. The first result is the one our own mail server added. It quotes text the
    // sender chose, so a second "dmarc=" means someone is trying to fake a pass.
    const verdict = email.headers.find((header) => header.key === 'authentication-results')?.value ?? '';
    const results = [...verdict.matchAll(/dmarc=(\w*)(?:\s+header\.from=([\w.-]+))?/gi)];
    const passed =
        /^\s*amazonses\.com\s*;/i.test(verdict) &&
        results.length === 1 &&
        results[0][1].toLowerCase() === 'pass' &&
        results[0][2]?.toLowerCase() === sender.split('@')[1];
    return passed ? target : undefined;
}

type Original = { from: string; reply_to?: string[] | null; message_id?: string };

/** Passes the owner's reply on to the customer, from the public address. */
export function buildReply(reply: Email, original: Original, relay: string): CreateEmailOptions {
    const to = original.reply_to?.length ? original.reply_to : [original.from];
    // The quoted text contains the internal address, show the customer's own instead.
    const customer = to[0].match(/<([^>]+)>/)?.[1] ?? to[0];
    // Gmail turns only the part after the last "=" of the address into a link, so allow for that tag.
    const escaped = relay.replace(/[.+]/g, '\\$&');
    const linked = escaped.replace(/^(.*=)(.*)$/, '$1<a [^>]*>$2</a>');
    const pattern = new RegExp(`${linked}|${escaped}`, 'gi');
    const clean = (body?: string) => body?.replace(pattern, () => customer);
    const html = clean(reply.html);
    // The forward passed on the customer's own message id, which comes just before the forward's.
    const quoted = joinIds(reply.references).split(' ').filter((id) => id && id !== reply.inReplyTo);
    const messageId = original.message_id ?? quoted.at(-1);

    return {
        from: `Alp Yapım <${PUBLIC_ADDRESS}>`,
        to,
        subject: reply.subject || 'Yanıt',
        ...(html ? { html, text: clean(reply.text) } : { text: clean(reply.text) ?? '' }),
        ...(messageId
            ? { headers: { 'In-Reply-To': messageId, References: joinIds(reply.references, messageId) } }
            : {}),
        attachments: toAttachments(reply),
    };
}

/** Tells the owner that a reply did not reach the customer, so it is never lost silently. */
export function buildReplyFailure(reply: Email, owner: string, reason: string): CreateEmailOptions {
    return {
        from: `Alp Yapım Site <${SYSTEM_SENDER}>`,
        to: [owner],
        subject: `Yanıtın GÖNDERİLEMEDİ: ${reply.subject || '(konu yok)'}`,
        text: `Yanıtın müşteriye ulaşmadı.\n\nNeden: ${reason}\n\nMüşterinin adresine ${PUBLIC_ADDRESS} ile yeni bir e-posta yaz.\n\nYazdığın yanıt:\n\n${reply.text ?? ''}`,
    };
}

/**
 * Tells the owner that e-mail has stopped working. Sent from Resend's own address, which delivers
 * to the account owner even when alp-yapim.com itself is no longer verified.
 */
export function buildAlert(owner: string): CreateEmailOptions {
    return {
        from: 'Alp Yapım Uyarı <onboarding@resend.dev>',
        to: [owner],
        subject: `UYARI: ${PUBLIC_ADDRESS} e-postaları durdu`,
        text: `${PUBLIC_ADDRESS} adresine gelen e-postalar Gmail'ine iletilemiyor.\n\nGelen e-postalar Resend'de 30 gün saklanıyor, sorun çözülünce kurtarılabilir.\n\nÖnce buraya bak, alp-yapim.com yanında "Verified" yazmalı:\nhttps://resend.com/domains\n\nGelen e-postalar burada:\nhttps://resend.com/emails/receiving\n\nBu uyarı sorun sürdükçe günde bir kez gelir.`,
    };
}
