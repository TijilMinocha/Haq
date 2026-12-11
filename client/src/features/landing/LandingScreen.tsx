import { useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { getSessionRole, isOperator, subscribeOperator } from '@/lib/authStore';

export function LandingScreen() {
  const { t, i18n } = useTranslation();
  const isHi = i18n.language !== 'en';
  const loggedIn = useSyncExternalStore(subscribeOperator, isOperator);
  const role = useSyncExternalStore(subscribeOperator, getSessionRole);

  return (
    <div className="space-y-12 sm:space-y-16">
      {/* Hero Section: Clean Editorial 12-Column Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center pt-2 sm:pt-6">
        {/* Left: Core Mission + Login Gateways */}
        <div className="lg:col-span-7 space-y-5 text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-300 bg-emerald-50 px-3.5 py-1 text-xs sm:text-sm font-bold text-emerald-950">
            <span>{t('landing.hero_highlight')}</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-slate-900 leading-[1.12]">
            {t('landing.title')}
          </h1>

          <p className="text-sm sm:text-base lg:text-lg text-slate-600 max-w-2xl leading-relaxed">
            {t('landing.subtitle')}
          </p>

          {/* Dual Role Login / Dashboard CTAs */}
          {loggedIn ? (
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link to={role === 'operator' ? '/operator' : '/dashboard'}>
                <Button variant="primary" size="lg">
                  {role === 'operator'
                    ? isHi
                      ? 'बैंक मित्र पोर्टल खोलें →'
                      : 'Go to Bank Mitra Portal →'
                    : isHi
                      ? 'मेरा डैशबोर्ड खोलें →'
                      : 'Go to My Dashboard →'}
                </Button>
              </Link>
              <Link to="/demo">
                <Button variant="outline" size="lg">
                  {t('landing.demo_link')}
                </Button>
              </Link>
            </div>
          ) : (
            <div className="space-y-3 pt-2">
              <div className="flex flex-col sm:flex-row gap-3">
                <Link to="/dashboard" className="sm:flex-1 max-w-xs">
                  <Button variant="primary" size="lg" fullWidth>
                    {isHi ? 'शुरू करें →' : 'Get Started →'}
                  </Button>
                </Link>
                <Link to="/account" className="sm:flex-1 max-w-xs">
                  <Button variant="outline" size="lg" fullWidth>
                    {isHi ? 'लॉगिन / खाता बनाएँ' : 'Sign In / Sign Up'}
                  </Button>
                </Link>
              </div>
              <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                <Link to="/operator/login" className="font-semibold text-slate-700 hover:underline">
                  {isHi ? 'बैंक मित्र लॉगिन' : 'Bank Mitra Login'}
                </Link>
                <span aria-hidden="true">•</span>
                <Link to="/demo" className="font-semibold text-[#0f766e] hover:underline">
                  {t('landing.demo_link')}
                </Link>
              </p>
            </div>
          )}
        </div>

        {/* Right: Authentic Passbook-to-Claim Preview */}
        <div className="lg:col-span-5">
          <Card className="p-5 sm:p-6 bg-white border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-bold text-[#0f766e]">
                  {isHi ? 'पासबुक से बीमा पहचान' : 'Passbook-to-Cover Audit'}
                </p>
                <p className="text-xs text-slate-500">
                  {isHi ? 'उदाहरण: एसबीआई जन धन खाता' : 'Example: SBI Jan Dhan Account'}
                </p>
              </div>
              <span className="rounded-lg bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-extrabold text-emerald-900">
                ₹5,00,000
              </span>
            </div>

            <div className="space-y-2 text-xs font-mono bg-slate-50 rounded-xl p-3.5 border border-slate-200/80">
              <div className="flex justify-between text-slate-700">
                <span>28-05-2026 • PMJJBY PREMIUM</span>
                <span className="font-bold text-slate-900">₹436</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>30-05-2026 • PMSBY PREMIUM</span>
                <span className="font-bold text-slate-900">₹20</span>
              </div>
              <div className="flex justify-between text-slate-700">
                <span>30-10-2026 • ATM WDL (RuPay)</span>
                <span className="font-bold text-slate-900">₹2,000</span>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-teal-50/70 border border-teal-200/80 p-2.5">
                <p className="text-[11px] font-bold text-[#0f766e]">PMJJBY</p>
                <p className="text-xs font-extrabold text-slate-900 mt-0.5">₹2,00,000</p>
              </div>
              <div className="rounded-xl bg-emerald-50/70 border border-emerald-200/80 p-2.5">
                <p className="text-[11px] font-bold text-emerald-800">PMSBY</p>
                <p className="text-xs font-extrabold text-slate-900 mt-0.5">₹2,00,000</p>
              </div>
              <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-2.5">
                <p className="text-[11px] font-bold text-amber-900">RuPay</p>
                <p className="text-xs font-extrabold text-slate-900 mt-0.5">₹1,00,000</p>
              </div>
            </div>

            <p className="text-xs text-slate-600 leading-relaxed">
              {isHi
                ? 'सिर्फ़ पासबुक की फ़ोटो या PDF से हक़ सक्रिय बीमा खोजता है और बैंक फ़ॉर्म व शपथ पत्र तैयार करता है।'
                : 'From a single passbook photo or PDF, Haq verifies active covers and prepares bilingual bank forms.'}
            </p>
          </Card>
        </div>
      </section>

      {/* What Haq Does: 3 Simple Steps */}
      <section className="pt-8 border-t border-slate-200 space-y-6">
        <div className="max-w-2xl">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t('landing.how_it_works_title')}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            {isHi
              ? 'जीवित सुरक्षा जाँच से लेकर परिवार के बीमा दावे तक — हर कदम पर स्पष्ट मार्गदर्शन।'
              : 'From checking your own active cover while living to filing a family claim with full legal backing.'}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="p-5 sm:p-6 space-y-2 border-slate-200 bg-white shadow-2xs">
            <span className="text-2xl block">📸</span>
            <h3 className="font-bold text-base text-slate-900">{t('landing.step1_title')}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.step1_desc')}
            </p>
          </Card>

          <Card className="p-5 sm:p-6 space-y-2 border-slate-200 bg-white shadow-2xs">
            <span className="text-2xl block">🔍</span>
            <h3 className="font-bold text-base text-slate-900">{t('landing.step2_title')}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.step2_desc')}
            </p>
          </Card>

          <Card className="p-5 sm:p-6 space-y-2 border-slate-200 bg-white shadow-2xs">
            <span className="text-2xl block">📄</span>
            <h3 className="font-bold text-base text-slate-900">{t('landing.step3_title')}</h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.step3_desc')}
            </p>
          </Card>
        </div>
      </section>

      {/* 3 Jan Suraksha Schemes */}
      <section className="pt-8 border-t border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
            {t('landing.schemes_title')}
          </h2>
          <span className="text-xs font-semibold text-[#0f766e] bg-teal-50 border border-teal-200 px-3 py-1 rounded-full self-start">
            {isHi ? 'कुल ₹6,00,000 तक सुरक्षा' : 'Up to ₹6,00,000 Total Protection'}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          <Card className="p-5 border-t-4 border-t-[#0f766e] bg-white space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">{t('schemes.PMJJBY.name')}</h3>
              <span className="font-extrabold text-xs text-[#0f766e] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full">
                ₹2,00,000
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('schemes.PMJJBY.explanation')}
            </p>
          </Card>

          <Card className="p-5 border-t-4 border-t-emerald-600 bg-white space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">{t('schemes.PMSBY.name')}</h3>
              <span className="font-extrabold text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                ₹2,00,000
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('schemes.PMSBY.explanation')}
            </p>
          </Card>

          <Card className="p-5 border-t-4 border-t-amber-500 bg-white space-y-2 shadow-2xs">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-slate-900">
                {t('schemes.RUPAY_PMJDY.name')}
              </h3>
              <span className="font-extrabold text-xs text-amber-900 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full">
                ₹2,00,000
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('schemes.RUPAY_PMJDY.explanation')}
            </p>
          </Card>
        </div>
      </section>

      {/* Trust & Privacy Guarantee */}
      <section className="pt-8 border-t border-slate-200 space-y-5">
        <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
          {t('landing.why_haq_title')}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-2xs">
            <p className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <span className="text-xl">🪙</span> {t('landing.trust_free')}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.trust_free_desc')}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-2xs">
            <p className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <span className="text-xl">🔒</span> {t('landing.trust_privacy')}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.trust_privacy_desc')}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-2 shadow-2xs">
            <p className="font-bold text-sm sm:text-base text-slate-900 flex items-center gap-2">
              <span className="text-xl">⚖️</span> {t('landing.trust_rules')}
            </p>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {t('landing.trust_rules_desc')}
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
