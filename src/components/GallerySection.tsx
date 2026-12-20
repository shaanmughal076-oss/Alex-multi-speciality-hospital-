import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize,
  Pause,
  Play,
  Share2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  GalleryRoomCategory,
  HospitalMediaManifest,
  MediaAsset,
  SingleMediaSlot,
} from '../types/hospital';

interface GallerySectionProps {
  manifest: HospitalMediaManifest;
}

type TypeFilter = 'all' | 'image' | 'video';
type RoomFilter = 'all' | GalleryRoomCategory;

const ROOM_FILTERS: Array<{ id: RoomFilter; label: string }> = [
  { id: 'all', label: 'All Rooms' },
  { id: 'gate', label: 'Gate' },
  { id: 'reception', label: 'Reception' },
  { id: 'emergency', label: 'Emergency' },
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'lab', label: 'Lab' },
  { id: 'operation', label: 'Operation Room' },
  { id: 'icu', label: 'ICU' },
  { id: 'doctors', label: 'Doctors' },
];

const SLOT_ROOM_MAP: Partial<Record<SingleMediaSlot, GalleryRoomCategory>> = {
  gate: 'gate',
  hero: 'gate',
  room_reception: 'reception',
  room_emergency: 'emergency',
  room_pharmacy: 'pharmacy',
  room_lab: 'lab',
  room_operation: 'operation',
  room_icu: 'icu',
  room_doctor: 'doctors',
  doctor_wahid: 'doctors',
  doctor_mujassim: 'doctors',
};

