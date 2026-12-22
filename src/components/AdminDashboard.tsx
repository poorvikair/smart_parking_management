import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
} from 'chart.js';
import { Bar, Line } from 'react-chartjs-2';
import { Plus, ShieldCheck, Trash2, XCircle } from 'lucide-react';
import type {
  Lang,
  ParkingLocationItem,
  ReliabilityReport,
  RescueRequestItem,
} from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import {
  addLocationLocal,
  deactivateLocationLocal,
  getAdminOverviewLocal,
  getAllReliabilityReportsLocal,
  getRescueRequestsLocal,
  updateLocationRateLocal,
  verifyRescueRequestLocal,
} from '../lib/parkingStore.ts';
import { formatInr, formatIstTimestamp } from '../lib/locale.ts';

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarElement,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend
);

interface Props {
  lang: Lang;
  onDataUpdated: () => void;
}

interface AdminOverviewResponse {
  metrics: {
    totalCustomers: number;
    totalLocations: number;
    totalSlots: number;
    availableSlots: number;
    occupiedSlots: number;
    reservedSlots: number;
    activeReservations: number;
    totalRevenue: number;
  };
  revenueByLocality: Array<{ locality: string; revenue: number; occupancyPct: number }>;
  reports: {
    daily: number[];
    weekly: number[];
    monthly: number[];
  };
  locations: ParkingLocationItem[];
  customers: Array<{ id: number; fullName: string; email: string; mobile: string }>;
  bookings: Array<{
    id: number;
    bookingCode: string;
    customerName: string;
    locationName: string;
    vehicleNumber: string;
    totalAmount: number;
    status: string;
    paymentStatus: string;
  }>;
}

