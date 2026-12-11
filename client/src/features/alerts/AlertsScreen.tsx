import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { useCase } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge, type CoverStatus } from '@/components/ui/StatusBadge';
import { shareCaseOnWhatsApp } from '@/lib/share';

const ENROLLMENT_GUIDES = [
  {
    scheme: 'PMJJBY',
    premiumHi: '₹436 / वर्ष',
    premiumEn: '₹436 / year',
    coverHi: '₹2,00,000 जीवन बीमा',
    coverEn: '₹2,00,000 Life Cover',
    ageHi: 'उम्र: 18 से 50 वर्ष',
    ageEn: 'Age: 18 to 50 years',
    stepsHi:
      'अपनी बैंक शाखा या बैंक मित्र (CSP) केंद्र पर जाकर PMJJBY ऑटो-डेबिट सहमति फ़ॉर्म भरें। नेटबैंकिंग या SMS से भी चालू कर सकते हैं।',
    stepsEn:
      'Visit your home bank branch or Bank Mitra (CSP) and submit the 1-page PMJJBY auto-debit consent form (or activate via netbanking/SMS).',
  },
  {
    scheme: 'PMSBY',
    premiumHi: '₹20 / वर्ष',
    premiumEn: '₹20 / year',
    coverHi: '₹2,00,000 दुर्घटना बीमा',
    coverEn: '₹2,00,000 Accident Cover',
    ageHi: 'उम्र: 18 से 70 वर्ष',
    ageEn: 'Age: 18 to 70 years',
    stepsHi:
      'सिर्फ़ ₹20 सालाना में दुर्घटना मृत्यु व विकलांगता कवर। बैंक शाखा/CSP पर आधार और पासबुक दिखाकर PMSBY सहमति फ़ॉर्म जमा करें।',
    stepsEn:
      'Only ₹20/year for accidental death & disability cover. Submit the PMSBY auto-debit consent form with your passbook & Aadhaar at your branch/CSP.',
  },
  {
    scheme: 'RUPAY_PMJDY',
    premiumHi: 'निःशुल्क (PMJDY के साथ)',
    premiumEn: 'Free with Jan Dhan A/c',
    coverHi: '₹2,00,000 तक दुर्घटना कवर',
    coverEn: 'Up to ₹2,00,000 Accident Cover',
    ageHi: 'सभी RuPay PMJDY कार्डधारक',
    ageEn: 'All RuPay PMJDY Cardholders',
    stepsHi:
      'बैंक से RuPay डेबिट कार्ड लें और बीमा चालू रखने के लिए हर 90 दिन में कम से कम एक बार ATM, दुकान या बैंक मित्र पर स्वाइप करें।',
    stepsEn:
      'Request a RuPay Debit Card from your bank branch and perform at least one ATM/POS/Bank Mitra transaction every 90 days to keep cover active.',
  },
] as const;

