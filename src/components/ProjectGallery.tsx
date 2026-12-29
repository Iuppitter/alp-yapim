"use client";

import { useEffect, useRef, useState } from "react";
import { getImageSize, urlFor } from "@/lib/sanity";
import { ArrowLeft, ArrowRight, X, ZoomIn, ZoomOut } from "lucide-react";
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

interface Point {
    x: number;
    y: number;
}

interface View extends Point {
    scale: number;
}

const SWIPE_DISTANCE = 50;
const TAP_DISTANCE = 8;
const DOUBLE_TAP_MS = 300;
const CLICK_SCALE = 2.5;
const MAX_SCALE = 4;
const FIT: View = { scale: 1, x: 0, y: 0 };

const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const middle = (a: Point, b: Point): Point => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });

const buttonClass = "w-12 h-12 flex-shrink-0 flex items-center justify-center border border-foreground bg-background text-foreground hover:bg-foreground hover:text-background transition-colors cursor-pointer";

function Lightbox({ photos, title, index, onChange, onClose }: LightboxProps) {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const stageRef = useRef<HTMLDivElement>(null);
    const pointers = useRef(new Map<number, Point>());
    // Parmak ya da fare indiğindeki durum; iki parmakta aralarındaki uzaklık ve orta nokta da tutulur.
    const gesture = useRef<{ at: Point; view: View; spread: number; pinched: boolean } | null>(null);
    const lastTap = useRef<{ at: Point; time: number } | null>(null);
    // Yakınlaştıran dokunuşun ardından gelen click olayı pencereyi kapatmasın.
    const zoomedByPointer = useRef(false);
    const [view, setView] = useState<View>(FIT);
    const [dragging, setDragging] = useState(false);
    const zoomed = view.scale > 1;
    const count = photos.length;
    const step = (by: number) => {
        setView(FIT);
        onChange((index + by + count) % count);
    };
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

    // Fotoğrafın ekrandaki (yakınlaştırılmamış) boyutu ve sahnenin ortası.
    const measure = () => {
        const stage = stageRef.current;
        const image = stage && Array.from(stage.querySelectorAll("img")).find((img) => img.naturalWidth > 0);
        if (!stage || !image) return null;
        const box = stage.getBoundingClientRect();
        const fit = Math.min(box.width / image.naturalWidth, box.height / image.naturalHeight);
        return {
            box,
            width: image.naturalWidth * fit,
            height: image.naturalHeight * fit,
            center: { x: box.left + box.width / 2, y: box.top + box.height / 2 },
        };
    };

    const isOnPhoto = (at: Point) => {
        const m = measure();
        return !!m && Math.abs(at.x - m.center.x) <= m.width / 2 && Math.abs(at.y - m.center.y) <= m.height / 2;
    };

    // Fotoğraf kenarından öteye sürüklenemez.
    const clamp = ({ scale, x, y }: View): View => {
        const m = measure();
        if (!m || scale <= 1) return FIT;
        const maxX = Math.max(0, (m.width * scale - m.box.width) / 2);
        const maxY = Math.max(0, (m.height * scale - m.box.height) / 2);
        return { scale, x: Math.min(maxX, Math.max(-maxX, x)), y: Math.min(maxY, Math.max(-maxY, y)) };
    };

    // "from" noktasındaki ayrıntı, yakınlaştırmadan sonra "to" noktasında kalır.
    const zoomAround = (start: View, scale: number, from: Point, to: Point = from) => {
        const m = measure();
        if (!m) return;
        const ratio = scale / start.scale;
        setView(clamp({
            scale,
            x: to.x - m.center.x - (from.x - m.center.x - start.x) * ratio,
            y: to.y - m.center.y - (from.y - m.center.y - start.y) * ratio,
        }));
    };

    const toggleZoom = (at?: Point) => {
        const m = measure();
        if (zoomed || !m) setView(FIT);
        else zoomAround(FIT, CLICK_SCALE, at ?? m.center);
    };

    const toggleByPointer = (at: Point) => {
        if (!zoomed && !isOnPhoto(at)) return;
        zoomedByPointer.current = true;
        toggleZoom(at);
    };

    const startGesture = (pinched: boolean) => {
        const [a, b] = Array.from(pointers.current.values());
        gesture.current = a ? { at: b ? middle(a, b) : a, view, spread: b ? distance(a, b) : 0, pinched } : null;
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        zoomedByPointer.current = false;
        startGesture(pointers.current.size > 1);
        setDragging(true);
    };

    const handlePointerMove = (e: React.PointerEvent) => {
        const start = gesture.current;
        if (!start || !pointers.current.has(e.pointerId)) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const [a, b] = Array.from(pointers.current.values());
        if (b && start.spread > 0) {
            const scale = Math.min(MAX_SCALE, Math.max(1, start.view.scale * (distance(a, b) / start.spread)));
            zoomAround(start.view, scale, start.at, middle(a, b));
        } else if (start.view.scale > 1) {
            setView(clamp({ scale: start.view.scale, x: start.view.x + a.x - start.at.x, y: start.view.y + a.y - start.at.y }));
        }
    };

    const handlePointerUp = (e: React.PointerEvent) => {
        const start = gesture.current;
        if (!pointers.current.delete(e.pointerId) || !start) return;
        if (pointers.current.size > 0) {
            startGesture(true);
            return;
        }
        gesture.current = null;
        setDragging(false);
        if (start.pinched || e.type === "pointercancel") return;

        const at = { x: e.clientX, y: e.clientY };
        const dx = at.x - start.at.x;
        const dy = at.y - start.at.y;
        if (distance(at, start.at) <= TAP_DISTANCE) {
            if (e.pointerType === "mouse") {
                toggleByPointer(at);
                return;
            }
            const previous = lastTap.current;
            const isDouble = previous && e.timeStamp - previous.time < DOUBLE_TAP_MS && distance(previous.at, at) < 40;
            lastTap.current = isDouble ? null : { at, time: e.timeStamp };
            if (isDouble) toggleByPointer(at);
        } else if (e.pointerType !== "mouse" && !zoomed && count > 1 && Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
            step(dx < 0 ? 1 : -1);
        }
    };

    // Fotoğrafın dışındaki boşluğa tıklamak kapatır, fotoğrafın kendisi kapatmaz.
    const handleClick = (e: React.MouseEvent) => {
        if (zoomed || zoomedByPointer.current || (e.target as Element).closest("a, button")) return;
        if (measure() && !isOnPhoto({ x: e.clientX, y: e.clientY })) close();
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
                <div className="z-10 bg-background flex items-center gap-3 px-4 py-3 md:px-8 md:py-4">
                    <p aria-live="polite" className="mr-auto text-xs font-semibold tracking-widest">
                        {index + 1} / {count}
                    </p>
                    <button type="button" onClick={() => toggleZoom()} className={buttonClass} aria-label={zoomed ? "Uzaklaştır" : "Yakınlaştır"}>
                        {zoomed ? <ZoomOut size={22} strokeWidth={1.5} /> : <ZoomIn size={22} strokeWidth={1.5} />}
                    </button>
                    <button type="button" onClick={close} className={buttonClass} aria-label="Kapat">
                        <X size={24} strokeWidth={1.5} />
                    </button>
                </div>

                <div
                    ref={stageRef}
                    className={`relative flex-1 min-h-0 mx-4 md:mx-28 touch-none select-none ${zoomed ? (dragging ? "cursor-grabbing" : "cursor-grab") : "cursor-zoom-in"}`}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    <div
                        className={`absolute inset-0 ${dragging ? "" : "transition-transform duration-200 ease-out"}`}
                        style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})` }}
                    >
                        {/* Küçük hâli hemen görünür, büyük hâli yüklenince üstüne gelir */}
                        <img key={`thumb-${index}`} src={photos[index].thumb} alt="" draggable={false} className="absolute inset-0 w-full h-full object-contain" />
                        <img key={`full-${index}`} src={photos[index].full} alt={`${title} - Fotoğraf ${index + 1}`} draggable={false} className="absolute inset-0 w-full h-full object-contain" />
                    </div>
                </div>

                <div className="z-10 bg-background flex items-center justify-center gap-3 px-4 py-4 md:py-6">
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
