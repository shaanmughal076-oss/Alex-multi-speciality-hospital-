import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight } from 'lucide-react';
import { FLOORS, ROOMS, type FloorDefinition, type RoomDefinition } from '../types/hospital';

gsap.registerPlugin(ScrollTrigger);

interface FloorsSectionProps {
  onOpenRoom: (room: RoomDefinition) => void;
}

const REAL_HOSPITAL_FACTS = [
  { value: '24x7', label: 'Emergency' },
  { value: '2', label: 'Doctors' },
  { value: '3', label: 'Floors' },
  { value: '6', label: 'Rooms' },
];

export function FloorsSection({ onOpenRoom }: FloorsSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeFloor, setActiveFloor] = useState<FloorDefinition['code']>('G');

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const ctx = gsap.context(() => {
      if (!prefersReduced) {
        gsap.from('.floor-row', {
          y: 28,
          opacity: 0,
          duration: 0.8,
          ease: 'power3.out',
          stagger: 0.12,
          clearProps: 'transform,opacity',
          scrollTrigger: {
            trigger: section,
            start: 'top 78%',
            once: true,
          },
        });
      }

      FLOORS.forEach((floor) => {
        const el = section.querySelector(`[data-floor-code="${floor.code}"]`);
        if (!el) return;
        ScrollTrigger.create({
          trigger: el,
          start: 'top 58%',
          end: 'bottom 42%',
          onEnter: () => setActiveFloor(floor.code),
          onEnterBack: () => setActiveFloor(floor.code),
        });
      });
    }, section);

    return () => ctx.revert();
  }, []);

  const handleSpaceClick = (targetRoomId?: string, targetSection?: string) => {
    if (targetRoomId) {
      const match = ROOMS.find((r) => r.id === targetRoomId);
      if (match) onOpenRoom(match);
      return;
    }
    if (targetSection) {
      const el = document.querySelector(targetSection);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const scrollToFloor = (code: FloorDefinition['code']) => {
    const el = sectionRef.current?.querySelector(`[data-floor-code="${code}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  return (
    <section
      id="floors"
      ref={sectionRef}
      className="relative bg-[#04070D] py-24 md:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
            Floor Guide
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.4rem,5.2vw,4.35rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB] headline-balance">
            From Gate To Recovery
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Side floor guide G / 1 / 2 highlighting on scroll */}
          <aside
            aria-label="Floor selector"
            className="hidden lg:col-span-2 lg:flex lg:flex-col lg:items-start"
          >
            <div className="sticky top-28 flex flex-col items-center gap-3 border border-slate-300/12 bg-[#071020]/70 p-2">
              {FLOORS.map((floor) => {
                const isActive = activeFloor === floor.code;
                return (
                  <button
                    key={floor.code}
                    type="button"
                    onClick={() => scrollToFloor(floor.code)}
                    aria-label={floor.label}
                    className={`flex h-12 w-12 items-center justify-center font-display text-xl font-medium transition-colors duration-200 ${
                      isActive
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-400 hover:bg-slate-800/70 hover:text-white'
                    }`}
                  >
                    {floor.code}
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Mobile compact G / 1 / 2 selector strip */}
          <div className="flex items-center gap-2 lg:hidden">
            {FLOORS.map((floor) => {
              const isActive = activeFloor === floor.code;
              return (
                <button
                  key={floor.code}
                  type="button"
                  onClick={() => scrollToFloor(floor.code)}
                  className={`flex h-10 min-w-[44px] items-center justify-center border px-3 text-xs font-medium tracking-[0.08em] transition-colors ${
                    isActive
                      ? 'border-blue-400 bg-blue-600 text-white'
                      : 'border-slate-300/15 text-slate-300'
                  }`}
                >
                  {floor.code} · {floor.label.split(' ')[0]}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-10 divide-y divide-slate-300/12 border-t border-b border-slate-300/12">
            {FLOORS.map((floor) => {
              const isActive = activeFloor === floor.code;
              return (
                <div
                  key={floor.id}
                  data-floor-code={floor.code}
                  className={`floor-row grid grid-cols-1 gap-6 py-9 md:grid-cols-12 md:items-center md:py-12 transition-colors duration-300 ${
                    isActive ? 'opacity-100' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <div className="md:col-span-4 flex items-baseline gap-4">
                    <span
                      className={`font-display text-3xl md:text-4xl font-medium tabular-nums transition-colors ${
                        isActive ? 'text-blue-400' : 'text-slate-500'
                      }`}
                    >
                      {floor.levelNumber}
                    </span>
                    <h3 className="font-display text-3xl md:text-4xl font-medium text-white">
                      {floor.label}
                    </h3>
                  </div>

                  <div className="md:col-span-8 flex flex-wrap gap-3 md:justify-end">
                    {floor.spaces.map((space) => (
                      <button
                        key={space.name}
                        type="button"
                        onClick={() =>
                          handleSpaceClick(space.targetRoomId, space.targetSection)
                        }
                        className="group inline-flex min-h-[46px] items-center gap-2.5 border border-slate-300/15 bg-[#081121]/70 px-4 py-2 text-left transition-colors duration-200 hover:border-blue-400/60 hover:bg-[#0b182e] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
                      >
                        <span className="text-sm font-medium text-slate-100 whitespace-nowrap">
                          {space.name}
                        </span>
                        {space.detail && (
                          <>
                            <span aria-hidden="true" className="text-slate-600">·</span>
                            <span className="text-xs text-slate-400 whitespace-nowrap">
                              {space.detail}
                            </span>
                          </>
                        )}
                        <ArrowUpRight
                          className="h-3.5 w-3.5 shrink-0 text-slate-400 transition-colors group-hover:text-blue-300"
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Real hospital structural summary row (matching reference dark metric band) */}
        <div className="mt-20 grid grid-cols-2 gap-px border border-slate-300/12 bg-slate-300/12 md:grid-cols-4">
          {REAL_HOSPITAL_FACTS.map((fact) => (
            <div
              key={fact.label}
              className="flex flex-col items-center justify-center bg-[#060d1a] px-6 py-10 text-center"
            >
              <span className="font-display text-[clamp(2.5rem,5vw,4rem)] font-medium leading-none tabular-nums text-white">
                {fact.value}
              </span>
              <span className="mt-3 text-xs font-medium tracking-[0.2em] text-blue-300 uppercase">
                {fact.label}
              </span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
