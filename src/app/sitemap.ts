import { MetadataRoute } from 'next';
import { client } from '@/lib/sanity';
import { SITE_URL } from '@/lib/site';

// Without this the list is only rebuilt on deploy, and new projects stay out of it.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
    const projects = await client.fetch<{ slug: string; _updatedAt: string }[]>(
        `*[_type == "project"]{ "slug": slug.current, _updatedAt }`
    );

    const projectUrls: MetadataRoute.Sitemap = projects.map((p) => ({
        url: `${SITE_URL}/project/${p.slug}`,
        lastModified: new Date(p._updatedAt),
        changeFrequency: 'monthly',
        priority: 0.8,
    }));

    return [
        {
            url: SITE_URL,
            lastModified: new Date(),
            changeFrequency: 'weekly',
            priority: 1,
        },
        ...projectUrls,
    ];
}
