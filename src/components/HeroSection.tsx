import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDown, Pause, Phone, Play, Volume2, VolumeX } from 'lucide-react';
import { HOSPITAL_INFO, type MediaAsset } from '../types/hospital';
import { MediaFrame } from './MediaFrame';
import { MedicalEmblem3D } from './MedicalEmblem3D';

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  media?: MediaAsset;
}

export function HeroSection({ media }: HeroSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const bgRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.hero-reveal-line', {
        yPercent: 108,
        opacity: 0,
        duration: 1.05,
        ease: 'power3.out',
        stagger: 0.11,
        clearProps: 'transform,opacity',
      });

      gsap.from('.hero-fade', {
        opacity: 0,
        y: 18,
        duration: 0.9,
        delay: 0.35,
        ease: 'power2.out',
        stagger: 0.1,
        clearProps: 'transform,opacity',
      });

      if (bgRef.current) {
        gsap.to(bgRef.current, {
          scale: 1.16,
          yPercent: 12,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }

      if (contentRef.current) {
        gsap.to(contentRef.current, {
          yPercent: -10,
          opacity: 0.25,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top top',
            end: 'bottom top',
            scrub: true,
          },
        });
      }
    }, section);

    return () => ctx.revert();
  }, []);

  const isDefaultImage = Boolean(media?.isDefault);
  const isVideo = media?.type === 'video';

  return (
    <section
      id="hero"
      ref={sectionRef}
      className="relative flex min-h-[100svh] w-full items-center overflow-hidden bg-[#04070D]"
    >
      {/* Full-screen real building photo / video strictly bound to hero slot */}
      <div
        ref={bgRef}
        className="absolute inset-0 z-0 will-change-transform"
        style={isDefaultImage ? { transform: 'scale(1.12)' } : undefined}
      >
        <MediaFrame
          asset={media}
          alt="Hero / Main Screen"
          emptyTitle="Hero / Main Screen"
          loading="eager"
          objectPosition={isDefaultImage ? '50% 34%' : '50% 50%'}
          className="h-full w-full opacity-100 brightness-100"
        />
      </div>

      {/* Measured dark obsidian + deep navy atmospheric overlay */}
      <div className="pointer-events-none absolute inset-0 z-10 hero-scrim" />
      <div className="pointer-events-none absolute inset-0 z-10 cinema-radial" />

      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-px bg-gradient-to-r from-transparent via-slate-300/20 to-transparent" />

      <div
        ref={contentRef}
        className="relative z-20 mx-auto grid w-full max-w-7xl grid-cols-1 items-center gap-6 px-5 pt-24 pb-24 md:px-10 lg:grid-cols-12 lg:gap-10 lg:pt-28 lg:pb-16"
      >
        <div className="lg:col-span-7 flex flex-col items-start">
          <div className="reveal-mask mb-5">
            <p className="hero-reveal-line text-[11px] sm:text-xs font-medium tracking-[0.22em] text-blue-300 uppercase">
              {HOSPITAL_INFO.address} <span className="mx-2 text-slate-500">|</span> {HOSPITAL_INFO.emergencyLabel}
            </p>
          </div>

          <h1 className="w-full font-display font-medium leading-[0.88] tracking-[0.06em] text-[#F4F7FB]">
            <span className="reveal-mask">
              <span className="hero-reveal-line block text-[clamp(4.75rem,17vw,10.75rem)]">
                {HOSPITAL_INFO.shortName}
              </span>
            </span>
          </h1>

          <div className="reveal-mask mt-3 md:mt-4">
            <p className="hero-reveal-line font-body text-[clamp(0.95rem,2.1vw,1.3rem)] font-medium tracking-[0.28em] text-slate-200 uppercase">
              {HOSPITAL_INFO.subtitle}
            </p>
          </div>

          {media?.label && (
            <div className="reveal-mask mt-4">
              <p className="hero-reveal-line text-xs tracking-[0.06em] text-blue-200/85">
                {media.label}
              </p>
            </div>
          )}

          <div className="hero-fade mt-9 flex flex-wrap items-center gap-4">
            <a
              href="#appointment"
              className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap bg-blue-600 px-7 text-sm font-semibold tracking-[0.03em] text-white transition-colors duration-200 hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:ring-offset-[#04070D]"
            >
              Request Appointment
            </a>
            <a
              href={`tel:+91${HOSPITAL_INFO.primaryPhone}`}
              className="inline-flex min-h-[48px] items-center justify-center gap-2.5 whitespace-nowrap border border-red-500/60 bg-red-600/15 px-6 text-sm font-semibold tracking-[0.02em] text-white transition-colors duration-200 hover:bg-red-600 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-red-400"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Emergency 24x7 Call</span>
            </a>
          </div>
        </div>

        {/* Right side glowing blue 3D medical visual matching reference "After" hero */}
        <div className="relative h-[260px] w-full sm:h-[340px] lg:col-span-5 lg:h-[490px]">
          <MedicalEmblem3D />
        </div>
      </div>

      {isVideo && (
        <div className="absolute right-5 bottom-20 z-30 md:bottom-8 md:right-8">
          <HeroVideoControlOverlay media={media} sectionRef={bgRef} />
        </div>
      )}

      <a
        href="#gate"
        aria-label="Scroll to main gate"
        className="hero-fade absolute bottom-20 left-1/2 z-20 hidden -translate-x-1/2 flex-col items-center gap-2 text-[11px] tracking-[0.22em] text-slate-400 uppercase transition-colors hover:text-white md:bottom-8 md:flex"
      >
        <span>Enter</span>
        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
      </a>
    </section>
  );
}

function HeroVideoControlOverlay({
  media,
  sectionRef,
}: {
  media?: MediaAsset;
  sectionRef: React.RefObject<HTMLDivElement | null>;
}) {
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  if (!media || media.type !== 'video') return null;

  const getVideo = () => sectionRef.current?.querySelector('video') ?? null;

  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        onClick={() => {
          const v = getVideo();
          if (!v) return;
          if (v.paused) {
            v.play().then(() => setPaused(false)).catch(() => {});
          } else {
            v.pause();
            setPaused(true);
          }
        }}
        aria-label={paused ? 'Play hero video' : 'Pause hero video'}
        className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
      >
        {paused ? <Play className="h-4 w-4" aria-hidden="true" /> : <Pause className="h-4 w-4" aria-hidden="true" />}
      </button>
      <button
        type="button"
        onClick={() => {
          const v = getVideo();
          if (!v) return;
          v.muted = !v.muted;
          setMuted(v.muted);
        }}
        aria-label={muted ? 'Unmute hero video' : 'Mute hero video'}
        className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
      >
        {muted ? <VolumeX className="h-4 w-4" aria-hidden="true" /> : <Volume2 className="h-4 w-4" aria-hidden="true" />}
      </button>
    </div>
  );
}
