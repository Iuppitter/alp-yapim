import type { Metadata } from "next";
import { Hero } from "@/components/sections/Hero";
import { Projects } from "@/components/sections/Projects";
import { Partners } from "@/components/sections/Partners";
import { Services } from "@/components/sections/Services";
import { Contact } from "@/components/sections/Contact";
import { Footer } from "@/components/Footer";
import { Header } from "@/components/Header";

import { client, SITE_SETTINGS_QUERY, HOME_PROJECTS_QUERY, PARTNERS_QUERY } from "@/lib/sanity";

export const revalidate = 60;

export const metadata: Metadata = {
    alternates: { canonical: "/" },
};

export default async function Home() {
    const [initialProjects, partners, settings] = await Promise.all([
        client.fetch(HOME_PROJECTS_QUERY),
        client.fetch(PARTNERS_QUERY),
        client.fetch(SITE_SETTINGS_QUERY)
    ]);

    return (
        <div className="relative min-h-screen bg-background text-foreground antialiased selection:bg-foreground selection:text-background flex flex-col">
            <Header />

            <main className="flex-1 w-full">
                {/* 1. Hero Section */}
                <Hero settings={settings} />

                {/* 2. Partners Marquee (Trust Bar) */}
                <Partners partners={partners} />

                {/* 3. Services Section */}
                <Services />

                {/* 4. Projects Section */}
                <Projects initialProjects={initialProjects} />

                {/* 5. Contact Section */}
                <Contact settings={settings} />
            </main>

            {/* Footer */}
            <Footer />
        </div>
    );
}