export function AlertsScreen() {
  const { t, i18n } = useTranslation();
  const { id } = useParams<{ id: string }>();

  const caseQuery = useCase(id ?? '');
  const caseData = caseQuery.data;

  const isHi = i18n.language !== 'en';
  const lang: 'hi' | 'en' = isHi ? 'hi' : 'en';

  if (!caseData) {
    return (
      <div className="py-12 text-center text-slate-500">
        {t('common.loading')}
      </div>
    );
  }

  const { alerts, covers } = caseData.evaluation;
  const needsEnrollment = covers.some(
    (c) => c.status === 'not_found' || c.status === 'lapsed' || c.status === 'ineligible',
  );

  return (
    <div className="space-y-6 sm:space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            🛡️ {isHi ? 'जीवित सुरक्षा जाँच (Protect Mode)' : 'Living Protection Check'}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {isHi ? 'आपके खाते की बीमा स्थिति' : 'Your Insurance Protection Status'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {isHi
              ? 'देखें कि कौन-सा बीमा चालू है — और जो योजना शुरू नहीं है, उसे आज ही कैसे चालू करें।'
              : 'See which covers are active right now, and how to enroll in any missing Jan Suraksha scheme.'}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            shareCaseOnWhatsApp({
              caseCode: caseData.code,
              totalClaimable: caseData.evaluation.total_claimable,
              lang,
            })
          }
        >
          📲 {isHi ? 'WhatsApp पर भेजें' : 'Share on WhatsApp'}
        </Button>
      </div>

      {/* Scheme-by-Scheme Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {covers.map((cover) => (
          <Card key={cover.scheme} className="p-4 sm:p-5 space-y-2.5 bg-white border-slate-200">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-bold text-sm sm:text-base text-slate-900">
                {t(`schemes.${cover.scheme}.name`)}
              </h2>
              <StatusBadge status={cover.status as CoverStatus} />
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              {t(`schemes.${cover.scheme}.explanation`)}
            </p>
          </Card>
        ))}
      </div>

      {/* Active / Lapsed / Expiring Alerts */}
      {alerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {isHi ? 'ज़रूरी सूचनाएँ' : 'Protection Alerts'}
          </h2>
          {alerts.map((alert, idx) => {
            const isActive = alert.code === 'alert.cover_active';
            const isLapsed = alert.code === 'alert.cover_lapsed';
            const isExpiring = alert.code === 'alert.rupay_expiring';

            return (
              <Card
                key={idx}
                className={`p-5 space-y-2 border-2 ${
                  isActive
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : isLapsed
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-amber-300 bg-amber-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-2xl">
                    {isActive ? '✅' : isLapsed ? '⚠️' : isExpiring ? '⏰' : 'ℹ️'}
                  </span>
                  <div className="flex-1">
                    <p
                      className={`font-bold text-base ${
                        isActive
                          ? 'text-emerald-950'
                          : isLapsed
                            ? 'text-red-950'
                            : 'text-amber-950'
                      }`}
                    >
                      {t(alert.code, alert.params as Record<string, unknown>)}
                    </p>
                    {alert.scheme && (
                      <p className="text-xs font-semibold text-slate-600 mt-1">
                        {t(`schemes.${alert.scheme}.name`)}
                      </p>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* How to Start / Enroll in Jan Suraksha Yojana */}
      {needsEnrollment && (
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <div>
            <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
              📋 {isHi ? 'योजना कैसे शुरू करें (नया नामांकन गाइड)' : 'How to Start Jan Suraksha Yojana'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1">
              {isHi
                ? 'अगर आपकी पासबुक में नीचे दी गई योजनाएं चालू नहीं हैं, तो इन आसान तरीकों से आज ही जुड़ें:'
                : 'If any of these schemes are not yet active in your passbook, follow these steps at your bank branch or Bank Mitra:'}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENROLLMENT_GUIDES.map((guide) => {
              const cover = covers.find((c) => c.scheme === guide.scheme);
              const isAlreadyActive = cover?.status === 'eligible';
              return (
                <Card
                  key={guide.scheme}
                  className={`p-5 space-y-2.5 ${
                    isAlreadyActive ? 'bg-emerald-50/30 border-emerald-200' : 'bg-white border-slate-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm sm:text-base text-slate-900">
                      {t(`schemes.${guide.scheme}.name`)}
                    </h3>
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-50 text-[#0f766e] border border-teal-200">
                      {isHi ? guide.premiumHi : guide.premiumEn}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-emerald-800">
                    {isHi ? guide.coverHi : guide.coverEn} • {isHi ? guide.ageHi : guide.ageEn}
                  </p>
                  <p className="text-xs text-slate-600 leading-relaxed">
                    {isAlreadyActive
                      ? isHi
                        ? '✓ यह योजना आपके खाते में पहले से चालू है। खाते में हर साल 25 मई से पहले पर्याप्त बैलेंस रखें।'
                        : '✓ Already active in your account. Keep sufficient balance before May 25 each year for auto-renewal.'
                      : isHi
                        ? guide.stepsHi
                        : guide.stepsEn}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Link to={`/case/${id}/scan`} className="sm:flex-1">
          <Button variant="outline" fullWidth>
            {isHi ? '📷 पासबुक के और पन्ने जोड़ें' : '📷 Scan More Passbook Pages'}
          </Button>
        </Link>
        <Link to="/" className="sm:flex-1">
          <Button variant="primary" fullWidth>
            {isHi ? 'मुख्य पृष्ठ पर जाएँ →' : 'Back to Home →'}
          </Button>
        </Link>
      </div>
    </div>
  );
}
