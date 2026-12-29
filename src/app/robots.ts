import { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
    return {
        rules: {
            userAgent: '*',
            allow: '/',
            disallow: ['/studio'], // Block search engines from crawling the Sanity Studio
        },
        sitemap: `${SITE_URL}/sitemap.xml`,
    };
}
