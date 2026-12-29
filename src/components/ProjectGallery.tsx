"use client";

import { useEffect, useRef, useState } from "react";
import { getImageSize, urlFor } from "@/lib/sanity";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { QuoteLink } from "./QuoteLink";

interface ProjectGalleryProps {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    images: any[];
    title: string;
}

interface Photo {
    full: string;
    thumb: string;
}

export function ProjectGallery({ images, title }: ProjectGalleryProps) {
    const [selected, setSelected] = useState<number | null>(null);

    if (!images || images.length === 0) {
        return (
            <div className="py-20 text-center text-[10px] uppercase font-bold tracking-widest text-muted border border-dashed border-border mt-8">
                BU PROJE İÇİN HENÜZ GALERİ FOTOĞRAFI YÜKLENMEMİŞ.
            </div>
        );
    }

    const photos: Photo[] = images.map((img) => ({
        full: urlFor(img).url(),
        thumb: urlFor(img).width(1200).format("webp").url(),
    }));

    return (
        <>
            <div className="columns-1 md:columns-2 lg:columns-3 gap-4">
                {photos.map((photo, i) => (
                    <button
                        key={i}
                        type="button"
                        onClick={() => setSelected(i)}
                        aria-label={`${title}, fotoğraf ${i + 1}: büyüt`}
                        className="break-inside-avoid mb-4 block w-full bg-surface border border-transparent hover:border-foreground focus-visible:border-foreground outline-none cursor-pointer transition-colors duration-150 p-2 md:p-3"
                    >
                        <img
                            src={photo.thumb}
                            alt={`${title} - Fotoğraf ${i + 1}`}
                            {...getImageSize(images[i])}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-auto block"
                        />
                    </button>
                ))}
            </div>

            {selected !== null && (
                <Lightbox photos={photos} title={title} index={selected} onChange={setSelected} onClose={() => setSelected(null)} />
            )}
        </>
    );
}

interface LightboxProps {
    photos: Photo[];
    title: string;
    index: number;
    onChange: (index: number) => void;
    onClose: () => void;
}

const SWIPE_DISTANCE = 50;
const buttonClass = "w-12 h-12 flex-shrink-0 flex items-center justify-center border border-foreground bg-background text-foreground hover:bg-foreground hover:text-background transition-colors cursor-pointer";

function Lightbox({ photos, title, index, onChange, onClose }: LightboxProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const touchStart = useRef<{ x: number; y: number } | null>(null);
    const count = photos.length;
    const step = (by: number) => onChange((index + by + count) % count);
    const close = () => dialogRef.current?.close();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        const root = document.documentElement;
        const overflow = root.style.overflow;
        root.style.overflow = "hidden";
        return () => {
            root.style.overflow = overflow;
        };
    }, []);

    // Yandaki fotoğraflar önceden yüklenir, geçiş beklemesiz olur.
    useEffect(() => {
        for (const by of [1, -1]) new Image().src = photos[(index + by + count) % count].full;
    }, [photos, index, count]);

    const handleKeyDown = (e: React.KeyboardEvent) => {
        if (count < 2 || (e.key !== "ArrowRight" && e.key !== "ArrowLeft")) return;
        e.preventDefault();
        step(e.key === "ArrowRight" ? 1 : -1);
    };

    const handleTouchStart = (e: React.TouchEvent) => {
        // İki parmakla yakınlaştırma veya yakınlaştırılmış fotoğrafta gezinme, geçiş sayılmaz.
        const zoomed = (window.visualViewport?.scale ?? 1) > 1.01;
        touchStart.current = e.touches.length === 1 && !zoomed ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    };

    const handleTouchEnd = (e: React.TouchEvent) => {
        const start = touchStart.current;
        touchStart.current = null;
        if (!start || count < 2) return;
        const dx = e.changedTouches[0].clientX - start.x;
        const dy = e.changedTouches[0].clientY - start.y;
        if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    };

    // Fotoğrafın dışındaki boşluğa tıklamak kapatır, fotoğrafın kendisi kapatmaz.
    const handleClick = (e: React.MouseEvent) => {
        const stage = stageRef.current;
        if (!stage || (e.target as Element).closest("a, button")) return;
        const box = stage.getBoundingClientRect();
        const image = Array.from(stage.querySelectorAll("img")).find((img) => img.naturalWidth > 0);
        if (!image) return;
        const scale = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
        const outsideX = Math.abs(e.clientX - (box.left + box.width / 2)) > (image.naturalWidth * scale) / 2;
        const outsideY = Math.abs(e.clientY - (box.top + box.height / 2)) > (image.naturalHeight * scale) / 2;
        if (outsideX || outsideY) close();
    };

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            onKeyDown={handleKeyDown}
            aria-label={`${title} fotoğrafları`}
            className="fixed inset-0 m-0 w-full h-dvh max-w-none max-h-none bg-background text-foreground overflow-hidden"
        >
            <div className="flex flex-col h-full" onClick={handleClick}>
                <div className="flex items-center justify-between gap-4 px-4 py-3 md:px-8 md:py-4">
                    <p aria-live="polite" className="text-xs font-semibold tracking-widest">
                        {index + 1} / {count}
                    </p>
                    <button type="button" onClick={close} className={buttonClass} aria-label="Kapat">
                        <X size={24} strokeWidth={1.5} />
                    </button>
                </div>

                <div
                    ref={stageRef}
                    className="relative flex-1 min-h-0 mx-4 md:mx-28 touch-pan-y touch-pinch-zoom"
                    onTouchStart={handleTouchStart}
                    onTouchEnd={handleTouchEnd}
                >
                    {/* Küçük hâli hemen görünür, büyük hâli yüklenince üstüne gelir */}
                    <img key={`thumb-${index}`} src={photos[index].thumb} alt="" className="absolute inset-0 w-full h-full object-contain" />
                    <img key={`full-${index}`} src={photos[index].full} alt={`${title} - Fotoğraf ${index + 1}`} className="absolute inset-0 w-full h-full object-contain" />
                </div>

                <div className="flex items-center justify-center gap-3 px-4 py-4 md:py-6">
                    {count > 1 && (
                        <button type="button" onClick={() => step(-1)} className={`${buttonClass} md:absolute md:left-8 md:top-1/2 md:-translate-y-1/2`} aria-label="Önceki fotoğraf">
                            <ArrowLeft size={22} strokeWidth={1.5} />
                        </button>
                    )}
                    <QuoteLink project={title} className="flex-1 md:flex-none" />
                    {count > 1 && (
                        <button type="button" onClick={() => step(1)} className={`${buttonClass} md:absolute md:right-8 md:top-1/2 md:-translate-y-1/2`} aria-label="Sonraki fotoğraf">
                            <ArrowRight size={22} strokeWidth={1.5} />
                        </button>
                    )}
                </div>
            </div>
        </dialog>
    );
}
