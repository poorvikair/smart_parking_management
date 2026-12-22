import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Filler,
  Tooltip,
  Legend,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import {
  Car,
  Compass,
  ExternalLink,
  Languages,
  LifeBuoy,
  LogOut,
  MapPin,
  Search,
  Shield,
  Ticket,
  TrendingUp,
  User,
} from 'lucide-react';
import type {
  BackendConnectionMode,
  Lang,
  ParkingLocationItem,
  UserProfile,
} from './types/parking.ts';
import { t } from './i18n/translations.ts';
import {
  PARKING_STORAGE_KEY,
  getCurrentUser,
  getLocationSlotsLocal,
  getSmartInsightsLocal,
  logoutLocal,
  queryLocationsLocal,
  updatePreferredLanguageLocal,
} from './lib/parkingStore.ts';
import { auth, logOutFirebase } from './lib/firebase.ts';
import {
  makeSlotKey,
  subscribeCloudSlotStates,
  subscribeCloudUserBookings,
  upsertCloudUserProfile,
  type CloudBookingDoc,
  type CloudSlotState,
} from './lib/cloudParkingSync.ts';
import { getJavaApiBaseUrl, probeJavaBackend } from './lib/javaApiClient.ts';
import { formatInr } from './lib/locale.ts';
import { BengaluruParkingMap } from './components/BengaluruParkingMap.tsx';
import { BookingModal } from './components/BookingModal.tsx';
import { WelcomeScreen } from './components/WelcomeScreen.tsx';
import { LoginScreen } from './components/LoginScreen.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { OperatorDashboard } from './components/OperatorDashboard.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { ParkRescueCenter } from './components/ParkRescueCenter.tsx';
import { ParkingAssistant } from './components/ParkingAssistant.tsx';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Filler, Tooltip, Legend);

type AppStage = 'intro' | 'login' | 'app';
type ActiveView = 'home' | 'bookings' | 'rescue' | 'insights' | 'operator' | 'admin';

const POPULAR_LOCALITIES = [
  'Jayanagar',
  'Koramangala',
  'Indiranagar',
  'Whitefield',
  'Electronic City',
  'BTM Layout',
];

interface SmartInsightsData {
  peakHours: Array<{ hour: string; occupancyPct: number }>;
  corridorForecast: Array<{
    corridor: string;
    currentLoadPct: number;
    predictedNext2HrPct: number;
    trend: string;
  }>;
  recommendedHubs: ParkingLocationItem[];
}

