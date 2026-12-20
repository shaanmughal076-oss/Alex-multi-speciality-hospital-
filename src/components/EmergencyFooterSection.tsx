import { Lock, MapPin, MessageCircle, Phone } from 'lucide-react';
import { DOCTORS, HOSPITAL_INFO, type MediaAsset } from '../types/hospital';
import { BrandLogo } from './BrandLogo';

interface EmergencyFooterSectionProps {
  logo?: MediaAsset;
  onOpenAdmin: () => void;
}

export function EmergencyFooterSection({
  logo,
  onOpenAdmin,
}: EmergencyFooterSectionProps) {
  return (
    <footer
      id="emergency"
      className="relative overflow-hidden bg-gradient-to-b from-[#04070D] via-[#070f1e] to-[#04070D] pt-24 pb-28 md:pt-32 md:pb-14"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/30 to-transparent" />
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 65% 50% at 50% 28%, rgba(37, 99, 235, 0.16), transparent 68%)',
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-5 md:px-10">
        <div className="flex flex-col items-center text-center">
          <p className="text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
            {HOSPITAL_INFO.fullName}
          </p>
          <h2 className="mt-4 font-display text-[clamp(2.8rem,8vw,6.25rem)] font-medium leading-[0.98] tracking-[0.02em] text-[#F4F7FB] headline-balance">
            24x7 Emergency Care. Always Open For You.
          </h2>
          <p className="mt-5 max-w-lg text-sm md:text-base text-slate-300/85">
            {HOSPITAL_INFO.address}
          </p>

          <div className="mt-9 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
            <a
              href={`tel:+91${HOSPITAL_INFO.primaryPhone}`}
              className="inline-flex min-h-[50px] items-center justify-center gap-2.5 whitespace-nowrap bg-red-600 px-7 text-sm font-semibold text-white transition-colors hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Call Emergency</span>
            </a>
            <a
              href={`https://wa.me/91${HOSPITAL_INFO.secondaryPhone}?text=${encodeURIComponent(
                'Hello, I need assistance from Alex Multi-Speciality Hospital, Noida Sector 115.'
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[50px] items-center justify-center gap-2.5 whitespace-nowrap border border-slate-300/25 px-7 text-sm font-medium text-white transition-colors hover:border-blue-400 hover:bg-[#081121] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
            >
              <MessageCircle className="h-4 w-4 text-blue-300" aria-hidden="true" />
              <span>WhatsApp</span>
            </a>
            <a
              href="#appointment"
              className="inline-flex min-h-[50px] items-center justify-center whitespace-nowrap bg-blue-600 px-7 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              Request Appointment
            </a>
          </div>
        </div>

        <div className="mt-20 grid grid-cols-1 gap-8 border-t border-slate-300/12 pt-10 text-sm text-slate-400 md:grid-cols-12 md:items-start">
          <div className="md:col-span-4">
            <BrandLogo logo={logo} />
            <p className="mt-4 text-sm text-slate-300/85">
              {HOSPITAL_INFO.address}
            </p>
            <a
              href={HOSPITAL_INFO.directionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 text-xs font-medium tracking-[0.08em] uppercase text-blue-300 transition-colors hover:text-white"
            >
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Get Directions</span>
            </a>
          </div>

          <div className="md:col-span-6 flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-10">
            {DOCTORS.map((doc) => (
              <div key={doc.id}>
                <p className="text-xs text-slate-400">
                  {doc.name} · {doc.role}
                </p>
                <a
                  href={doc.phoneHref}
                  className="mt-1 inline-block text-sm font-medium tabular-nums text-slate-100 transition-colors hover:text-blue-300"
                >
                  {doc.displayPhone}
                </a>
              </div>
            ))}
          </div>

          <div className="md:col-span-2 flex md:justify-end">
            <button
              type="button"
              onClick={onOpenAdmin}
              className="inline-flex min-h-[42px] items-center gap-2 border border-slate-300/15 px-3.5 text-xs font-medium tracking-[0.06em] text-slate-300 transition-colors hover:border-blue-400/60 hover:text-white"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Login</span>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
