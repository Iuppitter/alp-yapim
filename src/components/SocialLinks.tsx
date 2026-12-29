import { Mail } from "lucide-react";

function InstagramIcon({ size = 16 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
            <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
    );
}

function YoutubeIcon({ size = 16 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
            <path d="m10 15 5-3-5-3z" />
        </svg>
    );
}

function LinkedinIcon({ size = 16 }: { size?: number }) {
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
            <rect width="4" height="12" x="2" y="9" />
            <circle cx="4" cy="4" r="2" />
        </svg>
    );
}

interface SocialLinksProps {
    settings?: {
        instagram?: string;
        youtube?: string;
        linkedin?: string;
        email?: string;
    };
}

const iconClass = "w-10 h-10 border border-border rounded-full flex items-center justify-center text-muted hover:text-foreground hover:border-foreground transition-all duration-300";

// Yalnızca Sanity'de (Site Ayarları) adresi girilmiş hesaplar gösterilir.
export function SocialLinks({ settings }: SocialLinksProps) {
    const accounts = [
        { name: "Instagram", url: settings?.instagram, Icon: InstagramIcon },
        { name: "YouTube", url: settings?.youtube, Icon: YoutubeIcon },
        { name: "LinkedIn", url: settings?.linkedin, Icon: LinkedinIcon },
    ].filter((account) => account.url);
    const email = settings?.email || "info@alp-yapim.com";

    return (
        <div>
            <h4 className="text-xs font-semibold tracking-[0.2em] uppercase text-muted mb-4">
                {accounts.length > 0 ? "Bizi Takip Edin" : "Bize Ulaşın"}
            </h4>
            {accounts.length > 0 ? (
                <div className="flex items-center gap-4">
                    {accounts.map(({ name, url, Icon }) => (
                        <a key={name} href={url} target="_blank" rel="noreferrer" aria-label={name} className={iconClass}>
                            <Icon size={16} />
                        </a>
                    ))}
                    <a href={`mailto:${email}`} aria-label="E-posta" className={iconClass}>
                        <Mail size={16} />
                    </a>
                </div>
            ) : (
                <a href={`mailto:${email}`} className="text-sm text-accent hover:text-foreground transition-colors">
                    {email}
                </a>
            )}
        </div>
    );
}
