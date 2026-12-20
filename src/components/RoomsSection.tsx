import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowUpRight, MessageCircle, Phone, X } from 'lucide-react';
import {
  HOSPITAL_INFO,
  ROOMS,
  type HospitalMediaManifest,
  type RoomDefinition,
} from '../types/hospital';
import { MediaFrame } from './MediaFrame';

gsap.registerPlugin(ScrollTrigger);

interface RoomsSectionProps {
  manifest: HospitalMediaManifest;
  activeRoom: RoomDefinition | null;
  onOpenRoom: (room: RoomDefinition) => void;
  onCloseRoom: () => void;
}

export function RoomsSection({
  manifest,
  activeRoom,
  onOpenRoom,
  onCloseRoom,
}: RoomsSectionProps) {
  const sectionRef = useRef<HTMLElement | null>(null);

  const visibleRooms = ROOMS.filter((room) => room.showInGrid !== false);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const ctx = gsap.context(() => {
      gsap.from('.room-card-item', {
        y: 34,
        opacity: 0,
        duration: 0.85,
        ease: 'power3.out',
        stagger: 0.08,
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

  useEffect(() => {
    if (!activeRoom) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseRoom();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRoom, onCloseRoom]);

  const activeAsset = activeRoom ? manifest.slots[activeRoom.slot] : undefined;

  return (
    <section
      id="rooms"
      ref={sectionRef}
      className="relative bg-gradient-to-b from-[#04070D] via-[#070f1d] to-[#04070D] py-24 md:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div className="mx-auto max-w-7xl px-5 md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
              Rooms & Facilities
            </p>
            <h2 className="mt-3 font-display text-[clamp(2.35rem,5.2vw,4.35rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB] headline-balance">
              Every Floor. Every Room. Every Care.
            </h2>
          </div>
          <p className="max-w-sm text-sm text-slate-400">
            Tap any room card to open its full-screen scene.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {visibleRooms.map((room, index) => {
            const media = manifest.slots[room.slot];
            return (
              <button
                key={room.id}
                type="button"
                onClick={() => onOpenRoom(room)}
                className="room-card-item group relative flex aspect-[4/3] w-full flex-col justify-end overflow-hidden border border-slate-300/12 bg-[#060d1a] text-left transition-colors duration-300 hover:border-blue-400/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <div className="absolute inset-0 transition-all duration-500 ease-out group-hover:scale-[1.04] group-hover:brightness-[1.06]">
                  {media ? (
                    <MediaFrame
                      asset={media}
                      alt={room.title}
                      className="h-full w-full opacity-100"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center bg-[#060d1a]">
                      <span className="font-display text-3xl font-medium tracking-[0.03em] text-slate-200/90 px-6 text-center">
                        {room.title}
                      </span>
                    </div>
                  )}
                </div>

                {media && (
                  <div
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-[36%]"
                    style={{
                      background:
                        'linear-gradient(180deg, rgba(4,7,13,0) 0%, rgba(4,7,13,0.72) 100%)',
                    }}
                  />
                )}

                <div className="relative z-10 flex items-end justify-between gap-4 p-6">
                  <div>
                    <p className="text-[11px] font-medium tracking-[0.2em] text-blue-300/90 uppercase tabular-nums">
                      0{index + 1} · {room.floor}
                    </p>
                    {media && (
                      <h3 className="mt-1.5 font-display text-3xl font-medium text-white">
                        {room.title}
                      </h3>
                    )}
                    {media?.label && (
                      <p className="mt-1 text-xs text-slate-200/85">{media.label}</p>
                    )}
                  </div>
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-300/20 bg-[#04070D]/60 text-slate-200 transition-colors group-hover:border-blue-400 group-hover:text-white">
                    <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Full-screen room scene modal with Call & WhatsApp buttons */}
      {activeRoom && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeRoom.title}
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[#04070D]"
        >
          <div className="absolute inset-0">
            {activeAsset ? (
              <MediaFrame
                asset={activeAsset}
                alt={activeRoom.title}
                showVideoControls={activeAsset.type === 'video'}
                controlsPosition="bottom-right"
                className="h-full w-full"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-[#060d1a]">
                <span className="font-display text-[clamp(2.8rem,7vw,5.5rem)] font-medium tracking-[0.03em] text-slate-200/90 px-6 text-center">
                  {activeRoom.title}
                </span>
              </div>
            )}
            {activeAsset && (
              <div
                className="pointer-events-none absolute inset-x-0 bottom-0 h-[34%]"
                style={{
                  background:
                    'linear-gradient(180deg, rgba(4,7,13,0) 0%, rgba(4,7,13,0.78) 100%)',
                }}
              />
            )}
          </div>

          <div className="relative z-10 flex items-center justify-between px-5 pt-5 md:px-10 md:pt-8">
            <span className="text-xs font-medium tracking-[0.24em] text-blue-300 uppercase">
              {activeRoom.floor} · {HOSPITAL_INFO.shortName}
            </span>
            <button
              type="button"
              onClick={onCloseRoom}
              aria-label="Close room scene"
              className="flex h-11 w-11 items-center justify-center border border-slate-300/25 bg-[#04070D]/70 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-12 md:px-10 md:pb-16 pr-28">
            <h3 className="font-display text-[clamp(2.8rem,8vw,5.5rem)] font-medium leading-[0.95] text-white">
              {activeRoom.title}
            </h3>
            {activeAsset?.label && (
              <p className="mt-2 max-w-lg text-sm text-slate-200/90">
                {activeAsset.label}
              </p>
            )}
            <p className="mt-2 max-w-lg text-xs text-slate-300/80">
              {HOSPITAL_INFO.fullName}, {HOSPITAL_INFO.address}.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href={`tel:+91${HOSPITAL_INFO.primaryPhone}`}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap bg-blue-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
              >
                <Phone className="h-4 w-4" aria-hidden="true" />
                <span>Call</span>
              </a>
              <a
                href={`https://wa.me/91${HOSPITAL_INFO.secondaryPhone}?text=${encodeURIComponent(
                  `Hello, I have an inquiry regarding ${activeRoom.title} at Alex Multi-Speciality Hospital.`
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[46px] items-center justify-center gap-2 whitespace-nowrap border border-slate-300/30 bg-[#04070D]/60 px-6 text-sm font-medium text-white backdrop-blur-sm transition-colors hover:border-blue-400"
              >
                <MessageCircle className="h-4 w-4 text-blue-300" aria-hidden="true" />
                <span>WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
