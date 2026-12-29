import { defineField, defineType } from "sanity";

export const project = defineType({
    name: "project",
    title: "Proje",
    type: "document",
    fields: [
        defineField({
            name: "title",
            title: "Proje Adı",
            type: "string",
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "slug",
            title: "Slug",
            type: "slug",
            options: {
                source: "title",
                maxLength: 96,
            },
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "category",
            title: "Kategori",
            type: "reference",
            to: [{ type: "category" }],
        }),
        defineField({
            name: "description",
            title: "Açıklama",
            type: "text",
            rows: 4,
        }),
        defineField({
            name: "coverImage",
            title: "Kapak Görseli",
            type: "image",
            options: {
                hotspot: true,
            },
            validation: (Rule) => Rule.required(),
        }),
        defineField({
            name: "gallery",
            title: "Galeri",
            type: "array",
            of: [
                {
                    type: "image",
                },
            ],
        }),
        defineField({
            name: "partner",
            title: "Müşteri Logosu",
            type: "reference",
            to: [{ type: "partner" }],
            description: "İş Ortakları listesinden seçin. Boşsa proje adıyla aynı adı taşıyan iş ortağının logosu kullanılır.",
        }),
        defineField({
            name: "client",
            title: "Müşteri",
            type: "string",
            description: "Boş bırakılan bilgiler proje sayfasında gösterilmez.",
        }),
        defineField({
            name: "scope",
            title: "Yapılan İş",
            type: "string",
            description: "Örnek: Drone çekimi, iç mekan fotoğrafı",
        }),
        defineField({
            name: "videoUrl",
            title: "Video Bağlantısı",
            type: "url",
            description: "YouTube veya Vimeo bağlantısı. Galerinin üstünde oynatılır.",
        }),
        defineField({
            name: "location",
            title: "Lokasyon",
            type: "string",
        }),
        defineField({
            name: "date",
            title: "Tarih",
            type: "date",
        }),
        defineField({
            name: "featured",
            title: "Öne Çıkan",
            type: "boolean",
            initialValue: false,
        }),
        defineField({
            name: "order",
            title: "Sıralama",
            type: "number",
        }),
    ],
    orderings: [
        {
            title: "Sıralama",
            name: "orderAsc",
            by: [{ field: "order", direction: "asc" }],
        },
        {
            title: "Tarih (Yeni -> Eski)",
            name: "dateDesc",
            by: [{ field: "date", direction: "desc" }],
        },
    ],
    preview: {
        select: {
            title: "title",
            media: "coverImage",
            category: "category.title",
        },
        prepare({ title, media, category }) {
            return {
                title,
                subtitle: category,
                media,
            };
        },
    },
});
