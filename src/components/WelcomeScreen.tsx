import { ArrowRight, Languages } from 'lucide-react';
import type { Lang } from '../types/parking.ts';
import { t } from '../i18n/translations.ts';

interface Props {
  lang: Lang;
  onToggleLanguage: () => void;
  onContinueToLogin: () => void;
  onExploreAsGuest: () => void;
}

export function WelcomeScreen({
  lang,
  onToggleLanguage,
  onContinueToLogin,
  onExploreAsGuest,
}: Props) {
  const highlights =
    lang === 'kn'
      ? [
          {
            num: '01.',
            title: '6 ಪ್ರಮುಖ ಬೆಂಗಳೂರು ಹಬ್‌ಗಳಲ್ಲಿ ತ್ವರಿತ ಬುಕಿಂಗ್',
            desc: 'ಜಯನಗರ, ಕೋರಮಂಗಲ, ಇಂದಿರಾನಗರ, ವೈಟ್‌ಫೀಲ್ಡ್, ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ ಮತ್ತು ಬಿಟಿಎಂ ಲೇಔಟ್‌ನಲ್ಲಿ ಸ್ಲಾಟ್ ಲಭ್ಯತೆ ಪರಿಶೀಲಿಸಿ, ಡಿಜಿಟಲ್ QR ಪಾಸ್ ಪಡೆಯಿರಿ.',
          },
          {
            num: '02.',
            title: 'ParkRescue ಸ್ವಯಂಚಾಲಿತ ಮರುಹಂಚಿಕೆ',
            desc: 'ನಿಮ್ಮ ಕಾಯ್ದಿರಿಸಿದ ಸ್ಲಾಟ್ ಭರ್ತಿಯಾಗಿದ್ದರೆ ಅಥವಾ ಬಳಕೆಗೆ ಲಭ್ಯವಿಲ್ಲದಿದ್ದರೆ, ತಕ್ಷಣ ಸಮೀಪದ ಬದಲಿ ಸ್ಲಾಟ್‌ಗಳನ್ನು ಪಡೆಯಿರಿ.',
          },
          {
            num: '03.',
            title: 'ಪಾರದರ್ಶಕ ವಿಶ್ವಾಸಾರ್ಹತೆ ಸೂಚ್ಯಂಕ',
            desc: 'ಪ್ರತಿ ಪಾರ್ಕಿಂಗ್ ಹಬ್‌ನ ದಾಖಲಿತ ಯಶಸ್ಸು ಮತ್ತು ಮರುಪಡೆಯುವಿಕೆ ಇತಿಹಾಸವನ್ನು ಸ್ಪಷ್ಟವಾಗಿ ನೋಡಿ.',
          },
        ]
      : [
          {
            num: '01.',
            title: 'Reserve Across 6 Essential Bengaluru Hubs',
            desc: 'Check open 2W and 4W bays across Jayanagar, Koramangala, Indiranagar, Whitefield, Electronic City, and BTM Layout with a digital QR pass.',
          },
          {
            num: '02.',
            title: 'ParkRescue Automatic Recovery',
            desc: 'If your reserved bay is occupied or inaccessible, get ranked replacement slots with simulated price protection.',
          },
          {
            num: '03.',
            title: 'Transparent Reliability Index',
            desc: 'View honest reliability scores built from recorded reservations and incidents, or "Insufficient data" when history is limited.',
          },
        ];

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 screen-enter">
      {/* Minimal Top Bar */}
      <header className="h-16 border-b border-slate-200 bg-white/95 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-full flex items-center justify-between gap-6">
          <span className="text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
            {t(lang, 'brand')}
          </span>

          {/* Minimal 3-step indicator */}
          <div
            className="hidden sm:flex items-center gap-3 text-xs font-medium text-slate-500"
            aria-label="Step 1 of 3"
          >
            <span className="w-8 h-1 rounded-full bg-emerald-700" />
            <span className="w-8 h-1 rounded-full bg-slate-200" />
            <span className="w-8 h-1 rounded-full bg-slate-200" />
            <span className="font-mono tabular-nums text-slate-700 ml-1">01 / 03</span>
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

      {/* Main Intro Content */}
      <main className="flex-1 flex items-center">
        <div className="max-w-7xl w-full mx-auto px-4 sm:px-6 py-8 lg:py-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
            {/* Left: Description & Primary Action */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-8">
              <div className="space-y-6">
                <p className="text-xs font-semibold text-emerald-700">
                  {t(lang, 'heroKicker')}
                </p>

                <div className="space-y-4">
                  <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight text-balance">
                    {t(lang, 'heroTitle')}
                  </h1>
                  <p className="text-base text-slate-600 leading-relaxed max-w-xl">
                    {lang === 'kn'
                      ? 'ಬೆಂಗಳೂರಿನ ದಿನನಿತ್ಯದ ಪ್ರಯಾಣಿಕರಿಗಾಗಿ ವಿನ್ಯಾಸಗೊಳಿಸಲಾದ ಡಿಜಿಟಲ್ ಪಾರ್ಕಿಂಗ್ ಅಪ್ಲಿಕೇಶನ್. ಮೊದಲು ಈ ಪರಿಚಯವನ್ನು ನೋಡಿ, ನಂತರ ಲಾಗಿನ್ ಪುಟಕ್ಕೆ ಮುಂದುವರಿದು ನಿಮ್ಮ ಪಾರ್ಕಿಂಗ್ ಸ್ಲಾಟ್ ಬುಕ್ ಮಾಡಿ.'
                      : 'A streamlined digital parking app designed for Bengaluru commuters. Review what NammaPark offers below, continue to sign in, and start booking or managing your bays.'}
                  </p>
                </div>

                {/* Hairline-divided highlights (no nested cards) */}
                <div className="divide-y divide-slate-200 border-y border-slate-200">
                  {highlights.map((item) => (
                    <div key={item.num} className="py-4 flex items-baseline gap-4">
                      <span className="font-mono text-xs font-semibold text-emerald-700 tabular-nums shrink-0">
                        {item.num}
                      </span>
                      <div className="space-y-1">
                        <h2 className="text-sm font-bold text-slate-900">{item.title}</h2>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Controls */}
              <div className="space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  <button
                    type="button"
                    onClick={onContinueToLogin}
                    className="min-h-[48px] px-7 py-3 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 transition-colors inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
                  >
                    <span>
                      {lang === 'kn' ? 'ಲಾಗಿನ್‌ಗೆ ಮುಂದುವರಿಯಿರಿ' : 'Continue to Login'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={onExploreAsGuest}
                    className="min-h-[48px] px-6 py-3 rounded-xl border border-slate-300 bg-white text-slate-700 text-sm font-semibold hover:bg-slate-100 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    {lang === 'kn' ? 'ಅತಿಥಿಯಾಗಿ ನೋಡಿ' : 'Explore as Guest'}
                  </button>
                </div>

                <p className="text-xs text-slate-500">
                  {lang === 'kn'
                    ? 'ಹಂತ 1: ಪರಿಚಯ  ·  ಹಂತ 2: ಲಾಗಿನ್ / ನೋಂದಣಿ  ·  ಹಂತ 3: ಸ್ಮಾರ್ಟ್ ಪಾರ್ಕಿಂಗ್ ಡ್ಯಾಶ್‌ಬೋರ್ಡ್'
                    : 'Step 1: App Overview  ·  Step 2: Sign In / Register  ·  Step 3: Smart Parking App'}
                </p>
              </div>
            </div>

            {/* Right: Hero Image Panel with Measured Bottom Scrim */}
            <div className="lg:col-span-6 flex">
              <div className="relative w-full min-h-[280px] sm:min-h-[380px] lg:min-h-[520px] rounded-2xl overflow-hidden border border-slate-200 bg-gradient-to-br from-slate-900 to-emerald-950">
                <img
                  src="/src/assets/images/hero_bengaluru_parking_1796990750141.jpg"
                  alt="NammaPark Bengaluru Smart Parking Hub"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/35 to-transparent" />

                <div className="absolute inset-x-0 bottom-0 p-6 sm:p-8 text-white space-y-4">
                  <div className="space-y-1">
                    <p className="text-xs text-emerald-300 font-medium">
                      {lang === 'kn' ? 'ಪ್ರಮುಖ ಸೇವಾ ಪ್ರದೇಶಗಳು' : 'Essential Service Hubs'}
                    </p>
                    <p className="text-sm sm:text-base font-semibold leading-snug">
                      {lang === 'kn'
                        ? 'ಜಯನಗರ · ಕೋರಮಂಗಲ · ಇಂದಿರಾನಗರ · ವೈಟ್‌ಫೀಲ್ಡ್ · ಎಲೆಕ್ಟ್ರಾನಿಕ್ ಸಿಟಿ · ಬಿಟಿಎಂ ಲೇಔಟ್'
                        : 'Jayanagar · Koramangala · Indiranagar · Whitefield · Electronic City · BTM Layout'}
                    </p>
                  </div>

                  <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/20">
                    <div>
                      <p className="text-[11px] text-slate-300">
                        {lang === 'kn' ? 'ಪ್ರಮುಖ ಹಬ್‌ಗಳು' : 'Essential Hubs'}
                      </p>
                      <p className="text-xl font-bold tabular-nums mt-0.5">6</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-300">
                        {lang === 'kn' ? 'ದ್ವಿಚಕ್ರ ದರ' : '2W Demo / hr'}
                      </p>
                      <p className="text-xl font-bold tabular-nums mt-0.5">₹20</p>
                    </div>
                    <div>
                      <p className="text-[11px] text-slate-300">
                        {lang === 'kn' ? 'ನಾಲ್ಕು ಚಕ್ರ ದರ' : '4W Demo / hr'}
                      </p>
                      <p className="text-xl font-bold tabular-nums mt-0.5">₹40</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
