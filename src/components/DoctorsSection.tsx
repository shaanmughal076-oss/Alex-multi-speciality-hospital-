import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Pause,
  Phone,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { DOCTORS, type DoctorProfile, type HospitalMediaManifest } from '../types/hospital';
import { MediaFrame } from './MediaFrame';

gsap.registerPlugin(ScrollTrigger);

interface DoctorsSectionProps {
  manifest: HospitalMediaManifest;
  onSelectForAppointment: (doctorId: DoctorProfile['id']) => void;
}

export function DoctorsSection({
  manifest,
  onSelectForAppointment,
}: DoctorsSectionProps) {
  // Dr. Wahid is shown first with his real uploaded portrait
  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const sectionRef = useRef<HTMLElement | null>(null);
  const activeCardRef = useRef<HTMLDivElement | null>(null);
  const pointerStartX = useRef<number | null>(null);

  const activeDoctor = DOCTORS[activeIndex];
  const secondaryIndex = activeIndex === 0 ? 1 : 0;
  const secondaryDoctor = DOCTORS[secondaryIndex];

  const switchDoctor = (nextIdx: number) => {
    if (nextIdx === activeIndex) return;
    setActiveIndex(nextIdx);
    setPaused(false);
    setMuted(true);
  };

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !activeCardRef.current) return;

    gsap.fromTo(
      activeCardRef.current,
      { opacity: 0.72, scale: 0.97, y: 10 },
      { opacity: 1, scale: 1, y: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform' }
    );
  }, [activeIndex]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.doc-heading-reveal', {
        y: 28,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.1,
        clearProps: 'transform,opacity',
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          once: true,
        },
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const handlePointerDown = (e: React.PointerEvent) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    if (pointerStartX.current === null) return;
    const delta = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(delta) > 48) {
      switchDoctor(secondaryIndex);
    }
  };

  const activeAsset = manifest.slots[activeDoctor.slot];
  const secondaryAsset = manifest.slots[secondaryDoctor.slot];

  return (
    <section
      id="doctors"
      ref={sectionRef}
      className="relative overflow-hidden bg-gradient-to-b from-[#04070D] via-[#070f1f] to-[#04070D] py-24 md:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 58% at 44% 55%, rgba(37, 99, 235, 0.14), transparent 70%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-5 md:px-10">
        <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="doc-heading-reveal text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
              Medical Team
            </p>
            <h2 className="doc-heading-reveal mt-3 font-display text-[clamp(2.5rem,5.5vw,4.5rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB] headline-balance">
              Choose Your Doctor
            </h2>
          </div>

          <div className="doc-heading-reveal flex items-center gap-3">
            <button
              type="button"
              onClick={() => switchDoctor(secondaryIndex)}
              aria-label="Previous doctor"
              className="flex h-11 w-11 items-center justify-center border border-slate-300/20 text-slate-200 transition-colors hover:border-blue-400 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => switchDoctor(secondaryIndex)}
              aria-label="Next doctor"
              className="flex h-11 w-11 items-center justify-center border border-slate-300/20 text-slate-200 transition-colors hover:border-blue-400 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="mt-8 flex items-center gap-6 border-b border-slate-300/12">
          {DOCTORS.map((doc, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={doc.id}
                type="button"
                onClick={() => switchDoctor(idx)}
                className={`relative pb-3.5 text-sm font-medium tracking-[0.03em] whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400 ${
                  isActive ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{doc.name}</span>
                {isActive && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-400" />
                )}
              </button>
            );
          })}
        </div>

        <div
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          className="mt-10 grid grid-cols-1 items-start gap-6 lg:grid-cols-12 lg:gap-8 select-none touch-pan-y"
        >
          {/* Active doctor card: full original brightness, face uncropped, info & buttons cleanly BELOW photo */}
          <div
            ref={activeCardRef}
            className="group lg:col-span-8 flex flex-col overflow-hidden border border-slate-300/15 bg-[#060d1a]"
          >
            {/* Full-height uncropped, full-brightness doctor portrait */}
            <div className="relative h-[500px] sm:h-[580px] lg:h-[620px] w-full overflow-hidden bg-[#060d1a]">
              {activeAsset ? (
                activeAsset.type === 'video' ? (
                  <MediaFrame
                    asset={activeAsset}
                    alt={`${activeDoctor.name} — ${activeDoctor.role}`}
                    objectPosition="center top"
                    className="h-full w-full transition-transform duration-500 ease-out group-hover:scale-[1.03] group-hover:brightness-[1.05]"
                  />
                ) : (
                  <img
                    src={activeAsset.url}
                    alt={`${activeDoctor.name} — ${activeDoctor.role}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-contain object-top transition-transform duration-500 ease-out group-hover:scale-[1.03] group-hover:brightness-[1.06]"
                  />
                )
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#060d1a]">
                  <span className="font-display text-4xl font-medium text-slate-300/85">
                    {activeDoctor.name}
                  </span>
                </div>
              )}

              {activeAsset?.type === 'video' && (
                <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const v = activeCardRef.current?.querySelector('video');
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
                      const v = activeCardRef.current?.querySelector('video');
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
            </div>

            {/* Clean details & Call / WhatsApp / Appointment buttons BELOW the photo */}
            <div className="border-t border-slate-300/12 bg-[#071020] p-6 sm:p-8">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-medium tracking-[0.22em] text-blue-300 uppercase">
                    {activeDoctor.qualification
                      ? `${activeDoctor.qualification} · ${activeDoctor.role}`
                      : activeDoctor.role}
                  </p>
                  <h3 className="mt-1.5 font-display text-[clamp(2.2rem,4vw,3.5rem)] font-medium leading-[1.02] text-white">
                    {activeDoctor.name}
                  </h3>
                  {activeAsset?.label && (
                    <p className="mt-1.5 text-xs text-slate-300">{activeAsset.label}</p>
                  )}
                </div>

                <div className="text-sm text-slate-300 sm:text-right">
                  <p>{activeDoctor.floor}</p>
                  <p className="mt-0.5 font-medium tabular-nums text-white">
                    {activeDoctor.displayPhone}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <a
                  href={activeDoctor.phoneHref}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Call</span>
                </a>
                <a
                  href={`${activeDoctor.whatsappHref}?text=${encodeURIComponent(
                    `Hello ${activeDoctor.name}, I would like to connect with Alex Multi-Speciality Hospital.`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap border border-slate-200/30 bg-[#04070D]/60 px-6 text-sm font-medium text-white transition-colors hover:border-blue-400 hover:bg-[#081121] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
                >
                  <MessageCircle className="h-4 w-4 text-blue-300" aria-hidden="true" />
                  <span>WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => onSelectForAppointment(activeDoctor.id)}
                  className="inline-flex min-h-[46px] items-center justify-center whitespace-nowrap border border-slate-300/20 px-5 text-sm font-medium text-blue-200 transition-colors hover:border-blue-400 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
                >
                  Request Appointment
                </button>
              </div>
            </div>
          </div>

          {/* Secondary doctor preview card: softly blurred on side, tap to bring into center */}
          <button
            type="button"
            onClick={() => switchDoctor(secondaryIndex)}
            aria-label={`Switch to ${secondaryDoctor.name}`}
            className="group relative lg:col-span-4 flex flex-col overflow-hidden border border-slate-300/12 bg-[#060d1a] text-left transition-colors duration-300 hover:border-blue-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <div className="relative h-[300px] lg:h-[460px] w-full overflow-hidden bg-[#060d1a]">
              {secondaryAsset ? (
                <div className="h-full w-full blur-[3px] transition-all duration-500 group-hover:scale-[1.04] group-hover:blur-0 group-hover:brightness-[1.06]">
                  <img
                    src={secondaryAsset.url}
                    alt={secondaryDoctor.name}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover object-top"
                  />
                </div>
              ) : (
                <div className="flex h-full w-full items-center justify-center">
                  <span className="font-display text-3xl text-slate-300/80">
                    {secondaryDoctor.name}
                  </span>
                </div>
              )}
            </div>

            <div className="border-t border-slate-300/12 bg-[#071020] p-6">
              <p className="text-[11px] font-medium tracking-[0.18em] text-blue-300 uppercase">
                {secondaryDoctor.qualification
                  ? `${secondaryDoctor.qualification} · ${secondaryDoctor.role}`
                  : secondaryDoctor.role}
              </p>
              <h3 className="mt-1 font-display text-3xl font-medium text-white">
                {secondaryDoctor.name}
              </h3>
              <p className="mt-1.5 text-sm tabular-nums text-slate-300">
                {secondaryDoctor.displayPhone}
              </p>
            </div>
          </button>
        </div>

        <p className="mt-5 text-xs text-slate-400">
          Swipe or tap the side portrait to switch between Dr. Wahid and Dr. Mujassim.
        </p>
      </div>
    </section>
  );
}
