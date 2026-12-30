"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

const RETRY_MS = 1000;

interface HeroVideoProps {
    src: string;
    /** Videonun ilk karesi. Bilinmiyorsa video başlayana kadar koyu zemin görünür. */
    firstFrame?: string;
}

/**
 * Video gerçekten oynamaya başlayana kadar üzerini ilk kareyle örter.
 * Örtü, otomatik oynatma engellendiğinde (ör. iOS Düşük Güç Modu) tarayıcının
 * çizdiği play butonunu da gizler.
 */
export function HeroVideo({ src, firstFrame }: HeroVideoProps) {
    const videoRef = useRef<HTMLVideoElement>(null);
    const [playing, setPlaying] = useState(false);

    useEffect(() => {
        const video = videoRef.current;
        if (!video) return;

        const show = () => setPlaying(true);
        const cover = () => setPlaying(false);
        // Odak veya görünürlük koşulu bilerek yok: tarayıcı izin verdiği anda oynamalı.
        const tryPlay = () => {
            if (!video.paused) return;
            video.muted = true;
            video.play().catch(() => {});
        };

        video.addEventListener("playing", show);
        video.addEventListener("pause", cover);
        video.addEventListener("canplay", tryPlay);
        document.addEventListener("visibilitychange", tryPlay);
        document.addEventListener("touchend", tryPlay, { passive: true });
        document.addEventListener("click", tryPlay);
        window.addEventListener("focus", tryPlay);
        window.addEventListener("pageshow", tryPlay);
        // Tarayıcı oynatmayı reddederse veya sonradan duraklatırsa haber veren bir
        // "artık oynatabilirsin" olayı yok; bu yüzden durduğu sürece yeniden denenir.
        const retry = window.setInterval(tryPlay, RETRY_MS);

        // Video, React hazır olmadan önce başlamışsa "playing" olayı kaçmıştır.
        if (!video.paused && video.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA) show();
        else tryPlay();

        return () => {
            window.clearInterval(retry);
            video.removeEventListener("playing", show);
            video.removeEventListener("pause", cover);
            video.removeEventListener("canplay", tryPlay);
            document.removeEventListener("visibilitychange", tryPlay);
            document.removeEventListener("touchend", tryPlay);
            document.removeEventListener("click", tryPlay);
            window.removeEventListener("focus", tryPlay);
            window.removeEventListener("pageshow", tryPlay);
        };
    }, [src]);

    return (
        <>
            <video
                key={src}
                ref={videoRef}
                autoPlay
                loop
                muted
                playsInline
                preload="auto"
                poster={firstFrame}
                aria-hidden="true"
                tabIndex={-1}
                className="absolute inset-0 w-full h-full object-cover"
            >
                <source src={src} type="video/mp4" />
            </video>
            <div
                data-hero-cover
                aria-hidden="true"
                className={`absolute inset-0 bg-neutral-900 ${playing ? "invisible" : ""}`}
            >
                {firstFrame && (
                    <Image src={firstFrame} fill preload unoptimized sizes="100vw" className="object-cover" alt="" />
                )}
            </div>
        </>
    );
}
