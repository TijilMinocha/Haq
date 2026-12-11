import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router';
import { useCase } from '@/api/hooks';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge, type CoverStatus } from '@/components/ui/StatusBadge';
import { formatINR } from '@/lib/format';
import { shareCaseOnWhatsApp } from '@/lib/share';
import { speak } from '@/lib/speech';

const ENROLLMENT_GUIDES = [
  {
    scheme: 'PMJJBY',
    maxCover: 200000,
    premiumHi: '₹436 / वर्ष',
    premiumEn: '₹436 / year',
    coverHi: '₹2,00,000 जीवन बीमा',
    coverEn: '₹2,00,000 Life Cover',
    ageHi: 'उम्र: 18–50 वर्ष',
    ageEn: 'Age: 18–50 yrs',
    whereHi: 'बैंक शाखा, बैंक मित्र (CSP), या बैंक मोबाइल ऐप / नेटबैंकिंग',
    whereEn: 'Home bank branch, Bank Mitra (CSP), or bank mobile app / netbanking',
    stepsHi:
      'आधार व पासबुक लेकर जाएँ और 1 पन्ने का PMJJBY ऑटो-डेबिट सहमति फ़ॉर्म भरें। हर साल 25–31 मई को ₹436 कटते हैं।',
    stepsEn:
      'Carry your passbook and Aadhaar and submit the 1-page PMJJBY auto-debit consent form. ₹436 renews automatically every May.',
  },
  {
    scheme: 'PMSBY',
    maxCover: 200000,
    premiumHi: '₹20 / वर्ष',
    premiumEn: '₹20 / year',
    coverHi: '₹2,00,000 दुर्घटना बीमा',
    coverEn: '₹2,00,000 Accident Cover',
    ageHi: 'उम्र: 18–70 वर्ष',
    ageEn: 'Age: 18–70 yrs',
    whereHi: 'बैंक शाखा, बैंक मित्र (CSP), या jansuraksha.in / SMS बैंकिंग',
    whereEn: 'Home bank branch, Bank Mitra (CSP), or jansuraksha.in / SMS banking',
    stepsHi:
      'सिर्फ़ ₹20 सालाना में दुर्घटना मृत्यु व विकलांगता सुरक्षा। बैंक/CSP पर PMSBY सहमति फ़ॉर्म भरें और ₹50+ बैलेंस रखें।',
    stepsEn:
      'Only ₹20/year for accidental death & disability cover. Submit the PMSBY consent form at your branch/CSP and keep ₹50+ balance.',
  },
  {
    scheme: 'RUPAY_PMJDY',
    maxCover: 200000,
    premiumHi: 'निःशुल्क (PMJDY के साथ)',
    premiumEn: 'Free with Jan Dhan A/c',
    coverHi: '₹2,00,000 तक दुर्घटना कवर',
    coverEn: 'Up to ₹2,00,000 Accident Cover',
    ageHi: 'सभी RuPay PMJDY कार्डधारक',
    ageEn: 'All RuPay PMJDY Cardholders',
    whereHi: 'आपकी होम बैंक शाखा (जन धन खाता)',
    whereEn: 'Your home bank branch (Jan Dhan account)',
    stepsHi:
      'यदि RuPay डेबिट कार्ड नहीं है तो बैंक में आवेदन करें। चालू रखने के लिए हर 90 दिन में 1 बार ATM या दुकान पर कार्ड उपयोग करें।',
    stepsEn:
      'Request a RuPay Debit Card if you do not have one. Use it at an ATM, shop, or Bank Mitra once every 90 days to keep it active.',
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
  const activeCovers = covers.filter(
    (c) => c.status === 'eligible' || c.status === 'likely_eligible',
  );
  const missingCovers = covers.filter(
    (c) => c.status === 'not_found' || c.status === 'lapsed' || c.status === 'ineligible',
  );
  const missingGap = missingCovers.reduce((sum, c) => {
    const guide = ENROLLMENT_GUIDES.find((g) => g.scheme === c.scheme);
    return sum + (guide?.maxCover ?? 200000);
  }, 0);
  const missingNames = missingCovers.map((c) => t(`schemes.${c.scheme}.name`)).join(', ');

  return (
    <div className="space-y-6 sm:space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <div>
          <span className="inline-block rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-900">
            🛡️ {isHi ? 'जीवित सुरक्षा जाँच' : 'Living Protection Check'}
          </span>
          <h1 className="mt-2 text-2xl sm:text-3xl font-extrabold text-slate-900">
            {isHi ? 'आपके खाते की बीमा स्थिति' : 'Your Insurance Protection Status'}
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {missingCovers.length > 0
              ? isHi
                ? 'आपकी पासबुक में कुछ योजनाएँ चालू नहीं मिलीं — नीचे जानें कि इन्हें कहाँ और कैसे चालू करें।'
                : 'Some government insurance covers are not yet active in your passbook. Follow the steps below to activate them.'
              : isHi
                ? 'आपकी सभी मुख्य योजनाएँ चालू हैं। इन्हें सक्रिय रखने और परिवार को बताने के नियम नीचे देखें।'
                : 'Your covers are active. Review how to keep them active and share the claim guide with your family.'}
          </p>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            shareCaseOnWhatsApp({
              caseCode: caseData.code,
              totalClaimable: caseData.evaluation.total_claimable,
              activeCovers: activeCovers.map((c) => t(`schemes.${c.scheme}.name`)),
              missingCovers: missingCovers.map((c) => t(`schemes.${c.scheme}.name`)),
              missingGap,
              lang,
            })
          }
        >
          📲 {isHi ? 'WhatsApp पर भेजें' : 'Share on WhatsApp'}
        </Button>
      </div>

      {/* Scheme-by-Scheme Status Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {covers.map((cover) => {
          const isMissing =
            cover.status === 'not_found' ||
            cover.status === 'lapsed' ||
            cover.status === 'ineligible';
          return (
            <Card
              key={cover.scheme}
              className={`p-4 sm:p-5 space-y-2.5 ${
                isMissing
                  ? 'bg-amber-50/40 border-amber-300'
                  : 'bg-white border-emerald-200'
              }`}
            >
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
          );
        })}
      </div>

      {/* PRIORITY 1: Missing Covers — How & Where to Activate (Shown ABOVE active tips!) */}
      {missingCovers.length > 0 && (
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-amber-300 bg-amber-50/70 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
              <div className="space-y-1">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                  {isHi ? '⚠️ सुरक्षा कमी — तुरंत चालू करें' : '⚠️ Action Needed — Missing Insurance Cover'}
                </p>
                <h2 className="text-xl sm:text-2xl font-black text-slate-950">
                  {isHi
                    ? `आप ${formatINR(missingGap)} तक के सरकारी बीमा से वंचित हैं`
                    : `You are missing up to ${formatINR(missingGap)} in government cover`}
                </h2>
                <p className="text-xs sm:text-sm text-slate-700">
                  {isHi
                    ? `चालू नहीं मिलीं: ${missingNames}`
                    : `Not active on this passbook: ${missingNames}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() =>
                  speak(
                    isHi
                      ? `आपकी पासबुक में ${missingNames} चालू नहीं मिला। कृपया अपनी बैंक शाखा या पास के बैंक मित्र केंद्र पर पासबुक और आधार लेकर जाएँ और इन्हें आज ही चालू करवाएँ।`
                      : `${missingNames} were not found active on your passbook. Please visit your home bank branch or a nearby Bank Mitra with your passbook and Aadhaar to activate them.`,
                    lang,
                  )
                }
                className="px-3 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-900 hover:bg-amber-100 cursor-pointer shrink-0 self-start"
              >
                🔊 {isHi ? 'बोलकर सुनें' : 'Read Aloud'}
              </button>
            </div>

            {/* Where to go & what to carry */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl bg-white border border-amber-200 p-3.5 space-y-1">
                <p className="font-bold text-slate-900">
                  📍 {isHi ? 'कहाँ जाएँ (Where to Activate)' : 'Where to Go'}
                </p>
                <p className="text-slate-600 leading-relaxed">
                  {isHi
                    ? 'अपनी होम बैंक शाखा, किसी भी नज़दीकी बैंक मित्र (CSP) केंद्र, या बैंक के मोबाइल ऐप / नेटबैंकिंग से चालू करें।'
                    : 'Visit your home bank branch, any nearby Bank Mitra (CSP kiosk), or activate online via your bank app / netbanking.'}
                </p>
              </div>
              <div className="rounded-xl bg-white border border-amber-200 p-3.5 space-y-1">
                <p className="font-bold text-slate-900">
                  🎒 {isHi ? 'साथ क्या ले जाएँ (What to Carry)' : 'What to Bring'}
                </p>
                <p className="text-slate-600 leading-relaxed">
                  {isHi
                    ? 'बैंक पासबुक, आधार कार्ड, नॉमिनी का नाम व जन्मतिथि, और खाते में कम से कम ₹500 बैलेंस।'
                    : 'Bank passbook, Aadhaar card, nominee name & date of birth, and at least ₹500 balance in the account.'}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {ENROLLMENT_GUIDES.map((guide) => {
              const cover = covers.find((c) => c.scheme === guide.scheme);
              const isAlreadyActive =
                cover?.status === 'eligible' || cover?.status === 'likely_eligible';
              return (
                <Card
                  key={guide.scheme}
                  className={`p-5 space-y-2.5 ${
                    isAlreadyActive
                      ? 'bg-emerald-50/30 border-emerald-200'
                      : 'bg-white border-2 border-amber-300 shadow-2xs'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-bold text-sm sm:text-base text-slate-900">
                      {t(`schemes.${guide.scheme}.name`)}
                    </h3>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                        isAlreadyActive
                          ? 'bg-emerald-100 text-emerald-900 border-emerald-200'
                          : 'bg-amber-100 text-amber-900 border-amber-300'
                      }`}
                    >
                      {isAlreadyActive
                        ? isHi
                          ? '✓ चालू है'
                          : '✓ Active'
                        : isHi
                          ? guide.premiumHi
                          : guide.premiumEn}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-slate-700">
                    {isHi ? guide.coverHi : guide.coverEn} • {isHi ? guide.ageHi : guide.ageEn}
                  </p>
                  {isAlreadyActive ? (
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      {isHi
                        ? 'यह कवर आपकी पासबुक में सक्रिय मिला है। नीचे दिए गए नियमों से इसे चालू रखें।'
                        : 'Already active on your passbook. Follow the maintenance checklist below to keep it valid.'}
                    </p>
                  ) : (
                    <div className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
                      <p>
                        <strong className="text-slate-900">{isHi ? 'कहाँ:' : 'Where:'}</strong>{' '}
                        {isHi ? guide.whereHi : guide.whereEn}
                      </p>
                      <p>{isHi ? guide.stepsHi : guide.stepsEn}</p>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* Alerts List */}
      {alerts.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-base sm:text-lg font-bold text-slate-900">
            {isHi ? 'पासबुक से मिली सूचनाएँ' : 'Passbook Alerts'}
          </h2>
          {alerts.map((alert, idx) => {
            const isActive = alert.code === 'alert.cover_active';
            const isLapsed = alert.code === 'alert.cover_lapsed';
            const isExpiring = alert.code === 'alert.rupay_expiring';

            return (
              <Card
                key={idx}
                className={`p-4 sm:p-5 space-y-1.5 border ${
                  isActive
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : isLapsed
                      ? 'border-red-300 bg-red-50/40'
                      : 'border-amber-300 bg-amber-50/40'
                }`}
              >
                <div className="flex items-start gap-3">
                  <span className="text-xl">
                    {isActive ? '✅' : isLapsed ? '⚠️' : isExpiring ? '⏰' : 'ℹ️'}
                  </span>
                  <div className="flex-1">
                    <p
                      className={`font-bold text-sm sm:text-base ${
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
                      <p className="text-xs font-semibold text-slate-600 mt-0.5">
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

      {/* Active Cover Maintenance & Nominee Preparedness */}
      {activeCovers.length > 0 && (
        <div className="space-y-4 pt-2 border-t border-slate-200">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              ✅{' '}
              {isHi
                ? 'सक्रिय बीमा चालू रखने व परिवार की तैयारी के 3 नियम'
                : 'Keep Active Covers Valid & Prepare Your Family'}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="p-4 sm:p-5 space-y-1.5 bg-white border-slate-200">
              <p className="font-bold text-sm text-slate-900">
                1. {isHi ? '25 मई से पहले ₹500 बैलेंस रखें' : 'Keep ₹500+ Before May 25'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isHi
                  ? 'PMJJBY (₹436) और PMSBY (₹20) का सालाना प्रीमियम 25–31 मई के बीच ऑटो-डेबिट होता है।'
                  : 'PMJJBY (₹436) and PMSBY (₹20) auto-debit between May 25 and May 31 each year.'}
              </p>
            </Card>

            <Card className="p-4 sm:p-5 space-y-1.5 bg-white border-slate-200">
              <p className="font-bold text-sm text-slate-900">
                2. {isHi ? 'हर 90 दिन में RuPay कार्ड चलाएँ' : 'Use RuPay Card Every 90 Days'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isHi
                  ? 'RuPay दुर्घटना बीमा चालू रखने के लिए हर 90 दिन में 1 बार ATM, दुकान या बैंक मित्र पर कार्ड इस्तेमाल करें।'
                  : 'Make at least 1 ATM, POS, or Bank Mitra transaction every 90 days to keep RuPay cover active.'}
              </p>
            </Card>

            <Card className="p-4 sm:p-5 space-y-1.5 bg-white border-slate-200">
              <p className="font-bold text-sm text-slate-900">
                3. {isHi ? 'पासबुक में नॉमिनी का नाम जाँचें' : 'Verify Nominee in Passbook'}
              </p>
              <p className="text-xs text-slate-600 leading-relaxed">
                {isHi
                  ? 'पासबुक में नॉमिनी का नाम व वर्तनी सही दर्ज हो, ताकि ज़रूरत पड़ने पर तुरंत भुगतान हो सके।'
                  : 'Ensure your nominee name is registered and spelled accurately to avoid Legal Heir delays.'}
              </p>
            </Card>
          </div>

          <Card className="p-5 space-y-2.5 bg-white border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h3 className="font-bold text-sm sm:text-base text-slate-900">
                👨‍👩‍👧{' '}
                {isHi
                  ? 'परिवार / नॉमिनी के लिए दावा गाइड'
                  : 'Nominee Claim Guide (Share With Family)'}
              </h3>
              <span className="text-[11px] font-semibold text-[#0f766e] bg-teal-50 border border-teal-200 px-2.5 py-0.5 rounded-full self-start">
                {isHi ? 'DFS नियम: 7+7 दिन में भुगतान' : 'DFS SLA: 7+7 Days Settlement'}
              </span>
            </div>
            <ul className="space-y-1.5 text-xs text-slate-700 leading-relaxed">
              <li>
                • <strong>PMJJBY (₹2,00,000):</strong>{' '}
                {isHi
                  ? 'किसी भी कारण मृत्यु पर — 30 दिन में (अधिकतम 90 दिन कारण सहित) होम बैंक शाखा में मृत्यु प्रमाण पत्र, नॉमिनी आधार और पासबुक/कैंसिल चेक जमा करें।'
                  : 'Death due to any reason — submit Death Certificate, Nominee KYC, and Passbook/Cancelled Cheque at home branch within 30 days (up to 90 days with reason).'}
              </li>
              <li>
                • <strong>PMSBY (₹2,00,000):</strong>{' '}
                {isHi
                  ? 'दुर्घटना मृत्यु या विकलांगता पर — मृत्यु/विकलांगता प्रमाण पत्र के साथ पुलिस FIR और पोस्टमार्टम रिपोर्ट (PMR) जोड़ना अनिवार्य है।'
                  : 'Accidental death or disability — FIR and Post-Mortem Report (or Civil Surgeon Disability Certificate) are mandatory with Nominee KYC.'}
              </li>
              <li>
                • <strong>RuPay PMJDY (₹1L–₹2L):</strong>{' '}
                {isHi
                  ? 'दुर्घटना की तारीख से 90 दिन के भीतर सूचना देना अनिवार्य है। पासबुक में पिछले 90 दिन का कार्ड लेन-देन प्रमाण साथ रखें।'
                  : 'Intimate within 90 days (hard cutoff) with FIR, Post-Mortem, and passbook proof of RuPay transaction in the prior 90 days.'}
              </li>
            </ul>
          </Card>
        </div>
      )}

      {/* Action Footer */}
      <div className="flex flex-col sm:flex-row gap-3 pt-2">
        <Link to={`/case/${id}/scan`} className="sm:flex-1">
          <Button variant="outline" fullWidth>
            {isHi ? '📷 पासबुक के और पन्ने जोड़ें' : '📷 Scan More Passbook Pages'}
          </Button>
        </Link>
        <Link to="/dashboard" className="sm:flex-1">
          <Button variant="primary" fullWidth>
            {isHi ? 'डैशबोर्ड पर वापस जाएँ →' : 'Go to Dashboard →'}
          </Button>
        </Link>
      </div>
    </div>
  );
}
