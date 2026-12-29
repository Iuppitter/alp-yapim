/**
 * Hero videolarının public/ altındaki ilk kareleri.
 *
 * Anahtar, Sanity dosya adındaki içerik özetidir. Video değişince özet de değişir,
 * bu yüzden eski videonun karesi yeni videoda asla gösterilmez.
 */
const FIRST_FRAMES: Record<string, string> = {
    "7f171beaeb80d27fb9b8ad44cf32bacc4d495d59": "/images/hero-first-frame-7f171bea.webp",
};

export function getHeroFirstFrame(videoUrl: string): string | undefined {
    const fileName = videoUrl.split(/[?#]/)[0].split("/").pop() ?? "";
    return FIRST_FRAMES[fileName.replace(/\.[^.]+$/, "")];
}
