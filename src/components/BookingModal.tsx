import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, CreditCard, QrCode, Smartphone, Banknote, X } from 'lucide-react';
import type {
  BookingRecord,
  Lang,
  ParkingLocationItem,
  ParkingSlotItem,
  UserProfile,
  VehicleCategory,
} from '../types/parking.ts';
import { VEHICLE_CATEGORY_LABELS } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import type { User as FirebaseUser } from 'firebase/auth';
import {
  PARKING_STORAGE_KEY,
  createBookingLocal,
  getLocationSlotsLocal,
  type SlotBookingMeta,
} from '../lib/parkingStore.ts';
import {
  createCloudBookingAtomic,
  makeSlotKey,
  type CloudSlotState,
} from '../lib/cloudParkingSync.ts';
import { canSlotFitCategory, formatInr } from '../lib/locale.ts';

interface Props {
  location: ParkingLocationItem | null;
  lang: Lang;
  user: UserProfile | null;
  cloudUser?: FirebaseUser | null;
  cloudSlotStates?: Record<string, CloudSlotState>;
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
  cloudUser = null,
  cloudSlotStates = {},
  initialVehicleType,
  initialDate,
  initialEntry,
  initialExit,
  onClose,
  onRequireLogin,
  onBookingCreated,
}: Props) {
  const [slots, setSlots] = useState<ParkingSlotItem[]>([]);
  const [slotMeta, setSlotMeta] = useState<Record<number, SlotBookingMeta>>({});
  const [vehicleCategory, setVehicleCategory] = useState<VehicleCategory>(
    initialVehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN'
  );
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [vehicleNumber, setVehicleNumber] = useState('KA03AB1234');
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

  const loadSlots = useCallback(
    (locId: number) => {
      const res = getLocationSlotsLocal(locId, user?.id ?? null);
      const mergedMeta: Record<number, SlotBookingMeta> = { ...res.slotMeta };
      const mergedSlots = res.slots.map((s) => {
        if (!cloudUser) return s;
        const key = makeSlotKey(locId, s.slotCode);
        const cloudState = cloudSlotStates[key];
        if (!cloudState) return s;
        if (cloudState.status === 'RESERVED' || cloudState.status === 'OCCUPIED') {
          mergedMeta[s.id] = {
            hasActiveBooking: true,
            bookedByMe: Boolean(cloudUser && cloudState.bookedByUid === cloudUser.uid),
            bookingDate: cloudState.bookingDate ?? initialDate,
            entryTime: cloudState.entryTime ?? initialEntry,
            exitTime: cloudState.exitTime ?? initialExit,
          };
          return { ...s, status: cloudState.status };
        }
        if (cloudState.status === 'AVAILABLE') {
          delete mergedMeta[s.id];
          return { ...s, status: 'AVAILABLE' as const };
        }
        return { ...s, status: cloudState.status };
      });

      setSlots(mergedSlots);
      setSlotMeta(mergedMeta);
      return mergedSlots;
    },
    [user?.id, cloudUser, cloudSlotStates, initialDate, initialEntry, initialExit]
  );

  // Reset form defaults and load fresh slots whenever modal opens for a location
  useEffect(() => {
    if (!location) return;
    setConfirmed(null);
    setError(null);
    const defaultCat: VehicleCategory =
      initialVehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN';
    setVehicleCategory(defaultCat);
    setBookingDate(initialDate);
    setEntryTime(initialEntry);
    setExitTime(initialExit);

    const freshSlots = loadSlots(location.id);
    const firstCompatible =
      freshSlots.find((s) => {
        if (s.status !== 'AVAILABLE') return false;
        const slotCat =
          s.vehicleCategory ?? (s.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
        return canSlotFitCategory(slotCat, defaultCat);
      }) ?? freshSlots.find((s) => s.status === 'AVAILABLE');

    if (firstCompatible) {
      setSelectedSlotId(firstCompatible.id);
      if (firstCompatible.vehicleType === 'TWO_WHEELER') {
        setVehicleCategory('TWO_WHEELER');
      } else {
        setVehicleCategory(firstCompatible.vehicleCategory ?? 'SEDAN');
      }
    } else {
      setSelectedSlotId(null);
    }
  }, [location, initialVehicleType, initialDate, initialEntry, initialExit, loadSlots]);

  // Live cloud sync: update slot statuses instantly when another phone books/cancels
  useEffect(() => {
    if (!location || !cloudUser) return;
    const freshSlots = loadSlots(location.id);
    setSelectedSlotId((prev) => {
      if (!prev) return null;
      const stillAvail = freshSlots.find((s) => s.id === prev && s.status === 'AVAILABLE');
      return stillAvail ? prev : null;
    });
  }, [location, cloudUser, cloudSlotStates, loadSlots]);

  // Live cross-tab sync for local preview mode
  useEffect(() => {
    if (!location) return;
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PARKING_STORAGE_KEY || e.key === null) {
        const freshSlots = loadSlots(location.id);
        setSelectedSlotId((prev) => {
          if (!prev) return null;
          const stillAvail = freshSlots.find((s) => s.id === prev && s.status === 'AVAILABLE');
          return stillAvail ? prev : null;
        });
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [location, loadSlots]);

  if (!location) return null;

  const computeHours = (): number => {
    const [eh, em] = entryTime.split(':').map(Number);
    const [xh, xm] = exitTime.split(':').map(Number);
    if (!Number.isFinite(eh) || !Number.isFinite(xh)) return 2;
    const diffMins = xh * 60 + xm - (eh * 60 + em);
    return Math.max(1, Math.ceil(diffMins / 60));
  };

  const durationHours = computeHours();
  const selectedSlot = slots.find((s) => s.id === selectedSlotId) ?? null;
  const hourlyRate =
    selectedSlot?.hourlyRateInr ??
    (vehicleCategory === 'TWO_WHEELER' ? location.twoWheelerRate : location.fourWheelerRate);
  const estimatedFee = durationHours * hourlyRate;

  // Show ALL slots grouped cleanly so TW-01 and FW-10 are always visible across all accounts
  const twoWheelerSlots = slots.filter((s) => s.vehicleType === 'TWO_WHEELER');
  const fourWheelerSlots = slots.filter((s) => s.vehicleType !== 'TWO_WHEELER');

  const handleSelectSlot = (slot: ParkingSlotItem) => {
    if (slot.status !== 'AVAILABLE') return;
    setError(null);
    setSelectedSlotId(slot.id);
    const slotCat: VehicleCategory =
      slot.vehicleCategory ?? (slot.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
    // Auto-match category if the user clicks a bay from the other section
    if (!canSlotFitCategory(slotCat, vehicleCategory)) {
      setVehicleCategory(slotCat);
    }
  };

  const handleCategoryChange = (nextCat: VehicleCategory) => {
    setVehicleCategory(nextCat);
    const current = slots.find((s) => s.id === selectedSlotId);
    if (current) {
      const slotCat: VehicleCategory =
        current.vehicleCategory ?? (current.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
      if (canSlotFitCategory(slotCat, nextCat) && current.status === 'AVAILABLE') {
        return;
      }
    }
    const match = slots.find((s) => {
      if (s.status !== 'AVAILABLE') return false;
      const slotCat: VehicleCategory =
        s.vehicleCategory ?? (s.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
      return canSlotFitCategory(slotCat, nextCat);
    });
    setSelectedSlotId(match?.id ?? null);
  };

  const getSlotAppearance = (slot: ParkingSlotItem, isSelected: boolean) => {
    const meta = slotMeta[slot.id];
    const isBooked = slot.status === 'RESERVED' || Boolean(meta?.hasActiveBooking);
    const isOccupied = slot.status === 'OCCUPIED';

    if (isSelected && slot.status === 'AVAILABLE') {
      return {
        className: 'bg-emerald-700 text-white border-emerald-900 ring-2 ring-emerald-400 cursor-pointer',
        label: lang === 'kn' ? 'ಆಯ್ಕೆಯಾಗಿದೆ' : 'Selected',
        disabled: false,
      };
    }
    if (isOccupied) {
      return {
        className: 'bg-red-200 text-red-950 border-red-600 cursor-not-allowed',
        label: lang === 'kn' ? 'ಭರ್ತಿ' : 'Occupied',
        disabled: true,
      };
    }
    if (isBooked) {
      return {
        className: meta?.bookedByMe
          ? 'bg-red-600 text-white border-red-800 cursor-not-allowed'
          : 'bg-red-100 text-red-900 border-red-500 cursor-not-allowed',
        label: meta?.bookedByMe
          ? lang === 'kn'
            ? 'ನಿಮ್ಮ ಬುಕ್'
            : 'Your Book'
          : lang === 'kn'
            ? 'ಬುಕ್ ಆಗಿದೆ'
            : 'Booked',
        disabled: true,
      };
    }
    if (slot.status === 'AVAILABLE') {
      const slotCat: VehicleCategory =
        slot.vehicleCategory ?? (slot.vehicleType === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'SEDAN');
      const fits = canSlotFitCategory(slotCat, vehicleCategory);
      return {
        className: fits
          ? 'bg-emerald-50 text-emerald-900 border-emerald-400 hover:bg-emerald-100 cursor-pointer'
          : 'bg-white text-slate-700 border-emerald-200 hover:bg-emerald-50 cursor-pointer',
        label: lang === 'kn' ? 'ಲಭ್ಯ' : 'Free',
        disabled: false,
      };
    }
    return {
      className: 'bg-slate-100 text-slate-500 border-slate-300 opacity-75 cursor-not-allowed',
      label: lang === 'kn' ? 'ಬಂದ್' : 'Closed',
      disabled: true,
    };
  };

  const renderSlotGrid = (sectionSlots: ParkingSlotItem[], title: string, rate: number) => {
    const bookedCount = sectionSlots.filter(
      (s) => s.status === 'RESERVED' || s.status === 'OCCUPIED' || Boolean(slotMeta[s.id]?.hasActiveBooking)
    ).length;
    const freeCount = sectionSlots.filter((s) => s.status === 'AVAILABLE').length;

    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-slate-800">
            {title}{' '}
            <span className="font-normal text-slate-500 tabular-nums">
              · {formatInr(rate)}/hr
            </span>
          </p>
          <p className="text-[11px] text-slate-500 tabular-nums">
            <span className="text-emerald-700 font-semibold">{freeCount} free</span>
            {' · '}
            <span className="text-red-700 font-semibold">{bookedCount} booked</span>
          </p>
        </div>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {sectionSlots.map((slot) => {
            const isSel = selectedSlotId === slot.id;
            const ui = getSlotAppearance(slot, isSel);
            const meta = slotMeta[slot.id];
            return (
              <button
                key={slot.id}
                type="button"
                disabled={ui.disabled}
                onClick={() => handleSelectSlot(slot)}
                title={
                  meta?.hasActiveBooking
                    ? `${slot.slotCode} - Booked (${meta.bookingDate} ${meta.entryTime}-${meta.exitTime})`
                    : `${slot.slotCode} - ${slot.floor} (${slot.vehicleCategory ?? slot.vehicleType})`
                }
                className={`py-2 px-1.5 rounded-lg border text-center transition-colors min-h-[56px] ${ui.className}`}
              >
                <div className="text-xs font-mono font-bold leading-tight">{slot.slotCode}</div>
                <div className="text-[10px] font-semibold mt-0.5 truncate">{ui.label}</div>
              </button>
            );
          })}
        </div>
      </div>
    );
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
      const targetSlot = slots.find((s) => s.id === selectedSlotId);
      const res =
        cloudUser && cloudUser.emailVerified && targetSlot
          ? await createCloudBookingAtomic({
              fbUser: cloudUser,
              userName: user.fullName,
              location,
              slot: targetSlot,
              vehicleNumber,
              vehicleCategory,
              bookingDate,
              entryTime,
              exitTime,
              durationHours,
              paymentMethod,
              paymentDetail,
            })
          : await createBookingLocal({
              user,
              locationId: location.id,
              slotId: selectedSlotId,
              vehicleNumber,
              vehicleType: vehicleCategory === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'FOUR_WHEELER',
              vehicleCategory,
              bookingDate,
              entryTime,
              exitTime,
              durationHours,
              paymentMethod,
              paymentDetail,
            });
      setConfirmed(res);
      loadSlots(location.id);
      onBookingCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Booking failed.');
      loadSlots(location.id);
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
                    Booking ID: <span className="font-mono font-bold">{confirmed.booking.bookingCode}</span> · Slot{' '}
                    <span className="font-mono font-bold">{confirmed.slotCode}</span> · Txn:{' '}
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
                <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'vehicleCategoryLabel')}
                  </label>
                  <select
                    value={vehicleCategory}
                    onChange={(e) => handleCategoryChange(e.target.value as VehicleCategory)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                  >
                    {(Object.keys(VEHICLE_CATEGORY_LABELS) as VehicleCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {lang === 'kn' ? VEHICLE_CATEGORY_LABELS[cat].kn : VEHICLE_CATEGORY_LABELS[cat].en}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {t(lang, 'vehicleRegLabel')} (Indian Format)
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleNumber}
                    onChange={(e) => setVehicleNumber(e.target.value.toUpperCase())}
                    placeholder="KA03AB1234"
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'entryLabel')} (IST)
                  </label>
                  <input
                    type="time"
                    required
                    value={entryTime}
                    onChange={(e) => setEntryTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    {t(lang, 'exitLabel')} (IST)
                  </label>
                  <input
                    type="time"
                    required
                    value={exitTime}
                    onChange={(e) => setExitTime(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                  <label className="text-xs font-semibold text-slate-700">{t(lang, 'selectSlotLabel')}</label>
                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
                      {t(lang, 'available')}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-red-500 inline-block" />
                      {lang === 'kn' ? 'ಬುಕ್ / ಭರ್ತಿ' : 'Booked / Occupied'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                      {t(lang, 'outOfService')}
                    </span>
                  </div>
                </div>

                {twoWheelerSlots.length > 0 &&
                  renderSlotGrid(
                    twoWheelerSlots,
                    lang === 'kn' ? 'ದ್ವಿಚಕ್ರ ವಾಹನ ಸ್ಲಾಟ್‌ಗಳು (TW)' : 'Two-Wheeler Bays (TW)',
                    location.twoWheelerRate
                  )}

                {fourWheelerSlots.length > 0 &&
                  renderSlotGrid(
                    fourWheelerSlots,
                    lang === 'kn' ? 'ನಾಲ್ಕು ಚಕ್ರ ವಾಹನ ಸ್ಲಾಟ್‌ಗಳು (FW)' : 'Four-Wheeler Bays (FW)',
                    location.fourWheelerRate
                  )}

                <p className="text-[11px] text-slate-500">
                  {cloudUser && cloudUser.emailVerified
                    ? lang === 'kn'
                      ? 'ಲೈವ್ ಕ್ಲೌಡ್ ಸಿಂಕ್ ಸಕ್ರಿಯವಾಗಿದೆ — ಇಲ್ಲಿ ಬುಕ್ ಮಾಡಿದ ಸ್ಲಾಟ್‌ಗಳು ಎಲ್ಲಾ ಫೋನ್‌ಗಳಲ್ಲಿ ತಕ್ಷಣ ಕೆಂಪು ಬಣ್ಣದಲ್ಲಿ ಕಾಣಿಸುತ್ತವೆ.'
                      : 'Live Cloud Sync active — bookings made here appear in red on every signed-in phone instantly.'
                    : lang === 'kn'
                      ? 'ಸ್ಥಳೀಯ ಪೂರ್ವವೀಕ್ಷಣೆ ಮಾತ್ರ — ಬೇರೆ ಫೋನ್‌ಗಳಲ್ಲಿ ಲೈವ್ ಸಿಂಕ್ ಮಾಡಲು Google ಮೂಲಕ ಲಾಗಿನ್ ಆಗಿ.'
                      : 'Local preview mode only — sign in with Google to sync red booked slots across different phones.'}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">{t(lang, 'paymentMethodLabel')}</span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    {durationHours} hr × {formatInr(hourlyRate)} ={' '}
                    <strong className="text-base text-slate-900">{formatInr(estimatedFee)}</strong>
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
                    placeholder="Last 4 digits only (Demo)"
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
