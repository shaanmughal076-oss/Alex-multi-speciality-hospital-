import { useEffect, useState } from 'react';
import { MessageCircle } from 'lucide-react';
import { DOCTORS, HOSPITAL_INFO, type DoctorProfile } from '../types/hospital';

interface AppointmentSectionProps {
  selectedDoctorId: DoctorProfile['id'];
  onChangeDoctorId: (id: DoctorProfile['id']) => void;
}

export function AppointmentSection({
  selectedDoctorId,
  onChangeDoctorId,
}: AppointmentSectionProps) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [situation, setSituation] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [whatsappUrl, setWhatsappUrl] = useState<string | null>(null);

  const selectedDoctor =
    DOCTORS.find((doc) => doc.id === selectedDoctorId) || DOCTORS[0];

  useEffect(() => {
    setWhatsappUrl(null);
  }, [selectedDoctorId]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const digitsOnly = phone.replace(/\D/g, '');
    const trimmedSituation = situation.trim();

    if (!trimmedName) {
      setError('Please enter patient name.');
      return;
    }
    if (digitsOnly.length < 10) {
      setError('Please enter a valid 10-digit phone number.');
      return;
    }
    if (!trimmedSituation) {
      setError('Please describe your situation.');
      return;
    }

    setError(null);

    const message = [
      `Hello ${selectedDoctor.name} (${selectedDoctor.role}),`,
      `Appointment Request — ${HOSPITAL_INFO.fullName}, ${HOSPITAL_INFO.address}.`,
      '',
      `Patient Name: ${trimmedName}`,
      `Phone Number: ${phone.trim()}`,
      `Situation: ${trimmedSituation}`,
    ].join('\n');

    setWhatsappUrl(`${selectedDoctor.whatsappHref}?text=${encodeURIComponent(message)}`);
  };

  return (
    <section
      id="appointment"
      className="relative bg-[#04070D] py-24 md:py-32"
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-slate-300/15 to-transparent" />

      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-12 px-5 md:px-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-5">
          <p className="text-xs font-medium tracking-[0.26em] text-blue-300 uppercase">
            Direct WhatsApp Request
          </p>
          <h2 className="mt-3 font-display text-[clamp(2.4rem,5vw,4.25rem)] font-medium leading-[1.02] tracking-[0.02em] text-[#F4F7FB] headline-balance">
            Request Appointment
          </h2>
          <p className="mt-5 max-w-md text-sm leading-relaxed text-slate-300/85">
            Nothing is confirmed on this website. The hospital will confirm your appointment on call/WhatsApp.
          </p>

          <div className="mt-10 divide-y divide-slate-300/12 border-t border-b border-slate-300/12">
            {DOCTORS.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-4 py-4">
                <div>
                  <p className="font-display text-2xl font-medium text-white">
                    {doc.name}
                  </p>
                  <p className="text-xs text-slate-400">
                    {doc.qualification ? `${doc.qualification} · ${doc.role}` : doc.role}
                  </p>
                </div>
                <a
                  href={doc.phoneHref}
                  className="text-sm font-medium tabular-nums text-blue-300 transition-colors hover:text-white"
                >
                  {doc.displayPhone}
                </a>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7">
          {whatsappUrl ? (
            <div className="border border-blue-400/30 bg-[#081326]/90 p-7 sm:p-10">
              <h3 className="font-display text-3xl font-medium text-white">
                Message Ready for {selectedDoctor.name}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-slate-300">
                Tap below to open WhatsApp (<span className="tabular-nums">{selectedDoctor.displayPhone}</span>) with your prefilled details. Nothing is confirmed on this website. The hospital will confirm your appointment on call/WhatsApp.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[48px] items-center justify-center gap-2.5 whitespace-nowrap bg-blue-600 px-7 text-sm font-semibold text-white transition-colors hover:bg-blue-500"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Open WhatsApp</span>
                </a>
                <button
                  type="button"
                  onClick={() => setWhatsappUrl(null)}
                  className="inline-flex min-h-[48px] items-center justify-center whitespace-nowrap border border-slate-300/25 px-5 text-sm font-medium text-slate-200 transition-colors hover:border-blue-400 hover:text-white"
                >
                  Edit Details
                </button>
              </div>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              noValidate
              className="border border-slate-300/12 bg-[#060d1a]/85 p-6 sm:p-9 lg:p-11"
            >
              <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="appt-name"
                    className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                  >
                    Patient Name
                  </label>
                  <input
                    id="appt-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Enter patient name"
                    className="mt-2.5 w-full border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 transition-colors focus:border-blue-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="appt-phone"
                    className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                  >
                    Phone Number
                  </label>
                  <input
                    id="appt-phone"
                    type="tel"
                    inputMode="tel"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="10-digit phone number"
                    className="mt-2.5 w-full border-b border-slate-300/25 bg-transparent py-3 text-base tabular-nums text-white placeholder:text-slate-500 transition-colors focus:border-blue-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="mt-7">
                <p className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase">
                  Select Doctor
                </p>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {DOCTORS.map((doc) => {
                    const active = doc.id === selectedDoctorId;
                    return (
                      <button
                        key={doc.id}
                        type="button"
                        onClick={() => onChangeDoctorId(doc.id)}
                        className={`flex min-h-[60px] flex-col justify-center border px-4 py-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-blue-400 ${
                          active
                            ? 'border-blue-400 bg-blue-500/12 text-white'
                            : 'border-slate-300/15 bg-transparent text-slate-300 hover:border-slate-300/35'
                        }`}
                      >
                        <span className="text-sm font-semibold">{doc.name}</span>
                        <span className="mt-0.5 text-xs text-slate-400">
                          {doc.qualification ? `${doc.qualification} · ${doc.role}` : doc.role}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-7">
                <label
                  htmlFor="appt-situation"
                  className="block text-xs font-medium tracking-[0.14em] text-slate-300 uppercase"
                >
                  Describe Your Situation
                </label>
                <textarea
                  id="appt-situation"
                  rows={3}
                  required
                  value={situation}
                  onChange={(e) => setSituation(e.target.value)}
                  placeholder="Describe symptoms or consultation needed"
                  className="mt-2.5 w-full resize-none border-b border-slate-300/25 bg-transparent py-3 text-base text-white placeholder:text-slate-500 transition-colors focus:border-blue-400 focus:outline-none"
                />
              </div>

              {error && (
                <p role="alert" className="mt-4 text-sm text-rose-300">
                  {error}
                </p>
              )}

              <div className="mt-8 flex flex-col gap-4">
                <button
                  type="submit"
                  className="inline-flex min-h-[50px] w-full sm:w-auto sm:self-start items-center justify-center gap-2.5 whitespace-nowrap bg-blue-600 px-8 text-sm font-semibold text-white transition-colors hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <MessageCircle className="h-4 w-4" aria-hidden="true" />
                  <span>Send on WhatsApp</span>
                </button>
                <p className="text-xs leading-relaxed text-slate-400">
                  Nothing is confirmed on this website. The hospital will confirm your appointment on call/WhatsApp.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
