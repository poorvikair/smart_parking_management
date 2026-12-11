import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { CheckCircle2, Cpu, LogIn, LogOut, QrCode } from 'lucide-react';
import type { Lang, ParkingLocationItem, ParkingSlotItem, QrPassItem } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';

interface Props {
  lang: Lang;
  onDataUpdated: () => void;
}

interface OperatorBookingRow {
  id: number;
  bookingCode: string;
  vehicleNumber: string;
  vehicleType: string;
  bookingDate: string;
  entryTime: string;
  exitTime: string;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  slotCode: string;
  qrPass: QrPassItem | null;
}

export function OperatorDashboard({ lang, onDataUpdated }: Props) {
  const [selectedLocId, setSelectedLocId] = useState<number | undefined>(undefined);
  const [location, setLocation] = useState<ParkingLocationItem | null>(null);
  const [allLocations, setAllLocations] = useState<ParkingLocationItem[]>([]);
  const [slots, setSlots] = useState<ParkingSlotItem[]>([]);
  const [bookings, setBookings] = useState<OperatorBookingRow[]>([]);
  const [qrInput, setQrInput] = useState('');
  const [verifiedResult, setVerifiedResult] = useState<{
    qrPass: QrPassItem;
    booking: OperatorBookingRow;
  } | null>(null);
  const [sensorId, setSensorId] = useState('');
  const [sensorStatus, setSensorStatus] = useState<'AVAILABLE' | 'OCCUPIED' | 'OUT_OF_SERVICE'>('OCCUPIED');
  const [iotMessage, setIotMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadOperator = useCallback(async (locId?: number) => {
    setError(null);
    try {
      const url = locId ? `/api/operator/dashboard?locationId=${locId}` : '/api/operator/dashboard';
      const data = await apiFetch<{
        location: ParkingLocationItem;
        allLocations: ParkingLocationItem[];
        slots: ParkingSlotItem[];
        bookings: OperatorBookingRow[];
      }>(url);
      setLocation(data.location);
      setAllLocations(data.allLocations);
      setSlots(data.slots);
      setBookings(data.bookings);
      if (data.slots.length > 0) {
        setSensorId((prev) => prev || data.slots[0].sensorId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load operator console.');
    }
  }, []);

  useEffect(() => {
    void loadOperator(selectedLocId);
  }, [loadOperator, selectedLocId]);

  const handleVerifyQr = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setVerifiedResult(null);
    try {
      const res = await apiFetch<{ qrPass: QrPassItem; booking: OperatorBookingRow }>(
        '/api/operator/verify-qr',
        {
          method: 'POST',
          body: JSON.stringify({ code: qrInput }),
        }
      );
      setVerifiedResult(res);
      await loadOperator(location?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Verification failed.');
    }
  };

  const handleEntry = async (bookingId: number) => {
    await apiFetch(`/api/operator/bookings/${bookingId}/entry`, { method: 'POST' });
    await loadOperator(location?.id);
    onDataUpdated();
  };

  const handleExit = async (bookingId: number) => {
    await apiFetch(`/api/operator/bookings/${bookingId}/exit`, { method: 'POST' });
    await loadOperator(location?.id);
    onDataUpdated();
  };

  const handleToggleSlot = async (slot: ParkingSlotItem) => {
    const nextStatus =
      slot.status === 'AVAILABLE'
        ? 'OCCUPIED'
        : slot.status === 'OCCUPIED'
          ? 'OUT_OF_SERVICE'
          : 'AVAILABLE';
    await apiFetch(`/api/operator/slots/${slot.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: nextStatus }),
    });
    await loadOperator(location?.id);
    onDataUpdated();
  };

  const handleSimulateSensor = async (e: FormEvent) => {
    e.preventDefault();
    setIotMessage(null);
    try {
      const res = await apiFetch<{ sensorId: string; slotCode: string; newStatus: string }>(
        '/api/iot/sensor-update',
        {
          method: 'POST',
          body: JSON.stringify({
            sensorId,
            locationId: location?.id,
            status: sensorStatus,
            batteryPct: 94,
          }),
        }
      );
      setIotMessage(`Sensor ${res.sensorId} (${res.slotCode}) updated -> ${res.newStatus}`);
      await loadOperator(location?.id);
      onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sensor update failed.');
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t(lang, 'operatorTitle')}</h1>
          <p className="text-sm text-slate-500 mt-1">
            {location ? (lang === 'kn' ? location.nameKn : location.nameEn) : ''}
          </p>
        </div>

        <select
          value={location?.id ?? ''}
          onChange={(e) => {
            const id = Number(e.target.value);
            setSelectedLocId(id);
            setSensorId('');
          }}
          className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium"
        >
          {allLocations.map((l) => (
            <option key={l.id} value={l.id}>
              {l.locality} — {lang === 'kn' ? l.nameKn : l.nameEn}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-bold text-slate-900">
              Live Slot Control ({location?.availableSlots ?? 0}/{location?.totalSlots ?? 0}{' '}
              {t(lang, 'available')})
            </h2>
            <span className="text-xs text-slate-500">Click any bay to cycle status</span>
          </div>

          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5">
            {slots.map((slot) => (
              <button
                key={slot.id}
                onClick={() => handleToggleSlot(slot)}
                className={`p-2.5 rounded-lg border text-left transition-colors ${
                  slot.status === 'AVAILABLE'
                    ? 'bg-emerald-50 border-emerald-400 text-emerald-950'
                    : slot.status === 'OCCUPIED'
                      ? 'bg-red-50 border-red-300 text-red-950'
                      : slot.status === 'RESERVED'
                        ? 'bg-amber-50 border-amber-300 text-amber-950'
                        : 'bg-slate-100 border-slate-300 text-slate-600'
                }`}
              >
                <div className="text-xs font-mono font-bold">{slot.slotCode}</div>
                <div className="text-[10px] mt-0.5 truncate">{slot.status}</div>
                <div className="text-[10px] font-mono opacity-75 truncate">{slot.sensorId}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-emerald-700" />
              <span>{t(lang, 'verifyQrTitle')}</span>
            </h2>
            <form onSubmit={handleVerifyQr} className="space-y-2.5">
              <input
                type="text"
                required
                value={qrInput}
                onChange={(e) => setQrInput(e.target.value)}
                placeholder="BLR-2026-8410 or NP-QR-..."
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
              >
                {t(lang, 'verifyBtn')}
              </button>
            </form>
            {verifiedResult && (
              <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs space-y-1">
                <div className="font-bold text-emerald-900 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Pass Verified · {verifiedResult.qrPass.slotCode}</span>
                </div>
                <p>{verifiedResult.qrPass.customerName}</p>
                <p className="font-mono">{verifiedResult.qrPass.vehicleNumber}</p>
                <p>Payment: {verifiedResult.qrPass.paymentStatus}</p>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <Cpu className="w-4 h-4 text-emerald-700" />
              <span>{t(lang, 'iotSimulatorTitle')}</span>
            </h2>
            <form onSubmit={handleSimulateSensor} className="space-y-2.5">
              <select
                value={sensorId}
                onChange={(e) => setSensorId(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 bg-white"
              >
                {slots.map((s) => (
                  <option key={s.id} value={s.sensorId}>
                    {s.sensorId} ({s.slotCode})
                  </option>
                ))}
              </select>
              <select
                value={sensorStatus}
                onChange={(e) =>
                  setSensorStatus(e.target.value as 'AVAILABLE' | 'OCCUPIED' | 'OUT_OF_SERVICE')
                }
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              >
                <option value="OCCUPIED">OCCUPIED (Vehicle Detected)</option>
                <option value="AVAILABLE">AVAILABLE (Bay Cleared)</option>
                <option value="OUT_OF_SERVICE">OUT_OF_SERVICE (Maintenance)</option>
              </select>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800"
              >
                Push ESP32 Sensor Event
              </button>
            </form>
            {iotMessage && <p className="text-xs text-emerald-700 font-mono">{iotMessage}</p>}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5">
        <h2 className="text-base font-bold text-slate-900 mb-4">Gate Operations & Reservations</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4">Booking ID</th>
                <th className="py-2.5 pr-4">Slot</th>
                <th className="py-2.5 pr-4">Vehicle</th>
                <th className="py-2.5 pr-4">Window</th>
                <th className="py-2.5 pr-4">Status</th>
                <th className="py-2.5 pr-4">Amount</th>
                <th className="py-2.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {bookings.map((b) => (
                <tr key={b.id} className="hover:bg-slate-50/70">
                  <td className="py-3 pr-4 font-mono font-semibold text-slate-900">{b.bookingCode}</td>
                  <td className="py-3 pr-4 font-mono">{b.slotCode}</td>
                  <td className="py-3 pr-4 font-mono">{b.vehicleNumber}</td>
                  <td className="py-3 pr-4 tabular-nums">
                    {b.bookingDate} {b.entryTime}–{b.exitTime}
                  </td>
                  <td className="py-3 pr-4 font-semibold">{b.status}</td>
                  <td className="py-3 pr-4 tabular-nums">₹{b.totalAmount}</td>
                  <td className="py-3 text-right space-x-2 whitespace-nowrap">
                    {b.status === 'CONFIRMED' && (
                      <button
                        onClick={() => handleEntry(b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
                      >
                        <LogIn className="w-3 h-3" />
                        {t(lang, 'recordEntry')}
                      </button>
                    )}
                    {(b.status === 'CHECKED_IN' || b.status === 'CONFIRMED') && (
                      <button
                        onClick={() => handleExit(b.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 text-white font-semibold hover:bg-slate-800"
                      >
                        <LogOut className="w-3 h-3" />
                        {t(lang, 'recordExit')}
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
