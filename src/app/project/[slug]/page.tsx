import { client, getImageSize, HOME_PROJECTS_QUERY, PARTNERS_QUERY } from "@/lib/sanity";
import { findPartnerByName } from "@/lib/partnerMatch";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { urlFor } from "@/lib/sanity";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProjectGallery } from "@/components/ProjectGallery";
import { getVideoEmbedUrl } from "@/lib/videoEmbed";
import type { Metadata } from "next";

export const revalidate = 60;

const PROJECT_DETAIL_QUERY = `*[_type == "project" && slug.current == $slug][0] {
    title,
    description,
    coverImage,
    "category": category->title,
    gallery,
    client,
    "partner": partner->{ title, logo },
    scope,
    location,
    date,
    videoUrl
}`;

interface ProjectSummary {
    title: string;
    slug: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    coverImage?: any;
}

interface Partner {
    title: string;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    logo?: any;
}

// Ana sayfadaki formu, konusu bu projeyle dolu olarak açar.
function QuoteLink({ project }: { project: string }) {
    return (
        <a
            href={`/?proje=${encodeURIComponent(project)}#iletisim`}
            className="group inline-flex items-center justify-center gap-3 w-full md:w-auto flex-shrink-0 bg-foreground text-background px-8 py-4 text-xs md:text-sm font-semibold tracking-[0.15em] uppercase"
        >
            Teklif Al
            <span aria-hidden="true" className="group-hover:translate-x-1.5 transition-transform duration-300 ease-out">&rarr;</span>
        </a>
    );
}

function buildDescription(project: { title: string; description?: string; gallery?: unknown[] }) {
    if (project.description) return project.description.substring(0, 160);
    const count = project.gallery?.length;
    return `${project.title} projesinden ${count ? `${count} fotoğraf` : "kareler"}. ALP YAPIM profesyonel drone çekimi, mimari fotoğraf ve endüstriyel görüntüleme.`;
}

export async function generateStaticParams() {
    const slugs = await client.fetch<{ slug: string }[]>(
        `*[_type == "project"]{ "slug": slug.current }`
    );
    return slugs.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
    const { slug } = await params;
    const project = await client.fetch(PROJECT_DETAIL_QUERY, { slug });

    if (!project) return {};

    const ogImage = project.coverImage ? urlFor(project.coverImage).width(1200).height(630).url() : undefined;

    return {
        title: project.title,
        alternates: { canonical: `/project/${slug}` },
        description: buildDescription(project),
        openGraph: {
            title: `${project.title} | ALP YAPIM`,
            description: buildDescription(project),
            type: "article",
            images: ogImage ? [{ url: ogImage, width: 1200, height: 630 }] : [],
        },
    };
}

