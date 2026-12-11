import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar } from 'react-chartjs-2';
import { Bell, Car, QrCode, XCircle } from 'lucide-react';
import type { BookingRecord, Lang, UserProfile } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import { apiFetch } from '../lib/api.ts';

ChartJS.register(CategoryScale, LinearScale, BarElement, Title, Tooltip, Legend);

interface Props {
  user: UserProfile;
  lang: Lang;
  onRequireRefresh: () => void;
}

interface SummaryResponse {
  stats: {
    totalBookings: number;
    activeBookings: number;
    totalSpent: number;
    savedVehicles: number;
  };
  vehicles: Array<{ id: number; registrationNumber: string; vehicleType: string; modelName: string | null }>;
  notifications: Array<{
    id: number;
    titleKn: string;
    titleEn: string;
    messageKn: string;
    messageEn: string;
    isRead: boolean;
    createdAt: string;
  }>;
}

export function CustomerDashboard({ user, lang, onRequireRefresh }: Props) {
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [summary, setSummary] = useState<SummaryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeQrBooking, setActiveQrBooking] = useState<BookingRecord | null>(null);
  const [newReg, setNewReg] = useState('');
  const [newType, setNewType] = useState<'TWO_WHEELER' | 'FOUR_WHEELER'>('FOUR_WHEELER');
  const [newModel, setNewModel] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [bRes, sRes] = await Promise.all([
        apiFetch<{ bookings: BookingRecord[] }>('/api/bookings/my'),
        apiFetch<SummaryResponse>('/api/customer/summary'),
      ]);
      setBookings(bRes.bookings);
      setSummary(sRes);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleCancel = async (id: number) => {
    try {
      await apiFetch(`/api/bookings/${id}/cancel`, { method: 'POST' });
      await loadData();
      onRequireRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed');
    }
  };

  const handleAddVehicle = async (e: FormEvent) => {
    e.preventDefault();
    if (!newReg.trim()) return;
    try {
      await apiFetch('/api/vehicles', {
        method: 'POST',
        body: JSON.stringify({
          registrationNumber: newReg.trim().toUpperCase(),
          vehicleType: newType,
          modelName: newModel.trim() || 'Bengaluru Commute',
        }),
      });
      setNewReg('');
      setNewModel('');
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add vehicle');
    }
  };

  const chartData = {
    labels: bookings.slice(0, 6).map((b) => b.bookingCode),
    datasets: [
      {
        label: lang === 'kn' ? 'ಪಾರ್ಕಿಂಗ್ ವೆಚ್ಚ (₹)' : 'Parking Expense (₹)',
        data: bookings.slice(0, 6).map((b) => (b.status === 'CANCELLED' ? 0 : b.totalAmount)),
        backgroundColor: '#059669',
        borderRadius: 6,
      },
    ],
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {t(lang, 'welcomeUser')}, {user.fullName}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 mt-1">
            {t(lang, 'myBookingsTitle')}
          </h1>
        </div>
        <div className="text-xs text-slate-500 tabular-nums">
          {user.email} · {user.mobile}
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <p className="text-xs text-slate-500">{t(lang, 'activeBookings')}</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                {summary?.stats.activeBookings ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <p className="text-xs text-slate-500">{t(lang, 'parkingHistory')}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {summary?.stats.totalBookings ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <p className="text-xs text-slate-500">{t(lang, 'totalSpent')}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                ₹{summary?.stats.totalSpent ?? 0}
              </p>
            </div>
            <div className="p-5 rounded-xl bg-white border border-slate-200">
              <p className="text-xs text-slate-500">{t(lang, 'savedVehicles')}</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {summary?.stats.savedVehicles ?? 0}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-5">
              <h2 className="text-base font-bold text-slate-900 mb-4">{t(lang, 'parkingHistory')}</h2>
              {bookings.length === 0 ? (
                <p className="text-sm text-slate-500 py-8 text-center">
                  {lang === 'kn' ? 'ಇನ್ನೂ ಯಾವುದೇ ಬುಕ್ಕಿಂಗ್‌ಗಳಿಲ್ಲ.' : 'No bookings recorded yet.'}
                </p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {bookings.map((b) => (
                    <div
                      key={b.id}
                      className="py-4 flex flex-wrap items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span>
                            {b.location ? (lang === 'kn' ? b.location.nameKn : b.location.nameEn) : 'Bengaluru Hub'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono text-xs text-slate-600">{b.slot?.slotCode ?? '-'}</span>
                        </div>
                        <div className="text-xs text-slate-500 tabular-nums flex flex-wrap items-center gap-2">
                          <span className="font-mono">{b.bookingCode}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono">{b.vehicleNumber}</span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {b.bookingDate} ({b.entryTime}–{b.exitTime})
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-slate-800">₹{b.totalAmount}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span
                          className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
                            b.status === 'CONFIRMED' || b.status === 'CHECKED_IN'
                              ? 'bg-emerald-50 text-emerald-800'
                              : b.status === 'CANCELLED'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {b.status}
                        </span>
                        {b.qrDataUrl && b.status !== 'CANCELLED' && (
                          <button
                            onClick={() => setActiveQrBooking(b)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                          >
                            <QrCode className="w-3.5 h-3.5 text-emerald-700" />
                            QR Pass
                          </button>
                        )}
                        {b.status === 'CONFIRMED' && (
                          <button
                            onClick={() => handleCancel(b.id)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 text-xs font-semibold text-red-700 hover:bg-red-50"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            {t(lang, 'cancelBooking')}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="space-y-6">
              <div className="bg-white rounded-xl border border-slate-200 p-5">
                <h3 className="text-sm font-bold text-slate-900 mb-3">{t(lang, 'totalSpent')}</h3>
                <div className="h-44">
                  <Bar
                    data={chartData}
                    options={{
                      responsive: true,
                      maintainAspectRatio: false,
                      plugins: { legend: { display: false } },
                    }}
                  />
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-3">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Car className="w-4 h-4 text-emerald-700" />
                  <span>{t(lang, 'savedVehicles')}</span>
                </h3>
                <div className="space-y-2">
                  {summary?.vehicles.map((v) => (
                    <div
                      key={v.id}
                      className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-0"
                    >
                      <span className="font-mono font-semibold text-slate-800">{v.registrationNumber}</span>
                      <span className="text-slate-500">{v.modelName}</span>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleAddVehicle} className="pt-2 space-y-2">
                  <input
                    type="text"
                    value={newReg}
                    onChange={(e) => setNewReg(e.target.value)}
                    placeholder="KA-03-MN-1122"
                    className="w-full px-3 py-1.5 text-xs font-mono rounded-lg border border-slate-300"
                  />
                  <div className="flex gap-2">
                    <select
                      value={newType}
                      onChange={(e) =>
                        setNewType(e.target.value === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'FOUR_WHEELER')
                      }
                      className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-slate-300 bg-white"
                    >
                      <option value="FOUR_WHEELER">{t(lang, 'fourWheeler')}</option>
                      <option value="TWO_WHEELER">{t(lang, 'twoWheeler')}</option>
                    </select>
                    <input
                      type="text"
                      value={newModel}
                      onChange={(e) => setNewModel(e.target.value)}
                      placeholder="Model"
                      className="flex-1 px-2 py-1.5 text-xs rounded-lg border border-slate-300"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-1.5 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800"
                  >
                    + Add Vehicle
                  </button>
                </form>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-2.5">
                <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                  <Bell className="w-4 h-4 text-emerald-700" />
                  <span>{t(lang, 'notificationsTitle')}</span>
                </h3>
                {summary?.notifications.map((n) => (
                  <div key={n.id} className="text-xs py-2 border-b border-slate-100 last:border-0">
                    <p className="font-semibold text-slate-800">{lang === 'kn' ? n.titleKn : n.titleEn}</p>
                    <p className="text-slate-500 mt-0.5">{lang === 'kn' ? n.messageKn : n.messageEn}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {activeQrBooking && activeQrBooking.qrDataUrl && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 p-6 max-w-sm w-full space-y-4 text-center">
            <h3 className="text-base font-bold text-slate-900">{t(lang, 'qrPassTitle')}</h3>
            <img
              src={activeQrBooking.qrDataUrl}
              alt="QR Pass"
              className="w-48 h-48 mx-auto border border-slate-200 rounded-xl p-2"
            />
            <div className="text-xs text-slate-600 space-y-1">
              <p className="font-mono font-bold text-slate-900">{activeQrBooking.bookingCode}</p>
              <p>
                {activeQrBooking.vehicleNumber} · Slot {activeQrBooking.slot?.slotCode}
              </p>
              <p className="font-mono text-[11px] text-slate-400">
                Token: {activeQrBooking.qrPass?.qrToken}
              </p>
            </div>
            <button
              onClick={() => setActiveQrBooking(null)}
              className="w-full py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
