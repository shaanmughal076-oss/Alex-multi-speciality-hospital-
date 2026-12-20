import { useEffect, useRef, useState } from 'react';
import { Pause, Play, Volume2, VolumeX } from 'lucide-react';
import type { MediaAsset } from '../types/hospital';

interface MediaFrameProps {
  asset?: MediaAsset;
  alt: string;
  emptyTitle?: string;
  className?: string;
  objectPosition?: string;
  loading?: 'eager' | 'lazy';
  showVideoControls?: boolean;
  controlsPosition?: 'bottom-right' | 'top-right';
  nativeControls?: boolean;
}

export function MediaFrame({
  asset,
  alt,
  emptyTitle,
  className = '',
  objectPosition = 'center center',
  loading = 'lazy',
  showVideoControls = false,
  controlsPosition = 'bottom-right',
  nativeControls = false,
}: MediaFrameProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const src = asset?.url;

  useEffect(() => {
    if (asset?.type !== 'video') return;
    setIsPlaying(true);
    setIsMuted(true);
    const el = videoRef.current;
    if (el) {
      el.muted = true;
      el.play().catch(() => {
        setIsPlaying(false);
      });
    }
  }, [src, asset?.type]);

  if (!src || failedUrl === src) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-[#060d1a] ${className}`}
        role="region"
        aria-label={emptyTitle || alt}
      >
        {emptyTitle ? (
          <span className="font-display text-2xl sm:text-3xl font-medium tracking-[0.04em] text-slate-300/80 text-center px-6">
            {emptyTitle}
          </span>
        ) : null}
      </div>
    );
  }

  if (asset.type === 'video') {
    const togglePlay = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const el = videoRef.current;
      if (!el) return;
      if (el.paused) {
        el.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
      } else {
        el.pause();
        setIsPlaying(false);
      }
    };

    const toggleMute = (e: React.MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const el = videoRef.current;
      if (!el) return;
      const next = !el.muted;
      el.muted = next;
      setIsMuted(next);
    };

    const posClasses =
      controlsPosition === 'top-right'
        ? 'top-5 right-5'
        : 'bottom-5 right-5';

    return (
      <div className={`relative h-full w-full overflow-hidden ${className}`}>
        <video
          ref={videoRef}
          key={src}
          src={src}
          autoPlay
          muted={isMuted}
          loop
          playsInline
          controls={nativeControls}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => setFailedUrl(src)}
          className="h-full w-full object-cover"
          style={{ objectPosition }}
          aria-label={alt}
        />

        {showVideoControls && !nativeControls && (
          <div
            className={`absolute ${posClasses} z-30 flex items-center gap-2`}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause video' : 'Play video'}
              className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
            >
              {isPlaying ? (
                <Pause className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={isMuted ? 'Unmute video' : 'Mute video'}
              className="flex h-10 w-10 items-center justify-center border border-slate-200/30 bg-[#04070D]/75 text-white backdrop-blur-sm transition-colors hover:border-blue-400"
            >
              {isMuted ? (
                <VolumeX className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        )}
      </div>
    );
  }

  return (
    <img
      key={src}
      src={src}
      alt={alt}
      loading={loading}
      referrerPolicy="no-referrer"
      onError={() => setFailedUrl(src)}
      className={`h-full w-full object-cover ${className}`}
      style={{ objectPosition }}
    />
  );
}
