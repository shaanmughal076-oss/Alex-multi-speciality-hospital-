import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import type { HospitalMediaManifest, MediaAsset } from '../types/hospital';
import { MediaFrame } from './MediaFrame';

gsap.registerPlugin(ScrollTrigger);

interface WalkThroughSectionProps {
  manifest: HospitalMediaManifest;
}

export function WalkThroughSection({ manifest }: WalkThroughSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.walk-card', {
        y: 36,
        opacity: 0,
        duration: 0.85,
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

  const roomAsset: MediaAsset | undefined =
    manifest.slots.room_reception ||
    manifest.slots.room_emergency ||
    manifest.slots.room_operation ||
    manifest.slots.room_icu ||
    manifest.slots.room_lab ||
    manifest.slots.room_pharmacy ||
    manifest.slots.room_doctor;

  const cards = [
    {
      index: '01',
      title: 'Enter The Gate',
      href: '#gate',
      asset: manifest.slots.gate,
      objectPosition: manifest.slots.gate?.isDefault ? '50% 40%' : '50% 50%',
    },
    {
      index: '02',
      title: 'Meet The Doctor',
      href: '#doctors',
      asset: manifest.slots.doctor_mujassim || manifest.slots.doctor_wahid,
      objectPosition: '50% 18%',
    },
    {
      index: '03',
      title: 'Choose Your Room',
      href: '#rooms',
      asset: roomAsset,
      objectPosition: '50% 50%',
    },
  ];

  return (
    <section
      id="walkthrough"
      ref={sectionRef}
      className="relative bg-gradient-to-b from-[#04070D] via-[#070f1d] to-[#04070D] py-24 md:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
            Patient Journey
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.4rem,5.2vw,4.35rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB] headline-balance">
            Walk Through Alex Hospital
          </h2>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
          {cards.map((card) => (
            <a
              key={card.title}
              href={card.href}
              className="walk-card group relative flex aspect-[4/5] w-full flex-col justify-end overflow-hidden border border-slate-300/12 bg-[#060d1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <div className="absolute inset-0 transition-all duration-500 ease-out group-hover:scale-[1.04] group-hover:brightness-[1.06]">
                {card.asset ? (
                  <MediaFrame
                    asset={card.asset}
                    alt={card.title}
                    objectPosition={card.objectPosition}
                    className="h-full w-full opacity-100"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[#060d1a]">
                    <span className="font-display text-3xl font-medium text-slate-200/85 text-center px-6">
                      {card.title}
                    </span>
                  </div>
                )}
              </div>

              {card.asset && (
                <div
                  className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
                  style={{
                    background:
                      'linear-gradient(180deg, rgba(4,7,13,0) 0%, rgba(4,7,13,0.74) 100%)',
                  }}
                />
              )}

              <div className="relative z-10 flex items-end justify-between gap-4 p-6 md:p-7">
                <div>
                  <p className="text-[11px] font-medium tracking-[0.22em] text-blue-300 uppercase tabular-nums">
                    {card.index}
                  </p>
                  {card.asset && (
                    <h3 className="mt-1.5 font-display text-3xl font-medium text-white">
                      {card.title}
                    </h3>
                  )}
                </div>
                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-300/20 bg-[#04070D]/60 text-slate-200 transition-colors group-hover:border-blue-400 group-hover:text-white">
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