export function AdminDashboard({ lang, onDataUpdated }: Props) {
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [reportPeriod, setReportPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [tab, setTab] = useState<'locations' | 'parkrescue' | 'reliability' | 'bookings' | 'customers'>('locations');
  const [rescueList, setRescueList] = useState<RescueRequestItem[]>([]);
  const [reliabilityList, setReliabilityList] = useState<ReliabilityReport[]>([]);
  const [nameEn, setNameEn] = useState('');
  const [nameKn, setNameKn] = useState('');
  const [locality, setLocality] = useState('');
  const [addressEn, setAddressEn] = useState('');
  const [twoWheelerRate, setTwoWheelerRate] = useState(20);
  const [fourWheelerRate, setFourWheelerRate] = useState(40);
  const [totalSlots, setTotalSlots] = useState(12);
  const [error, setError] = useState<string | null>(null);

  const loadOverview = useCallback(() => {
    setError(null);
    try {
      const res = getAdminOverviewLocal();
      setData(res);
      setRescueList(getRescueRequestsLocal());
      setReliabilityList(getAllReliabilityReportsLocal());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load admin data.');
    }
  }, []);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleCreateLocation = (e: FormEvent) => {
    e.preventDefault();
    try {
      addLocationLocal({
        nameEn,
        nameKn: nameKn || nameEn,
        locality,
        addressEn,
        twoWheelerRate,
        fourWheelerRate,
        totalSlots,
      });
      setNameEn('');
      setNameKn('');
      setLocality('');
      setAddressEn('');
      loadOverview();
      onDataUpdated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add location.');
    }
  };

  const handleUpdateRate = (loc: ParkingLocationItem, delta: number) => {
    updateLocationRateLocal(loc.id, delta);
    loadOverview();
    onDataUpdated();
  };

  const handleDeleteLoc = (id: number) => {
    deactivateLocationLocal(id);
    loadOverview();
    onDataUpdated();
  };

  if (!data) {
    return (
      <div className="space-y-4">
        {error ? (
          <div className="p-4 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">{error}</div>
        ) : (
          <div className="h-48 rounded-xl bg-slate-200/70 animate-pulse" />
        )}
      </div>
    );
  }

  const localityChart = {
    labels: data.revenueByLocality.map((r) => r.locality),
    datasets: [
      {
        label: 'Revenue (₹)',
        data: data.revenueByLocality.map((r) => r.revenue),
        backgroundColor: '#0F172A',
        borderRadius: 6,
      },
    ],
  };

  const periodLabels =
    reportPeriod === 'daily'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : reportPeriod === 'weekly'
        ? ['Week 1', 'Week 2', 'Week 3', 'Week 4']
        : ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const trendChart = {
    labels: periodLabels,
    datasets: [
      {
        label: 'Parking Revenue (₹)',
        data: data.reports[reportPeriod],
        borderColor: '#059669',
        backgroundColor: 'rgba(5, 150, 105, 0.12)',
        tension: 0.3,
      },
    ],
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-200 pb-5">
        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{t(lang, 'adminTitle')}</h1>
        <p className="text-sm text-slate-500 mt-1">
          Bengaluru Network Operations, Tariffs, Revenue Reports & Hub Management
        </p>
      </div>

      {error && (
        <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">{error}</div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Customers</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{data.metrics.totalCustomers}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Locations</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{data.metrics.totalLocations}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Total Slots</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{data.metrics.totalSlots}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">{t(lang, 'available')}</p>
          <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">{data.metrics.availableSlots}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">{t(lang, 'occupied')}</p>
          <p className="text-2xl font-bold text-red-700 mt-1 tabular-nums">{data.metrics.occupiedSlots}</p>
        </div>
        <div className="p-4 rounded-xl bg-white border border-slate-200">
          <p className="text-xs text-slate-500">Total Revenue</p>
          <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">₹{data.metrics.totalRevenue}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <h2 className="text-sm font-bold text-slate-900 mb-4">Revenue by Bengaluru Locality</h2>
          <div className="h-60">
            <Bar data={localityChart} options={{ responsive: true, maintainAspectRatio: false }} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h2 className="text-sm font-bold text-slate-900">Revenue Report</h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              {(['daily', 'weekly', 'monthly'] as const).map((p) => (
                <button
                  key={p}
                  onClick={() => setReportPeriod(p)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md capitalize ${
                    reportPeriod === p ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>
          <div className="h-60">
            <Line data={trendChart} options={{ responsive: true, maintainAspectRatio: false }} />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['locations', 'Locations'],
                ['parkrescue', 'ParkRescue Queue'],
                ['reliability', 'Reliability Index'],
                ['bookings', 'Bookings'],
                ['customers', 'Customers'],
              ] as const
            ).map(([tKey, label]) => (
              <button
                key={tKey}
                onClick={() => setTab(tKey)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md whitespace-nowrap ${
                  tab === tKey ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'locations' && (
          <div className="space-y-6">
            <form onSubmit={handleCreateLocation} className="grid grid-cols-1 md:grid-cols-6 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">
              <input
                type="text"
                required
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                placeholder="Hub Name (English)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                value={nameKn}
                onChange={(e) => setNameKn(e.target.value)}
                placeholder="ಹೆಸರು (ಕನ್ನಡ)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                required
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                placeholder="Locality (e.g. HSR Layout)"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <input
                type="text"
                required
                value={addressEn}
                onChange={(e) => setAddressEn(e.target.value)}
                placeholder="Address"
                className="px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white"
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  value={twoWheelerRate}
                  onChange={(e) => setTwoWheelerRate(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  title="2W Rate"
                />
                <input
                  type="number"
                  value={fourWheelerRate}
                  onChange={(e) => setFourWheelerRate(Number(e.target.value))}
                  className="w-1/2 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  title="4W Rate"
                />
              </div>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={totalSlots}
                  onChange={(e) => setTotalSlots(Number(e.target.value))}
                  className="w-16 px-2 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                  title="Slots"
                />
                <button
                  type="submit"
                  className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Hub
                </button>
              </div>
            </form>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Location</th>
                    <th className="py-2 pr-4">Locality</th>
                    <th className="py-2 pr-4">Available</th>
                    <th className="py-2 pr-4">2W / 4W Rate</th>
                    <th className="py-2 text-right">Manage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.locations.map((loc) => (
                    <tr key={loc.id}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {lang === 'kn' ? loc.nameKn : loc.nameEn}
                      </td>
                      <td className="py-2.5 pr-4 text-slate-600">{loc.locality}</td>
                      <td className="py-2.5 pr-4 tabular-nums">
                        {loc.availableSlots}/{loc.totalSlots}
                      </td>
                      <td className="py-2.5 pr-4 tabular-nums">
                        ₹{loc.twoWheelerRate} / ₹{loc.fourWheelerRate}
                      </td>
                      <td className="py-2.5 text-right space-x-2 whitespace-nowrap">
                        <button
                          onClick={() => handleUpdateRate(loc, 5)}
                          className="px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50"
                        >
                          +₹5
                        </button>
                        <button
                          onClick={() => handleUpdateRate(loc, -5)}
                          className="px-2 py-1 rounded-md border border-slate-200 hover:bg-slate-50"
                        >
                          -₹5
                        </button>
                        <button
                          onClick={() => handleDeleteLoc(loc.id)}
                          aria-label="Deactivate"
                          className="p-1 text-red-600 hover:bg-red-50 rounded-md inline-flex"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'parkrescue' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Review pending customer failure reports. Verifying an incident updates the facility Reliability
              Index and unlocks ranked atomic replacement transfers.
            </p>
            {rescueList.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">
                No ParkRescue incidents reported yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-4">Rescue ID</th>
                      <th className="py-2 pr-4">Hub · Slot</th>
                      <th className="py-2 pr-4">Reason</th>
                      <th className="py-2 pr-4">Status</th>
                      <th className="py-2 pr-4">Price Protection</th>
                      <th className="py-2 pr-4">Reported (IST)</th>
                      <th className="py-2 text-right">Verify</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 tabular-nums">
                    {rescueList.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4 font-mono font-semibold">{r.rescueCode}</td>
                        <td className="py-2.5 pr-4">
                          {r.locality} · {r.originalSlotCode}
                          {r.replacementSlotCode ? ` → ${r.replacementSlotCode}` : ''}
                        </td>
                        <td className="py-2.5 pr-4">{r.reasonLabel}</td>
                        <td className="py-2.5 pr-4 font-semibold">{r.status}</td>
                        <td className="py-2.5 pr-4">
                          {r.compensationCreditInr > 0
                            ? `Credit ${formatInr(r.compensationCreditInr)}`
                            : r.refundCreditInr > 0
                              ? `Refund ${formatInr(r.refundCreditInr)}`
                              : '₹0'}
                        </td>
                        <td className="py-2.5 pr-4 text-slate-500">
                          {formatIstTimestamp(r.reportedAtIst)}
                        </td>
                        <td className="py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          {r.status === 'PENDING_VERIFICATION' ? (
                            <>
                              <button
                                onClick={() => {
                                  verifyRescueRequestLocal(r.id, true, false, 'Approved by Demo Admin');
                                  loadOverview();
                                  onDataUpdated();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-700 text-white font-semibold hover:bg-emerald-800"
                              >
                                <ShieldCheck className="w-3 h-3" />
                                Verify
                              </button>
                              <button
                                onClick={() => {
                                  verifyRescueRequestLocal(r.id, false, false, 'Rejected by Demo Admin');
                                  loadOverview();
                                  onDataUpdated();
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-red-200 text-red-700 font-semibold hover:bg-red-50"
                              >
                                <XCircle className="w-3 h-3" />
                                Reject
                              </button>
                            </>
                          ) : (
                            <span className="text-slate-400">{r.verifiedBy ?? 'Closed'}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {tab === 'reliability' && (
          <div className="space-y-4">
            <p className="text-xs text-slate-500">
              Transparent Parking Reliability Index: Fulfilment (80 pts) + Recovery Effectiveness (20 pts)
              − Repeated Incident Penalty (up to 25 pts). Facilities with fewer than 5 recorded events show
              &ldquo;Insufficient data&rdquo;.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4">Facility</th>
                    <th className="py-2 pr-4">Completed</th>
                    <th className="py-2 pr-4">Verified Failures</th>
                    <th className="py-2 pr-4">Recoveries</th>
                    <th className="py-2 pr-4">Repeated Issues</th>
                    <th className="py-2 pr-4">Score</th>
                    <th className="py-2">Calculation</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {reliabilityList.map((rel) => (
                    <tr key={rel.facilityId}>
                      <td className="py-2.5 pr-4 font-semibold text-slate-900">
                        {lang === 'kn' ? rel.facilityNameKn : rel.facilityNameEn}
                      </td>
                      <td className="py-2.5 pr-4">{rel.completedReservations}</td>
                      <td className="py-2.5 pr-4">{rel.verifiedFailures}</td>
                      <td className="py-2.5 pr-4">{rel.successfulRecoveries}</td>
                      <td className="py-2.5 pr-4">{rel.repeatedAvailabilityIncidents}</td>
                      <td className="py-2.5 pr-4 font-bold">
                        {rel.score === null ? (
                          <span className="text-slate-500 font-medium">{t(lang, 'insufficientData')}</span>
                        ) : (
                          <span
                            className={
                              rel.score >= 85
                                ? 'text-emerald-700'
                                : rel.score >= 65
                                  ? 'text-amber-700'
                                  : 'text-red-700'
                            }
                          >
                            {rel.score}/100
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 text-[11px] font-mono text-slate-500">
                        {rel.formulaExplanation}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {tab === 'bookings' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Code</th>
                  <th className="py-2 pr-4">Customer</th>
                  <th className="py-2 pr-4">Hub</th>
                  <th className="py-2 pr-4">Vehicle</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2 pr-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.bookings.map((b) => (
                  <tr key={b.id}>
                    <td className="py-2.5 pr-4 font-mono font-semibold">{b.bookingCode}</td>
                    <td className="py-2.5 pr-4">{b.customerName}</td>
                    <td className="py-2.5 pr-4">{b.locationName}</td>
                    <td className="py-2.5 pr-4 font-mono">{b.vehicleNumber}</td>
                    <td className="py-2.5 pr-4 tabular-nums">₹{b.totalAmount}</td>
                    <td className="py-2.5 pr-4">{b.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'customers' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Email</th>
                  <th className="py-2 pr-4">Mobile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.customers.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2.5 pr-4 font-semibold">{c.fullName}</td>
                    <td className="py-2.5 pr-4">{c.email}</td>
                    <td className="py-2.5 pr-4 font-mono">{c.mobile}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
