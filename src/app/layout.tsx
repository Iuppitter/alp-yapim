import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/next";
import { SITE_URL } from "@/lib/site";
import "./globals.css";

const GTM_ID = "GTM-M3MQ2TCS";

// Configure local GR Read One font
const grReadOne = localFont({
    src: "../../public/GR Read One.otf",
    display: "swap",
    variable: "--font-gr-read",
});

export const metadata: Metadata = {
    metadataBase: new URL(SITE_URL),
    title: {
        template: '%s | ALP YAPIM',
        default: 'ALP YAPIM | Profesyonel Görüntüleme',
    },
    description: "Endüstriyel tesisler, mimari yapılar ve büyük ölçekli projeler için profesyonel drone çekimi ve görüntüleme hizmetleri.",
    keywords: ["drone çekimi", "mimari fotoğrafçılık", "endüstriyel tesis", "proje takibi", "ürün fotoğrafçılığı", "video prodüksiyon"],
    authors: [{ name: "Alp Yapım" }],
    openGraph: {
        title: 'ALP YAPIM | Portfolyo',
        description: 'Mimari ve Endüstriyel Görüntüleme Hizmetleri.',
        url: SITE_URL,
        siteName: 'ALP YAPIM',
        locale: 'tr_TR',
        type: 'website',
        images: [
            {
                url: '/images/hero.webp',
                width: 1920,
                height: 1080,
                alt: 'Alp Yapım Hero Image',
            }
        ]
    },
    twitter: {
        card: "summary_large_image",
    }
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="tr" className={`${grReadOne.variable} font-sans`}>
            <head>
                <Script
                    id="gtm-script"
                    strategy="afterInteractive"
                    dangerouslySetInnerHTML={{
                        __html: `(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`,
                    }}
                />
            </head>
            <body className="antialiased selection:bg-foreground/10 selection:text-foreground bg-background text-foreground overflow-x-hidden min-h-screen">
                <noscript>
                    <iframe
                        src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
                        height="0"
                        width="0"
                        style={{ display: "none", visibility: "hidden" }}
                    />
                </noscript>
                {children}
                <script
                    type="application/ld+json"
                    dangerouslySetInnerHTML={{
                        __html: JSON.stringify({
                            "@context": "https://schema.org",
                            "@type": "Organization",
                            "name": "ALP YAPIM",
                            "url": SITE_URL,
                            "logo": `${SITE_URL}/icon.svg`,
                            "description": "Endüstriyel tesisler, mimari yapılar ve büyük ölçekli projeler için profesyonel drone çekimi ve görüntüleme hizmetleri.",
                            "address": {
                                "@type": "PostalAddress",
                                "addressLocality": "İstanbul",
                                "addressCountry": "TR"
                            },
                            "sameAs": []
                        }),
                    }}
                />
                <SpeedInsights />
                <Analytics />
            </body>
        </html>
    );
}
