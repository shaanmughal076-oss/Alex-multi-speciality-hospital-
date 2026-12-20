import { CalendarCheck, MessageCircle, Phone } from 'lucide-react';
import { HOSPITAL_INFO } from '../types/hospital';

export function MobileBottomBar() {
  return (
    <nav
      aria-label="Quick hospital actions"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-slate-300/15 bg-[#04070D]/92 backdrop-blur-md pb-safe md:hidden"
    >
      <div className="grid h-[58px] grid-cols-3 items-stretch divide-x divide-slate-300/10">
        <a
          href={`tel:+91${HOSPITAL_INFO.primaryPhone}`}
          className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-blue-300 transition-colors active:bg-blue-500/15"
        >
          <Phone className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Emergency</span>
        </a>

        <a
          href={`https://wa.me/91${HOSPITAL_INFO.secondaryPhone}?text=${encodeURIComponent(
            'Hello Alex Multi-Speciality Hospital, I would like to inquire.'
          )}`}
          target="_blank"
          rel="noopener noreferrer"
          className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-200 transition-colors active:bg-slate-800/70"
        >
          <MessageCircle className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">WhatsApp</span>
        </a>

        <a
          href="#appointment"
          className="flex min-h-[44px] flex-col items-center justify-center gap-1 text-[11px] font-medium text-slate-200 transition-colors active:bg-slate-800/70"
        >
          <CalendarCheck className="h-4 w-4" aria-hidden="true" />
          <span className="whitespace-nowrap">Appointment</span>
        </a>
      </div>
    </nav>
  );
}
