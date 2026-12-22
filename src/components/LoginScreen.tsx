import { useState, type FormEvent } from 'react';
import { ArrowLeft, KeyRound, Languages, ShieldCheck } from 'lucide-react';
import type { Lang, UserProfile } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';
import { loginLocal, registerLocal, resetPasswordLocal } from '../lib/parkingStore.ts';

interface Props {
  lang: Lang;
  onToggleLanguage: () => void;
  onBackToIntro: () => void;
  onContinueAsGuest: () => void;
  onSuccess: (user: UserProfile) => void;
}

export function LoginScreen({
  lang,
  onToggleLanguage,
  onBackToIntro,
  onContinueAsGuest,
  onSuccess,
}: Props) {
  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<Lang>(lang);
  const [newPassword, setNewPassword] = useState('');
  const [forgotVerified, setForgotVerified] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const handleLogin = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const user = loginLocal(identifier, password);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    }
  };

  const handleDemoLogin = (demoEmail: string, demoPassword: string) => {
    setError(null);
    try {
      const user = loginLocal(demoEmail, demoPassword);
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    }
  };

  const handleRegister = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError(
        lang === 'kn' ? 'ಪಾಸ್‌ವರ್ಡ್‌ಗಳು ಹೊಂದಾಣಿಕೆಯಾಗುತ್ತಿಲ್ಲ.' : 'Passwords do not match.'
      );
      return;
    }
    try {
      const user = registerLocal({
        fullName,
        email,
        mobile,
        password,
        preferredLanguage,
      });
      onSuccess(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed.');
    }
  };

  const handleForgot = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    try {
      const res = resetPasswordLocal(identifier, forgotVerified ? newPassword : undefined);
      if (res.verified) {
        setForgotVerified(true);
        setInfo(res.message);
      } else {
        setInfo(res.message);
        setForgotVerified(false);
        setMode('login');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Reset failed.');
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 screen-enter">
      {/* Minimal Top Bar */}
      <header className="h-16 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-6">
          <button
            type="button"
            onClick={onBackToIntro}
            className="inline-flex items-center gap-2 min-h-[40px] px-2 -ml-2 text-sm font-semibold text-slate-700 hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{lang === 'kn' ? 'ಪರಿಚಯಕ್ಕೆ ಹಿಂದಿರುಗಿ' : 'Back'}</span>
          </button>

          {/* 3-step indicator */}
          <div
            className="hidden sm:flex items-center gap-3 text-xs font-medium text-slate-500"
            aria-label="Step 2 of 3"
          >
            <span className="w-8 h-1 rounded-full bg-emerald-700" />
            <span className="w-8 h-1 rounded-full bg-emerald-700" />
            <span className="w-8 h-1 rounded-full bg-slate-200" />
            <span className="font-mono tabular-nums text-slate-700 ml-1">02 / 03</span>
          </div>

          <button
            type="button"
            onClick={onToggleLanguage}
            className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
            aria-label="Switch Language"
          >
            <Languages className="w-3.5 h-3.5 text-emerald-700" />
            <span>{lang === 'kn' ? 'English' : 'ಕನ್ನಡ'}</span>
          </button>
        </div>
      </header>

      {/* Main Login Split */}
      <main className="flex-1 flex items-center">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left Visual Panel (desktop) */}
            <div className="hidden lg:flex lg:col-span-6">
              <div className="relative w-full min-h-[540px] rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-slate-900 to-emerald-950">
                <img
                  src="/src/assets/images/metro_hub_parking_1796990750691.jpg"
                  alt="Bengaluru Metro Smart Parking"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/92 via-slate-950/45 to-slate-950/20" />

                <div className="absolute inset-x-0 bottom-0 p-8 text-white space-y-6">
                  <div className="space-y-2">
                    <p className="text-lg font-extrabold tracking-tight">{t(lang, 'brand')}</p>
                    <p className="text-sm text-slate-200 leading-relaxed max-w-md">
                      {lang === 'kn'
                        ? 'ಲಾಗಿನ್ ಆದ ನಂತರ ನಿಮ್ಮ ಬುಕ್ಕಿಂಗ್‌ಗಳು, ಡಿಜಿಟಲ್ QR ಪಾಸ್‌ಗಳು, ParkRescue ಮರುಹಂಚಿಕೆ ಮತ್ತು ಆಪರೇಟರ್/ಆಡಳಿತ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್‌ಗಳಿಗೆ ತಕ್ಷಣ ಪ್ರವೇಶ ಪಡೆಯಿರಿ.'
                        : 'Sign in to access live parking availability, your digital QR entry passes, ParkRescue reallocation, and role-specific dashboards.'}
                    </p>
                  </div>

                  {/* Step Journey Recap */}
                  <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/20 text-xs">
                    <div>
                      <p className="font-mono text-emerald-300 tabular-nums">01</p>
                      <p className="text-slate-200 mt-1 font-medium">
                        {lang === 'kn' ? 'ಪರಿಚಯ' : 'Overview'}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-white tabular-nums font-bold">02</p>
                      <p className="text-white mt-1 font-bold">
                        {lang === 'kn' ? 'ಲಾಗಿನ್ / ನೋಂದಣಿ' : 'Sign In'}
                      </p>
                    </div>
                    <div>
                      <p className="font-mono text-slate-400 tabular-nums">03</p>
                      <p className="text-slate-300 mt-1 font-medium">
                        {lang === 'kn' ? 'ಪಾರ್ಕಿಂಗ್ ಆ್ಯಪ್' : 'Parking App'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right: Dedicated Auth Form */}
            <div className="lg:col-span-6 flex items-center justify-center">
              <div className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6">
                <div className="space-y-1">
                  <p className="text-xs font-semibold text-emerald-700">{t(lang, 'brand')}</p>
                  <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">
                    {mode === 'login'
                      ? t(lang, 'loginTitle')
                      : mode === 'register'
                        ? t(lang, 'registerTitle')
                        : t(lang, 'forgotTitle')}
                  </h1>
                  <p className="text-xs text-slate-500">
                    {lang === 'kn'
                      ? 'ಮುಂದಿನ ಪಾರ್ಕಿಂಗ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್ ಪ್ರವೇಶಿಸಲು ಲಾಗಿನ್ ಆಗಿ.'
                      : 'Sign in to proceed to your Bengaluru smart parking dashboard.'}
                  </p>
                </div>

                {/* Mode Segmented Tabs */}
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setInfo(null);
                    }}
                    className={`flex-1 min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'login'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t(lang, 'navLogin')}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                      setInfo(null);
                    }}
                    className={`flex-1 min-h-[40px] py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      mode === 'register'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t(lang, 'registerTitle')}
                  </button>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {error}
                  </div>
                )}
                {info && (
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                    {info}
                  </div>
                )}

                {mode === 'login' && (
                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {t(lang, 'email')} / {t(lang, 'mobile')}
                      </label>
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        placeholder="ravi.kumar@nammablr.in"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="text-xs font-semibold text-slate-700">
                          {t(lang, 'password')}
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setMode('forgot');
                            setError(null);
                          }}
                          className="text-xs text-emerald-700 hover:underline font-medium cursor-pointer"
                        >
                          {t(lang, 'forgotTitle')}?
                        </button>
                      </div>
                      <input
                        type="password"
                        required
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      {t(lang, 'navLogin')}
                    </button>
                  </form>
                )}

                {mode === 'register' && (
                  <form onSubmit={handleRegister} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'fullName')}
                      </label>
                      <input
                        type="text"
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {t(lang, 'email')}
                        </label>
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {t(lang, 'mobile')}
                        </label>
                        <input
                          type="tel"
                          required
                          value={mobile}
                          onChange={(e) => setMobile(e.target.value)}
                          placeholder="+91 98450..."
                          className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {t(lang, 'password')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1">
                          {t(lang, 'confirmPassword')}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {t(lang, 'preferredLang')}
                      </label>
                      <select
                        value={preferredLanguage}
                        onChange={(e) => setPreferredLanguage(e.target.value === 'en' ? 'en' : 'kn')}
                        className="w-full min-h-[44px] px-3 py-2 text-sm rounded-lg border border-slate-300 bg-white"
                      >
                        <option value="kn">ಕನ್ನಡ (Kannada)</option>
                        <option value="en">English</option>
                      </select>
                    </div>
                    <button
                      type="submit"
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors cursor-pointer"
                    >
                      {t(lang, 'registerTitle')}
                    </button>
                  </form>
                )}

                {mode === 'forgot' && (
                  <form onSubmit={handleForgot} className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                        {t(lang, 'email')} / {t(lang, 'mobile')}
                      </label>
                      <input
                        type="text"
                        required
                        value={identifier}
                        onChange={(e) => setIdentifier(e.target.value)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300"
                      />
                    </div>
                    {forgotVerified && (
                      <div>
                        <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                          {lang === 'kn' ? 'ಹೊಸ ಪಾಸ್‌ವರ್ಡ್' : 'New Password'}
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          className="w-full min-h-[44px] px-3.5 py-2.5 text-sm rounded-lg border border-slate-300"
                        />
                      </div>
                    )}
                    <button
                      type="submit"
                      className="w-full min-h-[46px] py-2.5 px-4 rounded-xl bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      <span className="inline-flex items-center gap-2">
                        <KeyRound className="w-4 h-4" />
                        {forgotVerified
                          ? lang === 'kn'
                            ? 'ಪಾಸ್‌ವರ್ಡ್ ನವೀಕರಿಸಿ'
                            : 'Update Password'
                          : lang === 'kn'
                            ? 'ಖಾತೆ ಪರಿಶೀಲಿಸಿ'
                            : 'Verify Account'}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setError(null);
                      }}
                      className="w-full text-xs text-slate-600 hover:text-slate-900 font-medium cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಲಾಗಿನ್‌ಗೆ ಹಿಂದಿರುಗಿ' : 'Back to Login'}
                    </button>
                  </form>
                )}

                {/* Instant Demo Role Buttons */}
                <div className="pt-4 border-t border-slate-100 space-y-2.5">
                  <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-700" />
                    <span>{t(lang, 'demoAccountsTitle')}</span>
                  </p>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => handleDemoLogin('ravi.kumar@nammablr.in', 'Parking@123')}
                      className="min-h-[42px] py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಗ್ರಾಹಕ' : 'Customer'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDemoLogin('operator@nammablr.in', 'Operator@123')}
                      className="min-h-[42px] py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಆಪರೇಟರ್' : 'Operator'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDemoLogin('admin@nammablr.in', 'Admin@123')}
                      className="min-h-[42px] py-2 px-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-800 transition-colors cursor-pointer"
                    >
                      {lang === 'kn' ? 'ಆಡಳಿತ' : 'Admin'}
                    </button>
                  </div>
                </div>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={onContinueAsGuest}
                    className="text-xs font-medium text-slate-600 hover:text-emerald-700 hover:underline transition-colors cursor-pointer"
                  >
                    {lang === 'kn'
                      ? 'ಲಾಗಿನ್ ಇಲ್ಲದೆ ಅತಿಥಿಯಾಗಿ ಮುಂದುವರಿಯಿರಿ →'
                      : 'Continue as guest without signing in →'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
