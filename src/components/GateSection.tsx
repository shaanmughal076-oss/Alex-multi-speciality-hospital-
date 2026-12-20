import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { MediaAsset } from '../types/hospital';
import { MediaFrame } from './MediaFrame';

gsap.registerPlugin(ScrollTrigger);

interface GateSectionProps {
  media?: MediaAsset;
}

export function GateSection({ media }: GateSectionProps) {
  const containerRef = useRef<HTMLElement | null>(null);
  const leftDoorRef = useRef<HTMLDivElement | null>(null);
  const rightDoorRef = useRef<HTMLDivElement | null>(null);
  const emblemRef = useRef<HTMLDivElement | null>(null);
  const insideRef = useRef<HTMLDivElement | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: container,
          start: 'top top',
          end: '+=125%',
          pin: true,
          scrub: 0.9,
          anticipatePin: 1,
        },
      });

      tl.to(
        emblemRef.current,
        { opacity: 0, scale: 1.24, duration: 0.35, ease: 'power2.out' },
        0
      )
        .to(
          leftDoorRef.current,
          { xPercent: -102, duration: 1, ease: 'power2.inOut' },
          0.08
        )
        .to(
          rightDoorRef.current,
          { xPercent: 102, duration: 1, ease: 'power2.inOut' },
          0.08
        )
        .fromTo(
          insideRef.current,
          { scale: 1.0 },
          { scale: 1.12, duration: 1.15, ease: 'power1.inOut' },
          0.05
        )
        .fromTo(
          captionRef.current,
          { opacity: 0, y: 26 },
          { opacity: 1, y: 0, duration: 0.45, ease: 'power2.out' },
          0.58
        );
    }, container);

    return () => ctx.revert();
  }, []);

  const isDefaultImage = Boolean(media?.isDefault);
  const isVideo = media?.type === 'video';

  return (
    <section
      id="gate"
      ref={containerRef}
      className="relative h-[100svh] w-full overflow-hidden bg-[#04070D]"
    >
      {/* Full-screen building / gate upload strictly from gate slot */}
      <div ref={insideRef} className="absolute inset-0 z-0 will-change-transform">
        <MediaFrame
          asset={media}
          alt="Main Gate / Building"
          emptyTitle="Main Gate / Building"
          objectPosition={isDefaultImage ? '50% 42%' : '50% 50%'}
          className="h-full w-full"
        />
        {media && (
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[38%]"
            style={{
              background:
                'linear-gradient(180deg, rgba(4,7,13,0) 0%, rgba(4,7,13,0.68) 100%)',
            }}
          />
        )}
      </div>

      {/* Title ALEX over building + exact real facade landmark text */}
      <div
        ref={captionRef}
        className="pointer-events-none absolute inset-x-0 bottom-24 z-10 flex flex-col items-center px-6 text-center md:bottom-16"
      >
        <p className="text-[11px] font-medium tracking-[0.28em] text-blue-300 uppercase">
          Main Gate · Building
        </p>
        <h2 className="mt-2 font-display text-[clamp(3.2rem,9vw,6.75rem)] font-medium leading-[0.94] tracking-[0.14em] text-white">
          ALEX
        </h2>
        <p className="mt-4 max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-200/90">
          Cream tiles on left · Blue glass on right · Green SPECIALITY HOSPITAL · Red EMERGENCY 24x7 · Vertical PHARMACY board
        </p>
        {media?.label && (
          <p className="mt-2 text-xs text-blue-200/85">{media.label}</p>
        )}
      </div>

      {isVideo && (
        <div className="absolute right-5 bottom-24 z-10 flex items-center gap-2 md:right-10 md:bottom-10">
          <button
            type="button"
            onClick={() => {
              const v = insideRef.current?.querySelector('video');
              if (!v) return;
              if (v.paused) {
                v.play().then(() => setPaused(false)).catch(() => {});
              } else {
                v.pause();
                setPaused(true);
              }
            }}
            aria-label={paused ? 'Play video' : 'Pause video'}
            className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
          >
            {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
          </button>
          <button
            type="button"
            onClick={() => {
              const v = insideRef.current?.querySelector('video');
              if (!v) return;
              v.muted = !v.muted;
              setMuted(v.muted);
            }}
            aria-label={muted ? 'Unmute video' : 'Mute video'}
            className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
          >
            {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      )}

      {/* Left obsidian-navy architectural gate panel */}
      <div
        ref={leftDoorRef}
        className="absolute inset-y-0 left-0 z-20 w-1/2 overflow-hidden bg-gradient-to-r from-[#04070D] via-[#070f1d] to-[#0b1629] will-change-transform"
        aria-hidden="true"
      >
        <div className="absolute inset-y-0 right-0 w-px bg-gradient-to-b from-transparent via-blue-400/55 to-transparent" />
        <div className="absolute inset-y-0 right-6 w-px bg-slate-300/10" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(circle at 96% 50%, rgba(59, 130, 246, 0.22), transparent 52%)',
          }}
        />
        <div className="absolute top-1/2 right-10 hidden -translate-y-1/2 md:block">
          <div className="h-24 w-0.5 bg-gradient-to-b from-transparent via-blue-300/60 to-transparent" />
        </div>
      </div>

      {/* Right obsidian-navy architectural gate panel */}
      <div
        ref={rightDoorRef}
        className="absolute inset-y-0 right-0 z-20 w-1/2 overflow-hidden bg-gradient-to-l from-[#04070D] via-[#070f1d] to-[#0b1629] will-change-transform"
        aria-hidden="true"
      >
        <div className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-blue-400/55 to-transparent" />
        <div className="absolute inset-y-0 left-6 w-px bg-slate-300/10" />
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background:
              'radial-gradient(circle at 4% 50%, rgba(59, 130, 246, 0.22), transparent 52%)',
          }}
        />
        <div className="absolute top-1/2 left-10 hidden -translate-y-1/2 md:block">
          <div className="h-24 w-0.5 bg-gradient-to-b from-transparent via-blue-300/60 to-transparent" />
        </div>
      </div>

      {/* Center seam crest dissolving as the doors open */}
      <div
        ref={emblemRef}
        className="pointer-events-none absolute inset-0 z-30 flex flex-col items-center justify-center px-6 text-center"
      >
        <span className="text-[11px] font-medium tracking-[0.28em] text-blue-300/90 uppercase">
          Main Gate / Building
        </span>
        <span className="mt-3 font-display text-[clamp(2.8rem,7vw,5.25rem)] font-medium tracking-[0.2em] text-white">
          ALEX
        </span>
        <span className="mt-3 h-px w-16 bg-blue-400/60" aria-hidden="true" />
        <span className="mt-4 text-xs tracking-[0.18em] text-slate-300/80 uppercase">
          Scroll to Enter
        </span>
      </div>
    </section>
  );
}
