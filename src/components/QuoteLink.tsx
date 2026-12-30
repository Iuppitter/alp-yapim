// Ana sayfadaki formu, konusu bu projeyle dolu olarak açar.
export function QuoteLink({ project, className = "" }: { project: string; className?: string }) {
    return (
        <a
            href={`/?proje=${encodeURIComponent(project)}#iletisim`}
            className={`inline-flex items-center justify-center gap-3 border border-foreground bg-foreground text-background hover:bg-background hover:text-foreground transition-colors duration-300 px-8 py-4 text-xs md:text-sm font-semibold tracking-[0.15em] uppercase ${className}`}
        >
            Teklif Al
            <span aria-hidden="true">&rarr;</span>
        </a>
    );
}
