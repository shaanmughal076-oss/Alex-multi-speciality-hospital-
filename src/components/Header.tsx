import { useEffect, useState } from 'react';
import { Phone } from 'lucide-react';
import { HOSPITAL_INFO, type MediaAsset } from '../types/hospital';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  logo?: MediaAsset;
}

const NAV_LINKS = [
  { label: 'Doctors', href: '#doctors' },
  { label: 'Rooms', href: '#rooms' },
  { label: 'Floors', href: '#floors' },
  { label: 'Gallery', href: '#gallery' },
  { label: 'Appointment', href: '#appointment' },
];

export function Header({ logo }: HeaderProps) {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-colors duration-300 ${
        scrolled
          ? 'bg-[#04070D]/92 border-b border-slate-300/12 backdrop-blur-md'
          : 'bg-gradient-to-b from-[#04070D]/85 to-transparent border-b border-transparent'
      }`}
    >
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-6 px-4 md:h-16 md:px-10">
        {/* Zone 1: A+ ALEX MULTI-SPECIALITY HOSPITAL logo */}
        <a
          href="#hero"
          className="whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
        >
          <BrandLogo logo={logo} />
        </a>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden lg:flex items-center gap-7 text-[13px] font-medium tracking-[0.04em] text-slate-300/85"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap shrink-0 py-1 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Red Emergency Call CTA */}
        <a
          href={`tel:+91${HOSPITAL_INFO.primaryPhone}`}
          className="inline-flex min-h-[38px] items-center gap-2 whitespace-nowrap shrink-0 bg-red-600 px-3.5 text-xs font-semibold tracking-[0.06em] uppercase text-white transition-colors duration-200 hover:bg-red-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400"
        >
          <Phone className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Emergency</span>
        </a>
      </div>
    </header>
  );
}
