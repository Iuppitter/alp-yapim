// YouTube/Vimeo bağlantısını gömülebilir adrese çevirir; tanınmayan adreste null döner.
export function getVideoEmbedUrl(url?: string | null): string | null {
    if (!url || !URL.canParse(url)) return null;
    const { hostname, pathname, searchParams } = new URL(url);
    const host = hostname.replace(/^(www|m)\./, "");
    const parts = pathname.split("/").filter(Boolean);

    if (host === "youtu.be" || host === "youtube.com" || host === "youtube-nocookie.com") {
        const id = host === "youtu.be"
            ? parts[0]
            : searchParams.get("v") ?? (["embed", "shorts", "live"].includes(parts[0]) ? parts[1] : undefined);
        return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : null;
    }
    if (host === "vimeo.com" || host === "player.vimeo.com") {
        const at = parts.findIndex((part) => /^\d+$/.test(part));
        if (at < 0) return null;
        // Liste dışı videolarda numaradan sonra gizli bir anahtar gelir.
        const hash = searchParams.get("h") ?? parts[at + 1];
        return `https://player.vimeo.com/video/${parts[at]}?dnt=1${hash && /^\w+$/.test(hash) ? `&h=${hash}` : ""}`;
    }
    return null;
}
