import { useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, QrCode, Smartphone, Banknote, X } from 'lucide-react';
import type { BookingRecord, Lang, ParkingLocationItem, ParkingSlotItem, UserProfile } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';

interface Props {
  location: ParkingLocationItem | null;
  lang: Lang;
  user: UserProfile | null;
  initialVehicleType: 'TWO_WHEELER' | 'FOUR_WHEELER';
  initialDate: string;
  initialEntry: string;
  initialExit: string;
  onClose: () => void;
  onRequireLogin: () => void;
  onBookingCreated: () => void;
}

export function BookingModal({
  location,
  lang,
  user,
  initialVehicleType,
  initialDate,
  initialEntry,
  initialExit,
  onClose,
  onRequireLogin,
  onBookingCreated,
}: Props) {
  const [slots, setSlots] = useState<ParkingSlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [vehicleType, setVehicleType] = useState<'TWO_WHEELER' | 'FOUR_WHEELER'>(initialVehicleType);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState('KA-01-MJ-4821');
  const [bookingDate, setBookingDate] = useState(initialDate);
  const [entryTime, setEntryTime] = useState(initialEntry);
  const [exitTime, setExitTime] = useState(initialExit);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'CASH'>('UPI');
  const [paymentDetail, setPaymentDetail] = useState('commuter@okicici');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmed, setConfirmed] = useState<{
    booking: BookingRecord;
    qrDataUrl: string;
    slotCode: string;
    payment: { transactionId: string; method: string; maskedDetail: string; amount: number };
  } | null>(null);

  useEffect(() => {
    if (!location) return;
    setLoadingSlots(true);
    setConfirmed(null);
    setError(null);
    apiFetch<{ slots: ParkingSlotItem[] }>(`/api/locations/${location.id}/slots`)
      .then((res) => {
        setSlots(res.slots);
        const firstFree = res.slots.find(
          (s) => s.status === 'AVAILABLE' && s.vehicleType === vehicleType
        );
        setSelectedSlotId(firstFree?.id ?? null);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load slots'))
      .finally(() => setLoadingSlots(false));
  }, [location, vehicleType]);

  if (!location) return null;

  const computeHours = (): number => {
    const [eh, em] = entryTime.split(':').map(Number);
    const [xh, xm] = exitTime.split(':').map(Number);
    if (!Number.isFinite(eh) || !Number.isFinite(xh)) return 2;
    const diffMins = (xh * 60 + xm) - (eh * 60 + em);
    return Math.max(1, Math.ceil(diffMins / 60));
  };

  const durationHours = computeHours();
  const hourlyRate = vehicleType === 'TWO_WHEELER' ? location.twoWheelerRate : location.fourWheelerRate;
  const estimatedFee = durationHours * hourlyRate;

  const filteredSlots = slots.filter((s) => s.vehicleType === vehicleType);

  const slotColorClass = (status: ParkingSlotItem['status'], isSelected: boolean) => {
    if (isSelected) return 'bg-emerald-700 text-white border-emerald-900 ring-2 ring-emerald-400';
    switch (status) {
      case 'AVAILABLE':
        return 'bg-emerald-50 text-emerald-900 border-emerald-400 hover:bg-emerald-100';
      case 'OCCUPIED':
        return 'bg-red-50 text-red-800 border-red-300 opacity-80 cursor-not-allowed';
      case 'RESERVED':
        return 'bg-amber-50 text-amber-900 border-amber-300 opacity-85 cursor-not-allowed';
      default:
        return 'bg-slate-100 text-slate-500 border-slate-300 opacity-70 cursor-not-allowed';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!user) {
      onRequireLogin();
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        booking: BookingRecord;
        qrDataUrl: string;
        slotCode: string;
        payment: { transactionId: string; method: string; maskedDetail: string; amount: number };
      }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({
          locationId: location.id,
          slotId: selectedSlotId,
          vehicleNumber,
          vehicleType,
          bookingDate,
          entryTime,
          exitTime,
          durationHours,
          paymentMethod,
          paymentDetail,
        }),
      });
      setConfirmed(res);
      onBookingCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl overflow-hidden shadow-xl max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 bg-slate-50">
          <div>
            <h2 className="text-lg font-bold text-slate-900">{t(lang, 'bookingModalTitle')}</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {lang === 'kn' ? location.nameKn : location.nameEn} · {location.locality}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/60"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {confirmed ? (
            <div className="space-y-5">
              <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-700 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-bold text-emerald-950">
                    {lang === 'kn' ? 'ಪಾರ್ಕಿಂಗ್ ಬುಕ್ಕಿಂಗ್ ಯಶಸ್ವಿಯಾಗಿದೆ!' : 'Parking Reservation Confirmed!'}
                  </p>
                  <p className="text-xs text-emerald-800 mt-1 tabular-nums">
                    Booking ID: <span className="font-mono font-bold">{confirmed.booking.bookingCode}</span> · Txn:{' '}
                    <span className="font-mono">{confirmed.payment.transactionId}</span>
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center p-5 rounded-xl border border-slate-200 bg-slate-50">
                <div className="flex flex-col items-center justify-center bg-white p-4 rounded-xl border border-slate-200">
                  <img
                    src={confirmed.qrDataUrl}
                    alt="QR Parking Pass"
                    className="w-44 h-44 object-contain"
                  />
                  <span className="text-[11px] font-mono text-slate-500 mt-2">
                    {confirmed.booking.bookingCode} · Slot {confirmed.slotCode}
                  </span>
                </div>
                <div className="space-y-2.5 text-sm">
                  <div className="flex items-center gap-2 font-bold text-slate-900">
                    <QrCode className="w-4 h-4 text-emerald-700" />
                    <span>{t(lang, 'qrPassTitle')}</span>
                  </div>
                  <div className="text-xs space-y-1.5 text-slate-700">
                    <p>
                      <span className="text-slate-500">Customer:</span> {user?.fullName}
                    </p>
                    <p>
                      <span className="text-slate-500">Vehicle:</span>{' '}
                      <span className="font-mono font-semibold">{confirmed.booking.vehicleNumber}</span>
                    </p>
                    <p>
                      <span className="text-slate-500">Hub:</span>{' '}
                      {lang === 'kn' ? location.nameKn : location.nameEn}
                    </p>
                    <p className="tabular-nums">
                      <span className="text-slate-500">Window:</span> {confirmed.booking.bookingDate}{' '}
                      {confirmed.booking.entryTime} – {confirmed.booking.exitTime}
                    </p>
                    <p className="tabular-nums">
                      <span className="text-slate-500">Paid:</span>{' '}
                      <span className="font-bold text-emerald-800">₹{confirmed.payment.amount}</span> (
                      {confirmed.payment.method} · {confirmed.payment.maskedDetail})
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3">
                <button
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {error && (
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'allVehicles')}
                  </label>
                  <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                    <button
                      type="button"
                      onClick={() => setVehicleType('TWO_WHEELER')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        vehicleType === 'TWO_WHEELER' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {t(lang, 'twoWheeler')} (₹{location.twoWheelerRate})
                    </button>
                    <button
                      type="button"
                      onClick={() => setVehicleType('FOUR_WHEELER')}
                      className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                        vehicleType === 'FOUR_WHEELER' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                      }`}
                    >
                      {t(lang, 'fourWheeler')} (₹{location.fourWheelerRate})
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'vehicleRegLabel')}
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="KA-01-MJ-4821"
                    className="w-full px-3.5 py-2 text-sm font-mono rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t(lang, 'dateLabel')}</label>
                  <input
                    type="date"
                    required
                    value={bookingDate}
                    onChange={(e) => setBookingDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t(lang, 'entryLabel')}</label>
                  <input
                    type="time"
                    required
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{t(lang, 'exitLabel')}</label>
                  <input
                    type="time"
                    required
                    value={exitTime}
                    onChange={(e) => setExitTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <label className="text-xs font-semibold text-slate-700">{t(lang, 'selectSlotLabel')}</label>
                  <div className="flex items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                      {t(lang, 'available')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
                      {t(lang, 'occupied')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-amber-400 inline-block" />
                      {t(lang, 'reserved')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                      {t(lang, 'outOfService')}
                    </span>
                  </div>
                </div>

                {loadingSlots ? (
                  <div className="h-24 rounded-lg bg-slate-100 animate-pulse" />
                ) : (
                  <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                    {filteredSlots.map((slot) => {
                      const isAvail = slot.status === 'AVAILABLE';
                      const isSel = selectedSlotId === slot.id;
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          disabled={!isAvail}
                          onClick={() => setSelectedSlotId(slot.id)}
                          className={`py-2 px-2 rounded-lg border text-center transition-colors ${slotColorClass(slot.status, isSel)}`}
                        >
                          <div className="text-xs font-mono font-bold">{slot.slotCode}</div>
                          <div className="text-[10px] truncate">{slot.floor}</div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">{t(lang, 'paymentMethodLabel')}</span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {durationHours} hr × ₹{hourlyRate} ={' '}
                    <strong className="text-base text-slate-900">₹{estimatedFee}</strong>
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('UPI');
                      setPaymentDetail('commuter@okicici');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      paymentMethod === 'UPI'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('CARD');
                      setPaymentDetail('4821');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      paymentMethod === 'CARD'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" />
                    Card (Demo)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMethod('CASH');
                      setPaymentDetail('Gate Cash');
                    }}
                    className={`py-2 px-3 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 ${
                      paymentMethod === 'CASH'
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-200'
                    }`}
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    Cash
                  </button>
                </div>

                {paymentMethod === 'UPI' && (
                  <input
                    type="text"
                    value={paymentDetail}
                    onChange={(e) => setPaymentDetail(e.target.value)}
                    placeholder="yourname@okicici"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  />
                )}
                {paymentMethod === 'CARD' && (
                  <input
                    type="text"
                    maxLength={4}
                    value={paymentDetail}
                    onChange={(e) => setPaymentDetail(e.target.value.replace(/\D/g, ''))}
                    placeholder="Last 4 digits only (Demo — never enter real card numbers)"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                  />
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-lg border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {t(lang, 'cancel')}
                </button>
                <button
                  type="submit"
                  disabled={submitting || !selectedSlotId}
                  className="px-5 py-2.5 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-50"
                >
                  {submitting ? '...' : `${t(lang, 'confirmPayBtn')} · ₹${estimatedFee}`}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
