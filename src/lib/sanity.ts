
import { createClient } from "next-sanity";
import { createImageUrlBuilder } from "@sanity/image-url";

export const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "your-project-id",
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || "production",
  apiVersion: "2024-01-01",
  useCdn: process.env.NODE_ENV === "production", // Enable edge caching in production only
});

const builder = createImageUrlBuilder(client);

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function urlFor(source: any) {
  return builder.image(source);
}

// Görselin en-boy bilgisi Sanity kimliğinde yazılı (image-<kimlik>-1920x1280-webp); kırpma varsa hesaba katılır.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function getImageSize(source: any): { width: number; height: number } | undefined {
  const match = /-(\d+)x(\d+)-\w+$/.exec(source?.asset?._ref ?? "");
  if (!match) return undefined;
  const crop = source.crop ?? {};
  return {
    width: Math.round(Number(match[1]) * (1 - (crop.left ?? 0) - (crop.right ?? 0))),
    height: Math.round(Number(match[2]) * (1 - (crop.top ?? 0) - (crop.bottom ?? 0))),
  };
}

// GROQ Queries
export const PROJECTS_QUERY = `*[_type == "project"] | order(order asc, date desc) {
  _id,
  title,
  "slug": slug.current,
  description,
  coverImage,
  location,
  date,
  featured,
  "category": category->title,
  "categorySlug": category->slug.current,
  "imageCount": count(gallery)
}`;

export const FEATURED_PROJECTS_QUERY = `*[_type == "project" && featured == true] | order(order asc) {
  _id,
  title,
  "slug": slug.current,
  description,
  coverImage,
  location,
  "category": category->title,
  "imageCount": count(gallery)
}`;

export const SITE_SETTINGS_QUERY = `*[_type == "siteSettings"][0] {
  title,
  tagline,
  description,
  heroImage,
  "heroVideoFileUrl": heroVideo.asset->url,
  heroVideoUrl,
  aboutText,
  email,
  phoneList,
  instagram,
  youtube,
  linkedin
}`;

export const CATEGORIES_QUERY = `*[_type == "category"] | order(title asc) {
  _id,
  title,
  "slug": slug.current,
  description
}`;

export const HOME_PROJECTS_QUERY = `*[_type == "project"] | order(_createdAt desc) {
  _id,
  title,
  "slug": slug.current,
  "category": category->title,
  "imageCount": count(gallery),
  coverImage
}`;

export const PARTNERS_QUERY = `*[_type == "partner"] | order(_createdAt desc) {
  _id,
  title,
  logo,
  url
}`;
