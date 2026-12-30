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
    size?: { width: number; height: number };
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
        full: urlFor(img).width(2400).fit("max").format("webp").url(),
        thumb: urlFor(img).width(1200).format("webp").url(),
        size: getImageSize(img),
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
                            {...photo.size}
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

const buttonClass = "w-12 h-12 flex-shrink-0 flex items-center justify-center bg-background text-foreground hover:bg-foreground hover:text-background transition-colors cursor-pointer";

function Lightbox({ photos, title, index, onChange, onClose }: LightboxProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const swipeStart = useRef<{ x: number; y: number } | null>(null);
    // Fotoğrafın üstünde başlayıp dışarıda biten sürükleme pencereyi kapatmasın.
    const pressedOutside = useRef(false);
    const count = photos.length;
    const photo = photos[index];
    const ratio = photo.size ? photo.size.width / photo.size.height : 3 / 2;
    const step = (by: number) => onChange((index + by + count) % count);
    const close = () => dialogRef.current?.close();

    useEffect(() => {
        const dialog = dialogRef.current;
        if (dialog && !dialog.open) dialog.showModal();
        const root = document.documentElement;
        const { overflow, scrollbarGutter } = root.style;
        // Arkadaki sayfa görünür kaldığı için kaydırma çubuğu gidince yana kaymamalı.
        if (window.innerWidth > root.clientWidth) root.style.scrollbarGutter = "stable";
        root.style.overflow = "hidden";
        return () => {
            root.style.overflow = overflow;
            root.style.scrollbarGutter = scrollbarGutter;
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

    const isOutside = (target: EventTarget) => !(target as Element).closest("[data-modal-content], a, button");

    const handlePointerDown = (e: React.PointerEvent) => {
        pressedOutside.current = isOutside(e.target);
        // İkinci parmak kaydırmayı iptal eder.
        swipeStart.current = e.isPrimary && e.pointerType !== "mouse" ? { x: e.clientX, y: e.clientY } : null;
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        if (!start || count < 2) return;
        const dx = e.clientX - start.x;
        const dy = e.clientY - start.y;
        if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    };

    const handleClick = (e: React.MouseEvent) => {
        if (pressedOutside.current && isOutside(e.target)) close();
    };

    return (
        <dialog
            ref={dialogRef}
            onClose={onClose}
            onKeyDown={handleKeyDown}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={() => { swipeStart.current = null; }}
            onClick={handleClick}
            aria-label={`${title} fotoğrafları`}
            data-lenis-prevent
            className="fixed inset-0 m-0 w-full h-dvh max-w-none max-h-none bg-transparent text-foreground overflow-hidden touch-none select-none backdrop:bg-black/30 backdrop:backdrop-blur-md"
        >
            <div className="flex flex-col h-full">
                <div className="flex-1 min-h-0 flex items-center justify-center px-4 pt-4 md:px-28 md:pt-8">
                    {/* Pencere fotoğrafın en-boy oranını alır; 11rem/13rem üst satır, alt düğmeler ve boşluklar içindir */}
                    <div
                        data-modal-content
                        style={{ "--ratio": ratio } as React.CSSProperties}
                        className="w-[min(100%,calc((100dvh-11rem)*var(--ratio)))] md:w-[min(100%,calc((100dvh-13rem)*var(--ratio)))] bg-background shadow-2xl"
                    >
                        <div className="flex items-center justify-between pl-4">
                            <p aria-live="polite" className="text-xs font-semibold tracking-widest">
                                {index + 1} / {count}
                            </p>
                            <button type="button" onClick={close} className={buttonClass} aria-label="Kapat">
                                <X size={24} strokeWidth={1.5} />
                            </button>
                        </div>
                        <div className="relative w-full" style={{ aspectRatio: ratio }}>
                            {/* Küçük hâli hemen görünür, büyük hâli yüklenince üstüne gelir */}
                            <img key={`thumb-${index}`} src={photo.thumb} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain" />
                            <img key={`full-${index}`} src={photo.full} alt={`${title} - Fotoğraf ${index + 1}`} draggable={false} className="absolute inset-0 w-full h-full object-contain" />
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-center gap-3 px-4 py-4 md:py-8">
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
