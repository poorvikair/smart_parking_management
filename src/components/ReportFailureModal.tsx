import { useState, type FormEvent } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import type {
  BackendConnectionMode,
  BookingRecord,
  Lang,
  RescueReason,
  RescueRequestItem,
} from '../types/parking.ts';
import { RESCUE_REASON_LABELS } from '../types/parking.ts';
import { reportRescueFailureLocal } from '../lib/parkingStore.ts';
import { javaApi } from '../lib/javaApiClient.ts';
import { formatInr, formatIstTimestamp } from '../lib/locale.ts';

interface Props {
  booking: BookingRecord | null;
  lang: Lang;
  backendMode: BackendConnectionMode;
  onClose: () => void;
  onReported: (rescue: RescueRequestItem) => void;
}

const REASONS: RescueReason[] = [
  'RESERVED_SLOT_OCCUPIED',
  'PARKING_AREA_CLOSED',
  'SLOT_INACCESSIBLE',
  'OTHER_ISSUE',
];

export function ReportFailureModal({
  booking,
  lang,
  backendMode,
  onClose,
  onReported,
}: Props) {
  const [reason, setReason] = useState<RescueReason>('RESERVED_SLOT_OCCUPIED');
  const [notes, setNotes] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [preferAccessible, setPreferAccessible] = useState(false);
  const [preferCovered, setPreferCovered] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!booking) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!confirmed) {
      setError(
        lang === 'kn'
          ? 'ದಯವಿಟ್ಟು ನಿಮ್ಮ ಪಾರ್ಕಿಂಗ್ ಸಮಸ್ಯೆಯನ್ನು ದೃಢೀಕರಿಸಿ.'
          : 'Please confirm that you cannot use your reserved parking slot.'
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    try {
      let created: RescueRequestItem;
      if (backendMode === 'JAVA_CONNECTED') {
        created = await javaApi.reportRescueFailure({
          bookingId: booking.id,
          reason,
          customerNotes: notes,
          confirmedByCustomer: true,
          preferAccessible,
          preferCovered,
        });
      } else {
        created = reportRescueFailureLocal({
          bookingId: booking.id,
          reason,
          customerNotes: notes,
          confirmedByCustomer: true,
          preferAccessible,
          preferCovered,
        });
      }
      onReported(created);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to submit ParkRescue report.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg overflow-hidden shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0" />
            <div>
              <h2 className="text-base font-bold text-slate-900">
                {lang === 'kn' ? 'ನನ್ನ ಪಾರ್ಕಿಂಗ್ ಸ್ಲಾಟ್ ಲಭ್ಯವಿಲ್ಲ' : 'My Parking Slot Is Unavailable'}
              </h2>
              <p className="text-xs text-slate-500">
                {backendMode === 'JAVA_CONNECTED'
                  ? 'ParkRescue via Java Spring Boot Backend'
                  : 'ParkRescue Incident Report (Frontend Demo Mode)'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1.5">
            <p className="font-bold text-slate-900">
              {booking.location
                ? lang === 'kn'
                  ? booking.location.nameKn
                  : booking.location.nameEn
                : 'Bengaluru Parking Facility'}
            </p>
            <p className="text-slate-600 tabular-nums">
              Booking <span className="font-mono font-semibold">{booking.bookingCode}</span>
              {' · '}Slot <span className="font-mono font-semibold">{booking.slot?.slotCode ?? 'A12'}</span>
              {' · '}Vehicle <span className="font-mono font-semibold">{booking.vehicleNumber}</span>
            </p>
            <p className="text-slate-500 tabular-nums">
              {formatIstTimestamp(booking.createdAt)} · {booking.durationHours} hr · {formatInr(booking.totalAmount)}
            </p>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed">
            {lang === 'kn'
              ? 'ವರದಿ ಮಾಡಿದ ತಕ್ಷಣ ಸ್ಲಾಟ್ ಅನ್ನು ತಾನಾಗಿಯೇ ಮುಚ್ಚುವುದಿಲ್ಲ. ನಿಮ್ಮ ವರದಿಯನ್ನು ಪರಿಶೀಲನೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತದೆ ಮತ್ತು ParkRescue ಬದಲಿ ಸ್ಲಾಟ್‌ಗಳನ್ನು ಹುಡುಕುತ್ತದೆ.'
              : 'Reporting does not automatically mark the parking slot unavailable. Your incident will be recorded as Pending Verification before ParkRescue reallocates your booking.'}
          </p>

          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {error}
            </div>
          )}

          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-700">
              {lang === 'kn' ? 'ಸಮಸ್ಯೆಯ ಕಾರಣ ಆಯ್ಕೆಮಾಡಿ' : 'Select Problem Reason'}
            </label>
            <div className="space-y-2">
              {REASONS.map((r) => (
                <label
                  key={r}
                  className={`flex items-center gap-3 p-3 rounded-lg border text-xs cursor-pointer transition-colors ${
                    reason === r
                      ? 'bg-emerald-50 border-emerald-500 text-slate-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input
                    type="radio"
                    name="rescue-reason"
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="accent-emerald-700"
                  />
                  <span>{lang === 'kn' ? RESCUE_REASON_LABELS[r].kn : RESCUE_REASON_LABELS[r].en}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              {lang === 'kn' ? 'ಹೆಚ್ಚುವರಿ ವಿವರಗಳು (ಐಚ್ಛಿಕ)' : 'Additional Notes (Optional)'}
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder={
                lang === 'kn'
                  ? 'ಉದಾ: ಬೇರೆ ವಾಹನ ನಿಂತಿದೆ, ಗೇಟ್ ಮುಚ್ಚಿದೆ...'
                  : 'e.g. Another sedan is parked inside Slot A12.'
              }
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
            />
          </div>

          <div className="flex flex-wrap gap-4 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preferAccessible}
                onChange={(e) => setPreferAccessible(e.target.checked)}
                className="accent-emerald-700"
              />
              <span>Prefer accessible bay</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={preferCovered}
                onChange={(e) => setPreferCovered(e.target.checked)}
                className="accent-emerald-700"
              />
              <span>Prefer covered bay</span>
            </label>
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-950 cursor-pointer">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              className="mt-0.5 accent-emerald-700"
            />
            <span>
              {lang === 'kn'
                ? 'ನನ್ನ ಕಾಯ್ದಿರಿಸಿದ ಪಾರ್ಕಿಂಗ್ ಸ್ಲಾಟ್ ಅನ್ನು ಬಳಸಲು ಸಾಧ್ಯವಾಗುತ್ತಿಲ್ಲ ಎಂದು ನಾನು ದೃಢೀಕರಿಸುತ್ತೇನೆ.'
                : 'I confirm that I have arrived and cannot use my reserved parking slot.'}
            </span>
          </label>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              {lang === 'kn' ? 'ರದ್ದುಮಾಡಿ' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 disabled:opacity-50"
            >
              {submitting
                ? 'Submitting...'
                : lang === 'kn'
                  ? 'ವರದಿ ಸಲ್ಲಿಸಿ ಮತ್ತು ParkRescue ಪ್ರಾರಂಭಿಸಿ'
                  : 'Submit & Trigger ParkRescue'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
