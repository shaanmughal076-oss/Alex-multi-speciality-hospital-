import type { MediaAsset } from '../types/hospital';

interface BrandLogoProps {
  logo?: MediaAsset;
  compact?: boolean;
}

export function BrandLogo({ logo, compact = false }: BrandLogoProps) {
  return (
    <span className="inline-flex items-center gap-2.5 shrink-0">
      {logo?.url && logo.type === 'image' ? (
        <img
          src={logo.url}
          alt="Alex Multi-Speciality Hospital"
          referrerPolicy="no-referrer"
          className={`${compact ? 'h-8 w-8' : 'h-9 w-9'} object-contain shrink-0`}
        />
      ) : (
        <span
          className={`inline-flex ${
            compact ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-[13px]'
          } shrink-0 items-center justify-center border border-blue-400/55 bg-blue-500/10 font-display font-semibold tracking-wider text-blue-200`}
          aria-hidden="true"
        >
          A+
        </span>
      )}
      <span className="flex flex-col leading-none">
        <span className="font-display text-xl sm:text-2xl font-medium tracking-[0.2em] text-[#F4F7FB] whitespace-nowrap">
          ALEX
        </span>
        {!compact && (
          <span className="mt-0.5 hidden sm:block text-[9px] font-medium tracking-[0.22em] text-slate-300/80 uppercase whitespace-nowrap">
            Multi-Speciality Hospital
          </span>
        )}
      </span>
    </span>
  );
}
