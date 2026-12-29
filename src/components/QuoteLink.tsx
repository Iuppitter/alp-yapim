// Ana sayfadaki formu, konusu bu projeyle dolu olarak açar.
export function QuoteLink({ project, className = "" }: { project: string; className?: string }) {
    return (
        <a
            href={`/?proje=${encodeURIComponent(project)}#iletisim`}
            className={`group inline-flex items-center justify-center gap-3 bg-foreground text-background px-8 py-4 text-xs md:text-sm font-semibold tracking-[0.15em] uppercase ${className}`}
        >
            Teklif Al
            <span aria-hidden="true" className="group-hover:translate-x-1.5 transition-transform duration-300 ease-out">&rarr;</span>
        </a>
    );
}