export default function App() {
  const [lang, setLang] = useState<Lang>('kn');
  const [appStage, setAppStage] = useState<AppStage>(() => (getCurrentUser() ? 'app' : 'intro'));
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudUser, setCloudUser] = useState<FirebaseUser | null>(null);
  const [cloudSlotStates, setCloudSlotStates] = useState<Record<string, CloudSlotState>>({});
  const [cloudBookings, setCloudBookings] = useState<CloudBookingDoc[]>([]);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const [assistantOpen, setAssistantOpen] = useState(false);
  const [backendMode, setBackendMode] = useState<BackendConnectionMode>('DEMO_MODE');
  const [focusedRescueId, setFocusedRescueId] = useState<number | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [vehicleFilter, setVehicleFilter] = useState<'ALL' | 'TWO_WHEELER' | 'FOUR_WHEELER'>('ALL');
  const [searchDate, setSearchDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [entryTime, setEntryTime] = useState('10:00');
  const [exitTime, setExitTime] = useState('13:00');
  const [displayMode, setDisplayMode] = useState<'grid' | 'map'>('grid');

  const [locations, setLocations] = useState<ParkingLocationItem[]>([]);
  const [loadingLocations, setLoadingLocations] = useState(true);
  const [locationsError, setLocationsError] = useState<string | null>(null);
  const [bookingLocation, setBookingLocation] = useState<ParkingLocationItem | null>(null);
  const [insights, setInsights] = useState<SmartInsightsData | null>(null);

  const checkJavaBackend = useCallback(async () => {
    const mode = await probeJavaBackend();
    setBackendMode(mode);
  }, []);

  useEffect(() => {
    void checkJavaBackend();
  }, [checkJavaBackend]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    const current = getCurrentUser();
    setUser(current);
    if (current?.preferredLanguage === 'en' || current?.preferredLanguage === 'kn') {
      setLang(current.preferredLanguage);
    }
  }, []);

  // Auth readiness gate for Firebase Google Sign-In
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setCloudUser(fbUser);
      setAuthReady(true);
      if (fbUser && fbUser.emailVerified) {
        try {
          const profile = await upsertCloudUserProfile(fbUser, lang);
          setUser(profile);
          setAppStage('app');
        } catch (err) {
          setCloudSyncError(err instanceof Error ? err.message : 'Cloud sign-in sync issue.');
        }
      }
    });
    return unsub;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time cross-phone slot & booking listeners (only when verified Google user is signed in)
  useEffect(() => {
    if (!authReady || !cloudUser || !cloudUser.emailVerified) {
      setCloudSlotStates({});
      setCloudBookings([]);
      return;
    }
    setCloudSyncError(null);
    const unsubSlots = subscribeCloudSlotStates(
      (map) => setCloudSlotStates(map),
      (msg) => setCloudSyncError(msg)
    );
    const unsubBookings = subscribeCloudUserBookings(
      cloudUser.uid,
      (list) => setCloudBookings(list),
      (msg) => setCloudSyncError(msg)
    );
    return () => {
      unsubSlots();
      unsubBookings();
    };
  }, [authReady, cloudUser]);

  const fetchLocations = useCallback(
    (q = '', vType: 'ALL' | 'TWO_WHEELER' | 'FOUR_WHEELER' = 'ALL') => {
      setLoadingLocations(true);
      setLocationsError(null);
      try {
        const res = queryLocationsLocal(q, vType);
        setLocations(res);
      } catch (err) {
        setLocationsError(err instanceof Error ? err.message : 'Unable to load Bengaluru hubs.');
      } finally {
        setLoadingLocations(false);
      }
    },
    []
  );

  const fetchInsights = useCallback(() => {
    setInsights(getSmartInsightsLocal());
  }, []);

  useEffect(() => {
    fetchLocations('', 'ALL');
    fetchInsights();
  }, [fetchLocations, fetchInsights]);

  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === PARKING_STORAGE_KEY || e.key === null) {
        fetchLocations(searchQuery, vehicleFilter);
        fetchInsights();
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [fetchLocations, fetchInsights, searchQuery, vehicleFilter]);

  const handleToggleLanguage = () => {
    const next: Lang = lang === 'kn' ? 'en' : 'kn';
    setLang(next);
    if (user) {
      updatePreferredLanguageLocal(user.id, next);
      setUser({ ...user, preferredLanguage: next });
    }
  };

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    fetchLocations(searchQuery, vehicleFilter);
    const resultsEl = document.getElementById('parking-results');
    resultsEl?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleLocalitySelect = (loc: string) => {
    const next = searchQuery === loc ? '' : loc;
    setSearchQuery(next);
    fetchLocations(next, vehicleFilter);
  };

  const handleLogout = () => {
    logoutLocal();
    void logOutFirebase();
    setCloudUser(null);
    setCloudSlotStates({});
    setCloudBookings([]);
    setUser(null);
    setActiveView('home');
    setAppStage('login');
  };

  const handleAuthSuccess = (loggedInUser: UserProfile) => {
    setUser(loggedInUser);
    if (loggedInUser.preferredLanguage === 'en' || loggedInUser.preferredLanguage === 'kn') {
      setLang(loggedInUser.preferredLanguage);
    }
    if (loggedInUser.roleName === 'ADMIN') setActiveView('admin');
    else if (loggedInUser.roleName === 'OPERATOR') setActiveView('operator');
    else setActiveView('home');
    setAppStage('app');
  };

  const syncedLocations = useMemo(() => {
    if (!cloudUser || Object.keys(cloudSlotStates).length === 0) {
      return locations;
    }
    return locations.map((loc) => {
      const { slots } = getLocationSlotsLocal(loc.id, user?.id ?? null);
      let available = 0;
      let occupied = 0;
      let reserved = 0;
      let outOfService = 0;
      let twoWheelerAvailable = 0;
      let fourWheelerAvailable = 0;

      for (const s of slots) {
        const cloud = cloudSlotStates[makeSlotKey(loc.id, s.slotCode)];
        const st = cloud ? cloud.status : s.status;
        if (st === 'AVAILABLE') {
          available++;
          if (s.vehicleType === 'TWO_WHEELER') twoWheelerAvailable++;
          else fourWheelerAvailable++;
        } else if (st === 'OCCUPIED') {
          occupied++;
        } else if (st === 'RESERVED') {
          reserved++;
        } else {
          outOfService++;
        }
      }

      return {
        ...loc,
        availableSlots: available,
        stats: {
          available,
          occupied,
          reserved,
          outOfService,
          twoWheelerAvailable,
          fourWheelerAvailable,
        },
      };
    });
  }, [locations, cloudUser, cloudSlotStates, user?.id]);

  const totalBays = syncedLocations.reduce((acc, l) => acc + l.totalSlots, 0);
  const totalFree = syncedLocations.reduce((acc, l) => acc + l.availableSlots, 0);

  const peakChartData = insights
    ? {
        labels: insights.peakHours.map((p) => p.hour),
        datasets: [
          {
            label: lang === 'kn' ? 'ಅಂದಾಜು ಪಾರ್ಕಿಂಗ್ ದಟ್ಟಣೆ (%)' : 'Estimated Occupancy (%)',
            data: insights.peakHours.map((p) => p.occupancyPct),
            borderColor: '#059669',
            backgroundColor: 'rgba(5, 150, 105, 0.12)',
            fill: true,
            tension: 0.35,
          },
        ],
      }
    : null;

  if (appStage === 'intro') {
    return (
      <WelcomeScreen
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        onContinueToLogin={() => setAppStage('login')}
        onExploreAsGuest={() => {
          setActiveView('home');
          setAppStage('app');
        }}
      />
    );
  }

  if (appStage === 'login') {
    return (
      <LoginScreen
        lang={lang}
        onToggleLanguage={handleToggleLanguage}
        onBackToIntro={() => setAppStage('intro')}
        onContinueAsGuest={() => {
          setActiveView('home');
          setAppStage('app');
        }}
        onSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 pb-16 md:pb-0 screen-enter">

      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => setActiveView('home')}
            className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {t(lang, 'brand')}
          </button>

          {/* Zone 2: Concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <button
              onClick={() => setActiveView('home')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeView === 'home' ? 'border-emerald-700 text-slate-900 font-semibold' : 'border-transparent'
              }`}
            >
              {t(lang, 'navFind')}
            </button>
            <button
              onClick={() => {
                if (!user) setAppStage('login');
                else setActiveView('bookings');
              }}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeView === 'bookings'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {t(lang, 'navBookings')}
            </button>
            <button
              onClick={() => setActiveView('rescue')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeView === 'rescue'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {t(lang, 'navRescue')}
            </button>
            <button
              onClick={() => setActiveView('insights')}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                activeView === 'insights'
                  ? 'border-emerald-700 text-slate-900 font-semibold'
                  : 'border-transparent'
              }`}
            >
              {t(lang, 'navInsights')}
            </button>
            {(user?.roleName === 'OPERATOR' || user?.roleName === 'ADMIN') && (
              <button
                onClick={() => setActiveView('operator')}
                className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  activeView === 'operator'
                    ? 'border-emerald-700 text-slate-900 font-semibold'
                    : 'border-transparent'
                }`}
              >
                {t(lang, 'navOperator')}
              </button>
            )}
            {user?.roleName === 'ADMIN' && (
              <button
                onClick={() => setActiveView('admin')}
                className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 pb-0.5 border-b-2 ${
                  activeView === 'admin'
                    ? 'border-emerald-700 text-slate-900 font-semibold'
                    : 'border-transparent'
                }`}
              >
                {t(lang, 'navAdmin')}
              </button>
            )}
          </nav>

          {/* Zone 3: Language Switch + Primary Account CTA */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={handleToggleLanguage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              aria-label="Switch Language"
            >
              <Languages className="w-3.5 h-3.5 text-emerald-700" />
              <span>{lang === 'kn' ? 'English' : 'ಕನ್ನಡ'}</span>
            </button>

            {user ? (
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    setActiveView(
                      user.roleName === 'ADMIN'
                        ? 'admin'
                        : user.roleName === 'OPERATOR'
                          ? 'operator'
                          : 'bookings'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 whitespace-nowrap shrink-0"
                >
                  <User className="w-3.5 h-3.5" />
                  <span className="max-w-[110px] truncate">{user.fullName.split(' ')[0]}</span>
                </button>
                <button
                  onClick={handleLogout}
                  title={t(lang, 'navLogout')}
                  aria-label={t(lang, 'navLogout')}
                  className="p-2 rounded-lg border border-slate-200 text-slate-600 hover:text-red-700 hover:bg-red-50 shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                onClick={() => setAppStage('login')}
                className="px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {t(lang, 'navLogin')}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1">
        {cloudSyncError && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900">
              {lang === 'kn'
                ? 'ಲೈವ್ ಸಿಂಕ್ ಸೂಚನೆ: '
                : 'Live sync notice: '}
              {cloudSyncError}
            </div>
          </div>
        )}
        {activeView === 'bookings' && user && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <CustomerDashboard
              user={user}
              cloudUser={cloudUser}
              cloudBookings={cloudBookings}
              locations={syncedLocations}
              lang={lang}
              backendMode={backendMode}
              onRequireRefresh={() => {
                fetchLocations(searchQuery, vehicleFilter);
                fetchInsights();
              }}
              onOpenRescue={(rescueId) => {
                setFocusedRescueId(rescueId);
                setActiveView('rescue');
              }}
            />
          </section>
        )}

        {activeView === 'rescue' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <ParkRescueCenter
              lang={lang}
              backendMode={backendMode}
              isAdmin={user?.roleName === 'ADMIN'}
              initialSelectedRescueId={focusedRescueId}
              onDataUpdated={() => {
                fetchLocations(searchQuery, vehicleFilter);
                fetchInsights();
              }}
              onRecheckBackend={() => void checkJavaBackend()}
            />
          </section>
        )}

        {activeView === 'operator' && (user?.roleName === 'OPERATOR' || user?.roleName === 'ADMIN') && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <OperatorDashboard
              lang={lang}
              onDataUpdated={() => {
                fetchLocations(searchQuery, vehicleFilter);
                fetchInsights();
              }}
            />
          </section>
        )}

        {activeView === 'admin' && user?.roleName === 'ADMIN' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
            <AdminDashboard
              lang={lang}
              onDataUpdated={() => {
                fetchLocations(searchQuery, vehicleFilter);
                fetchInsights();
              }}
            />
          </section>
        )}

        {activeView === 'insights' && (
          <section className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8">
            <div className="border-b border-slate-200 pb-5">
              <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {t(lang, 'smartInsightsTitle')}
              </h1>
              <p className="text-sm text-slate-500 mt-1">{t(lang, 'smartInsightsSub')}</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 bg-white rounded-xl border border-slate-200 p-6">
                <h2 className="text-sm font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-emerald-700" />
                  <span>{lang === 'kn' ? 'ದಿನದ ಪೀಕ್-ಅವರ್ ಬೇಡಿಕೆ' : 'Bengaluru Peak-Hour Demand Curve'}</span>
                </h2>
                <div className="h-72">
                  {peakChartData && (
                    <Line
                      data={peakChartData}
                      options={{
                        responsive: true,
                        maintainAspectRatio: false,
                        scales: { y: { min: 0, max: 100 } },
                      }}
                    />
                  )}
                </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
                <h2 className="text-sm font-bold text-slate-900">
                  {lang === 'kn' ? 'ಕಾರಿಡಾರ್ ಮುನ್ಸೂಚನೆ (ಮುಂದಿನ 2 ಗಂಟೆ)' : 'Corridor Forecast (Next 2 Hours)'}
                </h2>
                <div className="divide-y divide-slate-100">
                  {insights?.corridorForecast.map((c) => (
                    <div key={c.corridor} className="py-3 space-y-1">
                      <div className="flex items-center justify-between text-xs font-semibold text-slate-900">
                        <span>{c.corridor}</span>
                        <span className="tabular-nums text-emerald-700">{c.predictedNext2HrPct}%</span>
                      </div>
                      <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            c.predictedNext2HrPct >= 85
                              ? 'bg-red-600'
                              : c.predictedNext2HrPct >= 70
                                ? 'bg-amber-500'
                                : 'bg-emerald-600'
                          }`}
                          style={{ width: `${c.predictedNext2HrPct}%` }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Current: {c.currentLoadPct}% · Trend: {c.trend}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {activeView === 'home' && (
          <>
            {/* Hero Section */}
            <section className="bg-white border-b border-slate-200">
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 lg:py-14">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
                  <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
                    <div className="space-y-4">
                      <p className="text-xs font-semibold text-emerald-800 tracking-wide">
                        {t(lang, 'heroKicker')}
                      </p>
                      <h1 className="text-3xl sm:text-4xl lg:text-[2.75rem] font-extrabold text-slate-900 tracking-tight leading-[1.15] text-balance max-w-2xl">
                        {t(lang, 'heroTitle')}
                      </h1>
                      <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                        {t(lang, 'heroSubtitle')}
                      </p>
                    </div>

                    {/* Search Form */}
                    <form
                      onSubmit={handleSearchSubmit}
                      className="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200 space-y-3.5"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                        <div className="sm:col-span-7 relative">
                          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder={t(lang, 'searchPlaceholder')}
                            className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600"
                          />
                        </div>
                        <div className="sm:col-span-5 flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                          {(
                            [
                              ['ALL', t(lang, 'allVehicles')],
                              ['TWO_WHEELER', '2W'],
                              ['FOUR_WHEELER', '4W'],
                            ] as const
                          ).map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => {
                                setVehicleFilter(val);
                                fetchLocations(searchQuery, val);
                              }}
                              className={`flex-1 py-1.5 px-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                                vehicleFilter === val
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'text-slate-600 hover:text-slate-900'
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-end">
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {t(lang, 'dateLabel')}
                          </label>
                          <input
                            type="date"
                            value={searchDate}
                            onChange={(e) => setSearchDate(e.target.value)}
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {t(lang, 'entryLabel')}
                          </label>
                          <input
                            type="time"
                            value={entryTime}
                            onChange={(e) => setEntryTime(e.target.value)}
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            {t(lang, 'exitLabel')}
                          </label>
                          <input
                            type="time"
                            value={exitTime}
                            onChange={(e) => setExitTime(e.target.value)}
                            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-300 bg-white"
                          />
                        </div>
                        <button
                          type="submit"
                          className="w-full py-2.5 px-4 rounded-lg bg-emerald-700 text-white text-xs sm:text-sm font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap"
                        >
                          {t(lang, 'findParkingBtn')}
                        </button>
                      </div>

                      <p className="text-[11px] text-slate-500">{t(lang, 'demoRateNote')}</p>
                    </form>
                  </div>

                  {/* Right Hero Image */}
                  <div className="lg:col-span-5">
                    <div className="relative h-64 sm:h-80 lg:h-full min-h-[280px] rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-slate-900 to-emerald-950">
                      <img
                        src="/src/assets/images/hero_bengaluru_parking_1796990750141.jpg"
                        alt="Bengaluru Smart Parking Hub"
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  </div>
                </div>

                {/* 4-Column KPI Strip */}
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8 pt-8 border-t border-slate-100">
                  <div>
                    <p className="text-xs text-slate-500">{t(lang, 'statHubs')}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                      {locations.length || 6}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{t(lang, 'statBays')}</p>
                    <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
                      {totalFree} / {totalBays}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{t(lang, 'statTwoRate')}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">₹20</p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500">{t(lang, 'statFourRate')}</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">₹40</p>
                  </div>
                </div>
              </div>
            </section>

            {/* Popular Bengaluru Areas Filter Strip */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-10">
              <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
                <h2 className="text-lg font-bold text-slate-900">{t(lang, 'popularAreasTitle')}</h2>
                <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg">
                  <button
                    onClick={() => setDisplayMode('grid')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      displayMode === 'grid' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t(lang, 'availableSlotsTitle')}
                  </button>
                  <button
                    onClick={() => setDisplayMode('map')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                      displayMode === 'map' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {t(lang, 'mapViewTitle')}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pb-6">
                <button
                  onClick={() => handleLocalitySelect('')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                    searchQuery === ''
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {lang === 'kn' ? 'ಎಲ್ಲಾ ಪ್ರದೇಶಗಳು' : 'All Areas'}
                </button>
                {POPULAR_LOCALITIES.map((loc) => (
                  <button
                    key={loc}
                    onClick={() => handleLocalitySelect(loc)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors ${
                      searchQuery === loc
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {loc}
                  </button>
                ))}
              </div>

              {/* Results or Interactive Google Map */}
              <div id="parking-results" className="space-y-6">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-emerald-600 inline-block" />
                      {t(lang, 'available')}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-red-600 inline-block" />
                      {lang === 'kn' ? 'ಬುಕ್ ಆಗಿದೆ / ಭರ್ತಿಯಾಗಿದೆ' : 'Booked / Occupied'}
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-xs bg-slate-400 inline-block" />
                      {t(lang, 'outOfService')}
                    </span>
                  </div>
                </div>

                {locationsError && (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800">
                    {locationsError}
                  </div>
                )}

                {displayMode === 'map' ? (
                  <BengaluruParkingMap
                    locations={syncedLocations}
                    lang={lang}
                    onSelectBook={(loc) => setBookingLocation(loc)}
                  />
                ) : loadingLocations ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {[1, 2, 3, 4, 5, 6].map((i) => (
                      <div key={i} className="h-80 rounded-xl bg-slate-200/70 animate-pulse" />
                    ))}
                  </div>
                ) : syncedLocations.length === 0 ? (
                  <div className="p-10 text-center bg-white rounded-xl border border-slate-200 text-sm text-slate-500">
                    {lang === 'kn'
                      ? 'ಈ ಪ್ರದೇಶದಲ್ಲಿ ಪಾರ್ಕಿಂಗ್ ಸ್ಥಳಗಳು ಕಂಡುಬಂದಿಲ್ಲ.'
                      : 'No parking hubs matched your search filter.'}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    {syncedLocations.map((loc) => (
                      <article
                        key={loc.id}
                        className="bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col justify-between transition-transform hover:-translate-y-0.5"
                      >
                        <div>
                          <div className="h-44 bg-gradient-to-br from-slate-800 to-slate-900 relative overflow-hidden">
                            <img
                              src={loc.imageUrl}
                              alt={loc.nameEn}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="p-5 space-y-2.5">
                            <div className="text-xs text-slate-500 flex items-center gap-1.5">
                              <span>{loc.locality}</span>
                              <span aria-hidden="true">·</span>
                              <span className="tabular-nums">{loc.distanceKm} km</span>
                              <span aria-hidden="true">·</span>
                              <span>{loc.operatingHours}</span>
                            </div>

                            <h3 className="text-base font-bold text-slate-900 leading-snug">
                              {lang === 'kn' ? loc.nameKn : loc.nameEn}
                            </h3>

                            <p className="text-xs text-slate-500 line-clamp-2">
                              {lang === 'kn' ? loc.addressKn : loc.addressEn}
                            </p>

                            <p className="text-xs text-slate-600 tabular-nums">
                              {t(lang, 'reliabilityTitle')}:{' '}
                              {loc.reliability?.score === null || loc.reliability?.score === undefined ? (
                                <span className="text-slate-500">{t(lang, 'insufficientData')}</span>
                              ) : (
                                <span
                                  className={`font-semibold ${
                                    loc.reliability.score >= 85
                                      ? 'text-emerald-700'
                                      : loc.reliability.score >= 65
                                        ? 'text-amber-700'
                                        : 'text-red-700'
                                  }`}
                                >
                                  {loc.reliability.score}/100 ({loc.reliability.label})
                                </span>
                              )}
                            </p>

                            <div className="pt-2 flex items-center justify-between text-xs border-t border-slate-100">
                              <span
                                className={`font-bold tabular-nums ${
                                  loc.availableSlots > 3
                                    ? 'text-emerald-700'
                                    : loc.availableSlots > 0
                                      ? 'text-amber-700'
                                      : 'text-red-700'
                                }`}
                              >
                                {loc.availableSlots} / {loc.totalSlots} {t(lang, 'slotsFree')}
                              </span>
                              <span className="text-slate-700 font-semibold tabular-nums">
                                2W {formatInr(loc.twoWheelerRate)} · 4W {formatInr(loc.fourWheelerRate)}{' '}
                                {t(lang, 'perHour')}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="px-5 pb-5 flex items-center gap-2.5">
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${loc.latitude},${loc.longitude}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                          >
                            <Compass className="w-3.5 h-3.5" />
                            {t(lang, 'directions')}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                          <button
                            onClick={() => setBookingLocation(loc)}
                            disabled={loc.availableSlots === 0}
                            className="flex-1 py-2 px-4 rounded-lg bg-slate-900 text-white text-xs font-semibold hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
                          >
                            {t(lang, 'bookNow')}
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* ParkRescue Innovation Highlight */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-14">
              <div className="rounded-2xl bg-slate-900 text-white p-8 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-3">
                  <p className="text-xs font-semibold text-emerald-400">
                    {backendMode === 'JAVA_CONNECTED'
                      ? `Java Spring Boot Backend Active · ${getJavaApiBaseUrl()}`
                      : 'Frontend Demo Mode · Java Spring Boot Source in /backend'}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-balance">
                    {t(lang, 'parkRescueTitle')} —{' '}
                    {lang === 'kn'
                      ? 'ಬುಕಿಂಗ್ ವಿಫಲವಾದಾಗ ತಕ್ಷಣದ ಬದಲಿ ಸ್ಲಾಟ್ ಮರುಹಂಚಿಕೆ'
                      : 'Automatic Recovery When a Reserved Slot Fails'}
                  </h2>
                  <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">
                    {lang === 'kn'
                      ? 'ಜಯನಗರ ಸ್ಲಾಟ್ A12 ಭರ್ತಿಯಾಗಿದ್ದರೆ ಗ್ರಾಹಕರು ಒಂದೇ ಕ್ಲಿಕ್‌ನಲ್ಲಿ ವರದಿ ಮಾಡಬಹುದು. Java ಆಧಾರಿತ ಶಿಫಾರಸು ಅಲ್ಗಾರಿದಮ್ B05 (100m, ₹30/hr), C08 (250m, ₹25/hr) ಮತ್ತು D11 (400m, ₹40/hr) ಸ್ಲಾಟ್‌ಗಳನ್ನು ಬೆಲೆ ರಕ್ಷಣೆಯೊಂದಿಗೆ ಶ್ರೇಣೀಕರಿಸುತ್ತದೆ.'
                      : 'If a reserved slot like Jayanagar A12 is unexpectedly occupied, customers report it as Pending Verification. The Java recommendation engine ranks compatible open bays—B05 (100 m, ₹30/hr), C08 (250 m, ₹25/hr), D11 (400 m, ₹40/hr)—with transparent scoring, atomic reallocation, and simulated price protection.'}
                  </p>
                </div>
                <div className="lg:col-span-4 flex flex-wrap lg:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveView('rescue')}
                    className="px-5 py-3 rounded-lg bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-500 transition-colors whitespace-nowrap"
                  >
                    {t(lang, 'parkRescueTitle')}
                  </button>
                </div>
              </div>
            </section>

            {/* How It Works & Bengaluru Facilities */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 space-y-5">
                  <h2 className="text-2xl font-bold text-slate-900">{t(lang, 'howItWorksTitle')}</h2>
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                    {[
                      [t(lang, 'step1Title'), t(lang, 'step1Desc')],
                      [t(lang, 'step2Title'), t(lang, 'step2Desc')],
                      [t(lang, 'step3Title'), t(lang, 'step3Desc')],
                      [t(lang, 'step4Title'), t(lang, 'step4Desc')],
                    ].map(([title, desc]) => (
                      <div key={title} className="py-4 space-y-1">
                        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
                        <p className="text-xs text-slate-600 leading-relaxed">{desc}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src="/src/assets/images/metro_hub_parking_1796990750691.jpg"
                      alt="Namma Metro Park and Ride"
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-4">
                      <p className="text-sm font-bold text-slate-900">
                        {lang === 'kn' ? 'ನಮ್ಮ ಮೆಟ್ರೋ ಪಾರ್ಕ್ & ರೈಡ್' : 'Namma Metro Park & Ride'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {lang === 'kn'
                          ? 'ಇಂದಿರಾನಗರ, ಜಯನಗರ ಮತ್ತು ವೈಟ್‌ಫೀಲ್ಡ್ ಮೆಟ್ರೋ ನಿಲ್ದಾಣಗಳ ಪಕ್ಕ.'
                          : 'Dedicated bays adjacent to Indiranagar, Jayanagar, and Whitefield stations.'}
                      </p>
                    </div>
                  </div>

                  <div className="rounded-xl overflow-hidden border border-slate-200 bg-white">
                    <img
                      src="/src/assets/images/ev_smart_parking_1796990751689.jpg"
                      alt="EV and Two-Wheeler Smart Bays"
                      referrerPolicy="no-referrer"
                      className="w-full h-48 object-cover"
                    />
                    <div className="p-4">
                      <p className="text-sm font-bold text-slate-900">
                        {lang === 'kn' ? 'ದ್ವಿಚಕ್ರ ಮತ್ತು ಇವಿ ಚಾರ್ಜಿಂಗ್ ಬೇಗಳು' : 'Two-Wheeler & EV Ready Bays'}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {lang === 'kn'
                          ? 'ಮೇಲ್ಛಾವಣಿ ಸೆನ್ಸರ್‌ಗಳೊಂದಿಗೆ ಸುರಕ್ಷಿತ ಪ್ರತ್ಯೇಕ ವಿಭಾಗಗಳು.'
                          : 'Separate covered zones monitored by ultrasonic IoT bay sensors.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-slate-900 text-slate-300 border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="space-y-2">
            <p className="text-base font-extrabold text-white">{t(lang, 'brand')}</p>
            <p className="text-xs text-slate-400 leading-relaxed">{t(lang, 'demoRateNote')}</p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-white">{t(lang, 'helpTitle')}</p>
            <p className="text-slate-400">{t(lang, 'helpDesc')}</p>
          </div>
          <div className="space-y-2 text-xs">
            <p className="font-bold text-white flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-emerald-400" />
              <span>Bengaluru Smart Mobility Project</span>
            </p>
            <p className="text-slate-400 flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>Bengaluru, Karnataka 560001</span>
            </p>
            <p className="text-slate-400 flex items-center gap-2">
              <Car className="w-3.5 h-3.5 text-emerald-400" />
              <span>
                {lang === 'kn'
                  ? 'ESP32 / Arduino IoT ಬೇ ಸೆನ್ಸರ್ ಸಿಮ್ಯುಲೇಶನ್'
                  : 'ESP32 / Arduino IoT Bay Sensor Simulation'}
              </span>
            </p>
          </div>
        </div>
      </footer>

      <BookingModal
        location={bookingLocation}
        lang={lang}
        user={user}
        cloudUser={cloudUser}
        cloudSlotStates={cloudSlotStates}
        initialVehicleType={vehicleFilter === 'TWO_WHEELER' ? 'TWO_WHEELER' : 'FOUR_WHEELER'}
        initialDate={searchDate}
        initialEntry={entryTime}
        initialExit={exitTime}
        onClose={() => setBookingLocation(null)}
        onRequireLogin={() => {
          setBookingLocation(null);
          setAppStage('login');
        }}
        onBookingCreated={() => {
          fetchLocations(searchQuery, vehicleFilter);
          fetchInsights();
        }}
      />

      {/* Compact Mobile Bottom Navigation Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200 grid grid-cols-4 items-center"
      >
        <button
          type="button"
          onClick={() => setActiveView('home')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            activeView === 'home' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <Search className="w-5 h-5" />
          <span className="truncate max-w-[72px]">{t(lang, 'navFind')}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (!user) setAppStage('login');
            else setActiveView('bookings');
          }}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            activeView === 'bookings' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <Ticket className="w-5 h-5" />
          <span className="truncate max-w-[72px]">{t(lang, 'navBookings')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('rescue')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            activeView === 'rescue' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <LifeBuoy className="w-5 h-5" />
          <span className="truncate max-w-[72px]">{t(lang, 'navRescue')}</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveView('insights')}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[10px] font-semibold transition-colors cursor-pointer ${
            activeView === 'insights' ? 'text-emerald-700' : 'text-slate-500'
          }`}
        >
          <TrendingUp className="w-5 h-5" />
          <span className="truncate max-w-[72px]">{t(lang, 'navInsights')}</span>
        </button>
      </nav>

      <ParkingAssistant
        lang={lang}
        isOpen={assistantOpen}
        onToggle={() => setAssistantOpen((prev) => !prev)}
      />
    </div>
  );
}
