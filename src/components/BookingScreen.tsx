import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, ArrowLeft, CalendarClock, CheckCircle2, Globe, MapPin, Stethoscope, Wallet } from '@/src/components/ui/icons';
import { AiraLogo } from '@/src/components/AiraLogo';
import { SpotlightGlassCard } from '@/src/components/ui/aceternity';
import { GlassDialog } from '@/src/components/ui/dialog';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/card';
import { BRAND } from '@/src/data/brand';
import type { Doctor } from '@/src/types/health';

interface BookingScreenProps {
  authToken: string;
  initialSpecialty?: string;
  onBack: () => void;
  onBooked: () => Promise<void>;
}

const ALL = 'All specialties';

function defaultSlot(): string {
  const next = new Date(Date.now() + 24 * 60 * 60 * 1000);
  next.setMinutes(0, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${next.getFullYear()}-${pad(next.getMonth() + 1)}-${pad(next.getDate())}T${pad(next.getHours())}:00`;
}

export function BookingScreen({ authToken, initialSpecialty, onBack, onBooked }: BookingScreenProps) {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [specialty, setSpecialty] = useState<string>(initialSpecialty ?? ALL);

  const [selected, setSelected] = useState<Doctor | null>(null);
  const [scheduledFor, setScheduledFor] = useState(defaultSlot);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [bookError, setBookError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/doctors', { headers: { Authorization: `Bearer ${authToken}` } })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? 'Unable to load doctors.');
        if (active) setDoctors((data.doctors ?? []) as Doctor[]);
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Unable to load doctors.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [authToken]);

  const specialties = useMemo(() => {
    const unique = Array.from(new Set(doctors.map((d) => d.specialty))).sort();
    return [ALL, ...unique];
  }, [doctors]);

  const visibleDoctors = useMemo(
    () => (specialty === ALL ? doctors : doctors.filter((d) => d.specialty === specialty)),
    [doctors, specialty],
  );

  const openBooking = (doctor: Doctor) => {
    setSelected(doctor);
    setBookError(null);
    setConfirmed(false);
    setScheduledFor(defaultSlot());
    setReason('');
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setBookError(null);
    setSubmitting(true);
    try {
      const res = await fetch('/api/appointments', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          doctorId: selected.id,
          scheduledFor: new Date(scheduledFor).toISOString(),
          reason,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setBookError(data.error ?? 'Could not book the appointment.');
        return;
      }
      await onBooked();
      setConfirmed(true);
    } catch {
      setBookError('Network error while booking. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen aira-canvas pb-10">
      <div className="w-full max-w-[920px] mx-auto px-4 sm:px-6 lg:px-10 pt-5 sm:pt-7 space-y-4">
        <header className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to dashboard"
            className="h-11 w-11 rounded-full aira-glass flex items-center justify-center text-[#14131B] hover:bg-white transition-colors cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-3 min-w-0">
            <AiraLogo size={34} />
            <div className="min-w-0">
              <h1 className="text-[17px] font-semibold text-[#14131B] truncate">Book a doctor</h1>
              <p className="text-[11px] text-[#736E84] truncate">{BRAND.tagline}</p>
            </div>
          </div>
        </header>

        <div className="flex flex-wrap gap-2">
          {specialties.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSpecialty(item)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                specialty === item
                  ? 'bg-[#14131B] text-white'
                  : 'aira-glass text-[#4E4B5C] hover:bg-white/90'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {loading && (
          <SpotlightGlassCard className="p-6 text-center">
            <p className="text-sm font-medium text-[#14131B]">Loading available doctors…</p>
          </SpotlightGlassCard>
        )}

        {loadError && (
          <div
            role="alert"
            className="rounded-2xl bg-[#FEF2F2] border border-[#FECACA] px-4 py-3 flex items-center gap-2.5 text-xs text-[#B91C1C]"
          >
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{loadError}</span>
          </div>
        )}

        {!loading && !loadError && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {visibleDoctors.map((doctor, idx) => (
              <motion.div
                key={doctor.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
              >
                <SpotlightGlassCard className="p-4 sm:p-5 h-full flex flex-col gap-3">
                  <div className="flex items-start gap-3">
                    <span className="w-11 h-11 rounded-full bg-[#EFEAFE] flex items-center justify-center text-[#5A4EE6] shrink-0">
                      <Stethoscope className="w-5 h-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#14131B] truncate">{doctor.fullName}</p>
                      <p className="text-xs font-medium text-[#7C6CF6]">{doctor.specialty}</p>
                    </div>
                  </div>

                  <ul className="space-y-1.5 text-xs text-[#545063]">
                    <li className="flex items-center gap-2">
                      <MapPin className="w-3.5 h-3.5 text-[#9A94AC] shrink-0" />
                      <span className="truncate">
                        {doctor.facility} · {doctor.district}
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CalendarClock className="w-3.5 h-3.5 text-[#9A94AC] shrink-0" />
                      <span className="truncate">{doctor.availability}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Globe className="w-3.5 h-3.5 text-[#9A94AC] shrink-0" />
                      <span className="truncate">{doctor.languages}</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <Wallet className="w-3.5 h-3.5 text-[#9A94AC] shrink-0" />
                      <span>{doctor.consultationFeeRwf.toLocaleString()} RWF consultation</span>
                    </li>
                  </ul>

                  <Button
                    type="button"
                    variant="lavender"
                    className="mt-auto w-full rounded-xl"
                    onClick={() => openBooking(doctor)}
                  >
                    Book appointment
                  </Button>
                </SpotlightGlassCard>
              </motion.div>
            ))}
          </div>
        )}
      </div>

      <GlassDialog
        open={selected !== null}
        onClose={() => setSelected(null)}
        title={confirmed ? 'Appointment confirmed' : `Book ${selected?.fullName ?? ''}`}
        subtitle={
          confirmed
            ? 'Your appointment is saved and a confirmation SMS will be sent to your phone.'
            : selected
              ? `${selected.specialty} · ${selected.facility}`
              : undefined
        }
      >
        {confirmed ? (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F0FDF4] border border-[#BBF7D0] p-4 flex items-center gap-3 text-sm text-[#15803D]">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <p>
                {selected?.fullName} is expecting you on{' '}
                {new Date(scheduledFor).toLocaleString('en-GB', {
                  weekday: 'short',
                  day: 'numeric',
                  month: 'short',
                  hour: '2-digit',
                  minute: '2-digit',
                })}
                .
              </p>
            </div>
            <Button type="button" className="w-full" onClick={onBack}>
              Back to dashboard
            </Button>
          </div>
        ) : (
          <form onSubmit={handleConfirm} className="space-y-4">
            <div>
              <label htmlFor="appt-time" className="block text-xs font-medium text-[#4D495C] mb-1.5">
                Preferred date &amp; time
              </label>
              <Input
                id="appt-time"
                type="datetime-local"
                value={scheduledFor}
                min={defaultSlot()}
                onChange={(e) => setScheduledFor(e.target.value)}
                required
              />
            </div>

            <div>
              <label htmlFor="appt-reason" className="block text-xs font-medium text-[#4D495C] mb-1.5">
                Reason for visit (optional)
              </label>
              <textarea
                id="appt-reason"
                rows={3}
                maxLength={300}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="e.g. Persistent headache and fever for three days…"
                className="w-full rounded-2xl border border-[#E5DFF3] bg-white/85 p-3.5 text-sm text-[#14131B] placeholder:text-[#9692A6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8775FA]"
              />
            </div>

            {bookError && (
              <p className="text-xs text-[#B91C1C] bg-[#FEF2F2] rounded-xl p-3">{bookError}</p>
            )}

            <Button type="submit" variant="lavender" disabled={submitting} className="w-full">
              <CalendarClock className="w-4 h-4" />
              <span>{submitting ? 'Booking…' : 'Confirm appointment'}</span>
            </Button>
          </form>
        )}
      </GlassDialog>
    </div>
  );
}