export default async function ProjectDetail({ params }: { params: Promise<{ slug: string }> }) {
    const { slug } = await params;
    const [project, projects, partners] = await Promise.all([
        client.fetch(PROJECT_DETAIL_QUERY, { slug }),
        client.fetch<ProjectSummary[]>(HOME_PROJECTS_QUERY),
        client.fetch<Partner[]>(PARTNERS_QUERY),
    ]);

    if (!project) notFound();

    const partner: Partner | undefined = project.partner ?? findPartnerByName(project.title, partners);

    // Ana sayfadaki sırayla bir sonraki proje; sondan sonra başa döner.
    const index = projects.findIndex((p) => p.slug === slug);
    const next = index >= 0 && projects.length > 1 ? projects[(index + 1) % projects.length] : null;

    // Sanity'de doldurulmamış bilgiler gösterilmez.
    const facts = [
        { label: "Kategori", value: project.category },
        { label: "Müşteri", value: project.client },
        { label: "Yapılan İş", value: project.scope },
        { label: "Yer", value: project.location },
        { label: "Yıl", value: project.date?.slice(0, 4) },
        { label: "Fotoğraf", value: project.gallery?.length },
    ].filter((fact) => fact.value);
    const videoSrc = getVideoEmbedUrl(project.videoUrl);

    return (
        <main className="min-h-screen flex flex-col pt-32">
            <Header />

            <div className="flex-1 w-full px-2 py-12">
                <div className="mb-12">
                    <Link href="/#projeler" className="text-[10px] md:text-xs font-semibold uppercase tracking-widest text-muted hover:text-foreground mb-8 inline-block border-b border-transparent hover:border-foreground transition-all duration-300">
                        &larr; PORTFOLYOYA GERİ DÖN
                    </Link>

                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 mb-8">
                        <h1 className="font-heading text-4xl md:text-6xl lg:text-7xl uppercase tracking-normal">
                            {project.title}
                        </h1>
                        {partner?.logo && (
                            <img
                                src={urlFor(partner.logo).width(480).format("webp").url()}
                                alt={`${partner.title} logosu`}
                                {...getImageSize(partner.logo)}
                                className="h-14 md:h-20 w-auto max-w-48 md:max-w-64 object-contain object-left md:object-right flex-shrink-0"
                            />
                        )}
                    </div>

                    {project.description && (
                        <p className="max-w-2xl text-sm md:text-base leading-relaxed text-foreground/80 mb-10 whitespace-pre-line">
                            {project.description}
                        </p>
                    )}

                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 border-t border-border pt-6">
                        <dl className="flex flex-wrap gap-x-12 gap-y-6">
                            {facts.map((fact) => (
                                <div key={fact.label}>
                                    <dt className="text-[10px] tracking-[0.2em] uppercase text-muted mb-1">{fact.label}</dt>
                                    <dd className="text-sm md:text-base text-foreground">{fact.value}</dd>
                                </div>
                            ))}
                        </dl>
                        <QuoteLink project={project.title} />
                    </div>
                </div>

                {videoSrc && (
                    <div className="mb-4 aspect-video w-full bg-surface">
                        <iframe
                            src={videoSrc}
                            title={`${project.title} videosu`}
                            loading="lazy"
                            allow="fullscreen; picture-in-picture; encrypted-media"
                            allowFullScreen
                            referrerPolicy="strict-origin-when-cross-origin"
                            className="w-full h-full"
                        />
                    </div>
                )}

                {/* Internal Masonry Gallery rendered via Interactive Client Component */}
                <ProjectGallery images={project.gallery} title={project.title} />
            </div>

            <section className="bg-surface px-2 py-16 md:py-24 flex flex-col md:flex-row md:items-end md:justify-between gap-8">
                <h2 className="font-heading text-3xl md:text-5xl font-normal tracking-tight uppercase">
                    Benzer bir çekim mi
                    <br />
                    düşünüyorsunuz?
                </h2>
                <QuoteLink project={project.title} />
            </section>

            {next && (
                <Link href={`/project/${next.slug}`} className="group flex items-center justify-between gap-6 px-2 py-10 md:py-14">
                    <div className="min-w-0">
                        <p className="text-[10px] md:text-xs font-semibold tracking-widest uppercase text-muted mb-3">
                            Sıradaki Proje
                        </p>
                        <p className="font-heading text-2xl md:text-5xl uppercase break-words">
                            {next.title} <span aria-hidden="true" className="inline-block group-hover:translate-x-3 transition-transform duration-500 ease-out">&rarr;</span>
                        </p>
                    </div>
                    {next.coverImage && (
                        <div className="w-28 md:w-60 flex-shrink-0 overflow-hidden">
                            <img
                                src={urlFor(next.coverImage).width(480).height(320).format("webp").url()}
                                alt=""
                                loading="lazy"
                                decoding="async"
                                width={240}
                                height={160}
                                className="w-full h-auto group-hover:scale-105 transition-transform duration-700 ease-out"
                            />
                        </div>
                    )}
                </Link>
            )}

            <div className="mt-auto">
                <Footer />
            </div>
        </main>
    );
}
