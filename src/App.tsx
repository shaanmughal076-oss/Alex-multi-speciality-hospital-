/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  HOSPITAL_INFO,
  type DoctorProfile,
  type HospitalMediaManifest,
  type RoomDefinition,
} from './types/hospital';
import { Header } from './components/Header';
import { HeroSection } from './components/HeroSection';
import { GateSection } from './components/GateSection';
import { DoctorsSection } from './components/DoctorsSection';
import { GallerySection } from './components/GallerySection';
import { RoomsSection } from './components/RoomsSection';
import { FloorsSection } from './components/FloorsSection';
import { WalkThroughSection } from './components/WalkThroughSection';
import { AppointmentSection } from './components/AppointmentSection';
import { EmergencyFooterSection } from './components/EmergencyFooterSection';
import { MobileBottomBar } from './components/MobileBottomBar';
import { AdminPanelModal } from './components/AdminPanelModal';

gsap.registerPlugin(ScrollTrigger);

const INITIAL_MANIFEST: HospitalMediaManifest = {
  slots: {
    hero: {
      id: 'default-hero',
      url: HOSPITAL_INFO.uploadedBuildingPhoto,
      type: 'image',
      roomCategory: 'gate',
      isDefault: true,
      isUploaded: false,
    },
    gate: {
      id: 'default-gate',
      url: HOSPITAL_INFO.uploadedEntrancePhoto,
      type: 'image',
      roomCategory: 'gate',
      isDefault: true,
      isUploaded: false,
    },
    doctor_wahid: {
      id: 'default-wahid',
      url: HOSPITAL_INFO.uploadedDrWahidPhoto,
      type: 'image',
      roomCategory: 'doctors',
      isDefault: true,
      isUploaded: false,
    },
    doctor_mujassim: {
      id: 'default-mujassim',
      url: HOSPITAL_INFO.uploadedDrMujassimPhoto,
      type: 'image',
      roomCategory: 'doctors',
      isDefault: true,
      isUploaded: false,
    },
  },
  gallery: [
    {
      id: 'default-gallery-1',
      url: HOSPITAL_INFO.uploadedBuildingPhoto,
      type: 'image',
      roomCategory: 'gate',
      isDefault: true,
      isUploaded: false,
    },
    {
      id: 'default-gallery-2',
      url: HOSPITAL_INFO.uploadedEntrancePhoto,
      type: 'image',
      roomCategory: 'emergency',
      isDefault: true,
      isUploaded: false,
    },
    {
      id: 'default-gallery-3',
      url: HOSPITAL_INFO.uploadedDrWahidPhoto,
      type: 'image',
      roomCategory: 'doctors',
      isDefault: true,
      isUploaded: false,
    },
    {
      id: 'default-gallery-4',
      url: HOSPITAL_INFO.uploadedDrMujassimPhoto,
      type: 'image',
      roomCategory: 'doctors',
      isDefault: true,
      isUploaded: false,
    },
  ],
};

export default function App() {
  const [manifest, setManifest] = useState<HospitalMediaManifest>(INITIAL_MANIFEST);
  const [adminOpen, setAdminOpen] = useState(false);
  const [activeRoom, setActiveRoom] = useState<RoomDefinition | null>(null);
  const [selectedDoctorId, setSelectedDoctorId] = useState<DoctorProfile['id']>('wahid');

  // Initial fetch + real-time Server-Sent Events stream so every device sees uploads immediately
  useEffect(() => {
    let mounted = true;

    fetch('/api/media', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: HospitalMediaManifest | null) => {
        if (mounted && data && data.slots && Array.isArray(data.gallery)) {
          setManifest(data);
        }
      })
      .catch(() => {
        // Keep initial real hospital imagery cleanly if server unreachable
      });

    let eventSource: EventSource | null = null;
    try {
      eventSource = new EventSource('/api/media/events');
      eventSource.onmessage = (event) => {
        if (!mounted) return;
        try {
          const parsed = JSON.parse(event.data) as HospitalMediaManifest;
          if (parsed && parsed.slots && Array.isArray(parsed.gallery)) {
            setManifest(parsed);
          }
        } catch {
          // ignore heartbeat messages
        }
      };
    } catch {
      // ignore if EventSource unavailable
    }

    return () => {
      mounted = false;
      eventSource?.close();
    };
  }, []);

  useEffect(() => {
    const id = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 120);
    return () => window.clearTimeout(id);
  }, [manifest]);

  const handleSelectDoctorForAppointment = (doctorId: DoctorProfile['id']) => {
    setSelectedDoctorId(doctorId);
    const el = document.querySelector('#appointment');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#04070D] text-[#F4F7FB]">
      <Header logo={manifest.slots.logo} />

      <main>
        <HeroSection media={manifest.slots.hero} />
        <GateSection media={manifest.slots.gate} />
        <DoctorsSection
          manifest={manifest}
          onSelectForAppointment={handleSelectDoctorForAppointment}
        />
        <GallerySection manifest={manifest} />
        <RoomsSection
          manifest={manifest}
          activeRoom={activeRoom}
          onOpenRoom={setActiveRoom}
          onCloseRoom={() => setActiveRoom(null)}
        />
        <FloorsSection onOpenRoom={setActiveRoom} />
        <WalkThroughSection manifest={manifest} />
        <AppointmentSection
          selectedDoctorId={selectedDoctorId}
          onChangeDoctorId={setSelectedDoctorId}
        />
      </main>

      <EmergencyFooterSection
        logo={manifest.slots.logo}
        onOpenAdmin={() => setAdminOpen(true)}
      />
      <MobileBottomBar />

      <AdminPanelModal
        open={adminOpen}
        onClose={() => setAdminOpen(false)}
        manifest={manifest}
        onManifestChange={setManifest}
      />
    </div>
  );
}