const PAGE_SIZE = 12;

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function GallerySection({ manifest }: GallerySectionProps) {
  const [typeFilter, setTypeFilter] = useState<TypeFilter>('all');
  const [roomFilter, setRoomFilter] = useState<RoomFilter>('all');
  const [visibleCount, setVisibleCount] = useState<number>(PAGE_SIZE);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Merge Gallery items + every active room/section upload (deduplicated by URL, newest first)
  const allItems = useMemo<MediaAsset[]>(() => {
    const map = new Map<string, MediaAsset>();

    const register = (asset: MediaAsset, fallbackCategory?: GalleryRoomCategory) => {
      if (!asset?.url) return;
      const existing = map.get(asset.url);
      if (existing) {
        if (!existing.roomCategory && (asset.roomCategory || fallbackCategory)) {
          map.set(asset.url, {
            ...existing,
            roomCategory: asset.roomCategory || fallbackCategory,
          });
        }
        return;
      }
      map.set(asset.url, {
        ...asset,
        roomCategory: asset.roomCategory || fallbackCategory,
      });
    };

    for (const item of manifest.gallery) {
      register(item);
    }

    (Object.entries(manifest.slots) as Array<[SingleMediaSlot, MediaAsset | undefined]>).forEach(
      ([slot, asset]) => {
        if (slot === 'logo' || !asset) return;
        register(asset, SLOT_ROOM_MAP[slot]);
      }
    );

    return Array.from(map.values()).sort((a, b) => {
      const ta = a.uploadedAt ? Date.parse(a.uploadedAt) : 0;
      const tb = b.uploadedAt ? Date.parse(b.uploadedAt) : 0;
      if (ta !== tb) return tb - ta;
      return 0;
    });
  }, [manifest]);

  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (roomFilter !== 'all' && item.roomCategory !== roomFilter) return false;
      return true;
    });
  }, [allItems, typeFilter, roomFilter]);

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setSelectedIndex(null);
  }, [typeFilter, roomFilter]);

  // Infinite scroll sentinel
  useEffect(() => {
    const node = sentinelRef.current;
    if (!node || visibleCount >= filteredItems.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisibleCount((prev) => Math.min(filteredItems.length, prev + PAGE_SIZE));
        }
      },
      { rootMargin: '220px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [visibleCount, filteredItems.length]);

  const visibleItems = filteredItems.slice(0, visibleCount);
  const activeItem = selectedIndex !== null ? filteredItems[selectedIndex] : null;

  const handleShare = async (item: MediaAsset) => {
    const fullUrl = new URL(item.url, window.location.origin).toString();
    try {
      if (navigator.share) {
        await navigator.share({
          title: item.label || 'Alex Multi-Speciality Hospital',
          url: fullUrl,
        });
        return;
      }
    } catch {
      // User cancelled share or browser rejected; fall through quietly
    }
    try {
      await navigator.clipboard.writeText(fullUrl);
      setShareNote('Link copied');
      window.setTimeout(() => setShareNote(null), 1800);
    } catch {
      setShareNote('Unable to copy link');
      window.setTimeout(() => setShareNote(null), 1800);
    }
  };

  return (
    <section id="gallery" className="relative bg-[#04070D] py-20 md:py-28">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div className="mx-auto max-w-7xl px-4 md:px-10">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-medium tracking-[0.24em] text-blue-300 uppercase">
              Hospital Gallery
            </p>
            <h2 className="mt-2 font-display text-[clamp(2.35rem,5vw,4.15rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB]">
              Inside Alex Hospital
            </h2>
          </div>
          <p className="text-xs tabular-nums text-slate-400">
            {filteredItems.length} {filteredItems.length === 1 ? 'item' : 'items'}
          </p>
        </div>

        {/* Media type tabs: All, Photos, Videos */}
        <div className="mt-7 flex items-center gap-6 border-b border-slate-300/12">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'image', label: 'Photos' },
              { id: 'video', label: 'Videos' },
            ] as const
          ).map((tab) => {
            const active = typeFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeFilter(tab.id)}
                className={`relative pb-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  active ? 'text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
                {active && (
                  <span className="absolute inset-x-0 bottom-0 h-0.5 bg-blue-400" />
                )}
              </button>
            );
          })}
        </div>

        {/* Room filter tabs (horizontal scroll on mobile) */}
        <div className="mt-4 flex items-center gap-2 overflow-x-auto pb-2 no-scrollbar">
          {ROOM_FILTERS.map((rf) => {
            const active = roomFilter === rf.id;
            return (
              <button
                key={rf.id}
                type="button"
                onClick={() => setRoomFilter(rf.id)}
                className={`min-h-[36px] shrink-0 whitespace-nowrap px-3.5 text-xs font-medium transition-colors border ${
                  active
                    ? 'border-blue-400 bg-blue-600 text-white'
                    : 'border-slate-300/15 bg-transparent text-slate-300 hover:border-slate-300/35 hover:text-white'
                }`}
              >
                {rf.label}
              </button>
            );
          })}
        </div>

        {/* Phone gallery style: 3-column grid of crisp square thumbnails, no dark overlay, no text */}
        {visibleItems.length === 0 ? (
          <div className="mt-8 flex min-h-[200px] items-center justify-center border border-slate-300/12 bg-[#060d1a] px-6 text-center">
            <p className="text-sm text-slate-300">No photos or videos yet.</p>
          </div>
        ) : (
          <>
            <div className="mt-6 grid grid-cols-3 gap-1 sm:gap-1.5">
              {visibleItems.map((item, idx) => (
                <GalleryThumbnail
                  key={`${item.id}-${item.url}`}
                  item={item}
                  onOpen={() => setSelectedIndex(idx)}
                />
              ))}
            </div>

            {visibleCount < filteredItems.length && (
              <div ref={sentinelRef} className="mt-8 flex justify-center">
                <button
                  type="button"
                  onClick={() =>
                    setVisibleCount((prev) => Math.min(filteredItems.length, prev + PAGE_SIZE))
                  }
                  className="inline-flex min-h-[44px] items-center justify-center border border-slate-300/25 px-7 text-xs font-medium tracking-[0.08em] uppercase text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
                >
                  Load More
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Full-screen black background phone gallery viewer */}
      {activeItem && selectedIndex !== null && (
        <PhoneGalleryViewer
          items={filteredItems}
          selectedIndex={selectedIndex}
          onChangeIndex={setSelectedIndex}
          onClose={() => setSelectedIndex(null)}
          onShare={handleShare}
          shareNote={shareNote}
        />
      )}
    </section>
  );
}

function GalleryThumbnail({
  item,
  onOpen,
}: {
  item: MediaAsset;
  onOpen: () => void;
}) {
  const [duration, setDuration] = useState<string | null>(null);

  return (
    <button
      type="button"
      onClick={onOpen}
      aria-label={item.label || (item.type === 'video' ? 'Open video' : 'Open photo')}
      className="group relative aspect-square w-full overflow-hidden bg-[#0a0f1a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
    >
      {item.type === 'video' ? (
        <>
          <video
            src={item.url}
            muted
            playsInline
            preload="metadata"
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 0) {
                setDuration(formatDuration(d));
              }
            }}
            className="h-full w-full object-cover opacity-100 transition-all duration-300 ease-out group-hover:scale-[1.05] group-hover:brightness-[1.08]"
          />
          {/* Centered play button icon like phone gallery */}
          <span className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-black/55 text-white">
              <Play className="h-4 w-4 fill-white ml-0.5" aria-hidden="true" />
            </span>
          </span>
          {/* Real video duration at bottom right */}
          {duration && (
            <span className="pointer-events-none absolute right-1.5 bottom-1.5 bg-black/65 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-white">
              {duration}
            </span>
          )}
        </>
      ) : (
        <img
          src={item.url}
          alt={item.label || 'Alex Hospital'}
          loading="lazy"
          referrerPolicy="no-referrer"
          className="h-full w-full object-cover object-top opacity-100 transition-all duration-300 ease-out group-hover:scale-[1.05] group-hover:brightness-[1.08]"
        />
      )}
    </button>
  );
}

interface PhoneGalleryViewerProps {
  items: MediaAsset[];
  selectedIndex: number;
  onChangeIndex: (idx: number) => void;
  onClose: () => void;
  onShare: (item: MediaAsset) => void;
  shareNote: string | null;
}

function PhoneGalleryViewer({
  items,
  selectedIndex,
  onChangeIndex,
  onClose,
  onShare,
  shareNote,
}: PhoneGalleryViewerProps) {
  const item = items[selectedIndex];
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });

  // Video state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  // Touch swipe & pinch tracking
  const swipeStartX = useRef<number | null>(null);
  const pinchStartDist = useRef<number | null>(null);
  const pinchStartScale = useRef<number>(1);
  const panStart = useRef<{ x: number; y: number; ox: number; oy: number } | null>(null);
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setCurrentTime(0);
    setDuration(0);
    setPlaying(true);
  }, [selectedIndex]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && items.length > 1) {
        onChangeIndex((selectedIndex + 1) % items.length);
      }
      if (e.key === 'ArrowLeft' && items.length > 1) {
        onChangeIndex((selectedIndex - 1 + items.length) % items.length);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedIndex, items.length, onClose, onChangeIndex]);

  const goNext = () => {
    if (items.length <= 1) return;
    onChangeIndex((selectedIndex + 1) % items.length);
  };

  const goPrev = () => {
    if (items.length <= 1) return;
    onChangeIndex((selectedIndex - 1 + items.length) % items.length);
  };

  const getTouchDistance = (t1: React.Touch, t2: React.Touch) =>
    Math.hypot(t2.clientX - t1.clientX, t2.clientY - t1.clientY);

  const handleTouchStart = (e: React.TouchEvent) => {
    if (item.type === 'video') return;
    if (e.touches.length === 2) {
      pinchStartDist.current = getTouchDistance(e.touches[0], e.touches[1]);
      pinchStartScale.current = scale;
      swipeStartX.current = null;
      return;
    }
    if (e.touches.length === 1) {
      const now = Date.now();
      if (now - lastTapRef.current < 280) {
        // Double tap zoom toggle
        if (scale > 1.1) {
          setScale(1);
          setOffset({ x: 0, y: 0 });
        } else {
          setScale(2.2);
        }
        lastTapRef.current = 0;
        return;
      }
      lastTapRef.current = now;

      if (scale > 1.05) {
        panStart.current = {
          x: e.touches[0].clientX,
          y: e.touches[0].clientY,
          ox: offset.x,
          oy: offset.y,
        };
      } else {
        swipeStartX.current = e.touches[0].clientX;
      }
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (item.type === 'video') return;
    if (e.touches.length === 2 && pinchStartDist.current) {
      const dist = getTouchDistance(e.touches[0], e.touches[1]);
      const nextScale = Math.max(
        1,
        Math.min(4, pinchStartScale.current * (dist / pinchStartDist.current))
      );
      setScale(nextScale);
      if (nextScale <= 1.02) setOffset({ x: 0, y: 0 });
      return;
    }
    if (e.touches.length === 1 && panStart.current && scale > 1.05) {
      const dx = e.touches[0].clientX - panStart.current.x;
      const dy = e.touches[0].clientY - panStart.current.y;
      setOffset({ x: panStart.current.ox + dx, y: panStart.current.oy + dy });
    }
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    pinchStartDist.current = null;
    panStart.current = null;

    if (item.type !== 'video' && scale <= 1.05 && swipeStartX.current !== null) {
      const endX = e.changedTouches[0]?.clientX ?? swipeStartX.current;
      const delta = endX - swipeStartX.current;
      swipeStartX.current = null;
      if (delta < -50) goNext();
      if (delta > 50) goPrev();
    } else {
      swipeStartX.current = null;
    }
  };

  const handleDoubleClick = () => {
    if (item.type === 'video') return;
    if (scale > 1.1) {
      setScale(1);
      setOffset({ x: 0, y: 0 });
    } else {
      setScale(2.2);
    }
  };

  const togglePlay = () => {
    const v = videoRef.current;
    if (!v) return;
    if (v.paused) {
      v.play().then(() => setPlaying(true)).catch(() => {});
    } else {
      v.pause();
      setPlaying(false);
    }
  };

  const toggleMute = () => {
    const v = videoRef.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const v = videoRef.current;
    if (!v) return;
    const val = Number(e.target.value);
    v.currentTime = val;
    setCurrentTime(val);
  };

  const handleFullscreen = () => {
    const el = videoRef.current || stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) {
      void document.exitFullscreen?.();
    } else {
      void el.requestFullscreen?.();
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={item.label || 'Gallery viewer'}
      className="fixed inset-0 z-50 flex flex-col bg-black"
    >
      {/* Top bar: counter, Share, Close */}
      <div className="relative z-20 flex items-center justify-between px-4 py-3 sm:px-6">
        <span className="text-xs font-medium tabular-nums text-slate-300">
          {selectedIndex + 1} / {items.length}
        </span>

        <div className="flex items-center gap-2">
          {shareNote && (
            <span className="text-xs text-blue-300 mr-1">{shareNote}</span>
          )}
          <button
            type="button"
            onClick={() => void onShare(item)}
            aria-label="Share"
            className="flex h-10 w-10 items-center justify-center border border-slate-700 bg-black/70 text-white transition-colors hover:border-blue-400"
          >
            <Share2 className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="flex h-10 w-10 items-center justify-center border border-slate-700 bg-black/70 text-white transition-colors hover:border-blue-400"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Main full-brightness media stage */}
      <div
        ref={stageRef}
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onDoubleClick={handleDoubleClick}
        className="relative flex flex-1 items-center justify-center overflow-hidden bg-black touch-none select-none"
      >
        {items.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              aria-label="Previous"
              className="absolute left-2 sm:left-5 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-slate-700/80 bg-black/55 text-white transition-colors hover:border-blue-400"
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={goNext}
              aria-label="Next"
              className="absolute right-2 sm:right-5 top-1/2 z-20 flex h-11 w-11 -translate-y-1/2 items-center justify-center border border-slate-700/80 bg-black/55 text-white transition-colors hover:border-blue-400"
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </>
        )}

        {item.type === 'video' ? (
          <video
            ref={videoRef}
            key={item.url}
            src={item.url}
            autoPlay
            muted={muted}
            loop
            playsInline
            onClick={togglePlay}
            onPlay={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime || 0)}
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <img
            key={item.url}
            src={item.url}
            alt={item.label || 'Alex Hospital'}
            referrerPolicy="no-referrer"
            draggable={false}
            style={{
              transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
              transition: scale === 1 ? 'transform 0.2s ease-out' : 'none',
            }}
            className="max-h-full max-w-full object-contain opacity-100 brightness-100"
          />
        )}
      </div>

      {/* Bottom controls & optional caption (only if admin wrote one) */}
      <div className="relative z-20 bg-black px-4 pb-5 pt-3 sm:px-6">
        {item.type === 'video' && (
          <div className="mx-auto mb-3 flex max-w-3xl items-center gap-3">
            <button
              type="button"
              onClick={togglePlay}
              aria-label={playing ? 'Pause' : 'Play'}
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-700 text-white hover:border-blue-400"
            >
              {playing ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <span className="text-[11px] tabular-nums text-slate-300 w-10 text-right">
              {formatDuration(currentTime)}
            </span>

            <input
              type="range"
              min={0}
              max={duration || 0}
              step={0.1}
              value={Math.min(currentTime, duration || 0)}
              onChange={handleSeek}
              aria-label="Seek video"
              className="h-1 flex-1 cursor-pointer accent-blue-500"
            />

            <span className="text-[11px] tabular-nums text-slate-400 w-10">
              {formatDuration(duration)}
            </span>

            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute' : 'Mute'}
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-700 text-white hover:border-blue-400"
            >
              {muted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              aria-label="Full screen"
              className="flex h-10 w-10 shrink-0 items-center justify-center border border-slate-700 text-white hover:border-blue-400"
            >
              <Maximize className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {item.label && (
          <p className="mx-auto max-w-3xl text-center text-sm text-slate-200">
            {item.label}
          </p>
        )}
      </div>
    </div>
  );
}
