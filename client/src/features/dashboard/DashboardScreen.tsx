import { useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router';
import { useCreateCase, useLogout, useMe, useOperatorCases } from '@/api/hooks';
import type { components } from '@/api/schema';
import type { CaseSummary } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { isOperator, subscribeOperator } from '@/lib/authStore';
import { forgetCase, listSavedCases, type SavedCase } from '@/lib/caseStore';
import { formatINR } from '@/lib/format';

type ModeChoice = 'claim' | 'protect';
type Language = components['schemas']['Language'];

export function DashboardScreen() {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const isHi = i18n.language !== 'en';

  const loggedIn = useSyncExternalStore(subscribeOperator, isOperator);
  const meQuery = useMe();
  const logout = useLogout();
  const createCase = useCreateCase();
  const casesQuery = useOperatorCases({});
  const savedCases = (casesQuery.data as CaseSummary[] | undefined) ?? [];

  const [guestCases, setGuestCases] = useState<SavedCase[]>(() => listSavedCases());
  const [selectedMode, setSelectedMode] = useState<ModeChoice | null>(null);
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState<string | null>(null);

  const handleStartCase = (mode: ModeChoice) => {
    setSelectedMode(mode);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleConfirmCreate = async () => {
    if (!/^\d{4}$/.test(pin)) {
      setPinError(isHi ? 'कृपया 4 अंकों का पिन डालें' : 'Please enter a 4-digit numeric PIN');
      return;
    }
    setPinError(null);

    const lang: Language = isHi ? 'hi' : 'en';
    const mode = selectedMode ?? 'protect';

    try {
      const result = await createCase.mutateAsync({ mode, language: lang, pin });
      navigate(`/case/${result.case_id}/created`, {
        state: { code: result.case_code, pin, mode },
      });
    } catch {
      setPinError(t('errors.unknown_error'));
    }
  };

  return (
    <div className="space-y-8 sm:space-y-10">
      {/* User Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#0f766e]">
            {isHi ? 'नागरिक सेवा केंद्र' : 'Haq Workspace'}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-0.5">
            {loggedIn
              ? isHi
                ? `नमस्ते, ${meQuery.data?.name ?? 'सदस्य'}`
                : `Welcome, ${meQuery.data?.name ?? 'Member'}`
              : isHi
                ? 'आपका बीमा सहायक केंद्र'
                : 'Your Insurance Workspace'}
          </h1>
          {loggedIn && <p className="text-xs sm:text-sm text-slate-500">{meQuery.data?.email}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link to="/resume">
            <Button variant="outline" size="sm">
              🔑 {isHi ? 'कोड से केस खोलें' : 'Resume by Code'}
            </Button>
          </Link>
          {loggedIn ? (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                logout();
                navigate('/');
              }}
            >
              {isHi ? 'लॉगआउट' : 'Logout'}
            </Button>
          ) : (
            <Link to="/account">
              <Button variant="primary" size="sm">
                {isHi ? 'खाता बनाएँ / लॉगिन' : 'Sign In (Optional)'}
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* PIN Setup Card when starting a new check/claim */}
      {selectedMode && (
        <Card highlight className="max-w-xl mx-auto space-y-4 border-2 border-[#0f766e] bg-teal-50/50 p-5 sm:p-6 shadow-sm">
          <div>
            <h2 className="text-lg sm:text-xl font-bold text-slate-900">
              {isHi ? '4 अंकों का सुरक्षा पिन चुनें' : 'Set 4-digit Case PIN'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
              {isHi
                ? 'यह केस आपके खाते में सुरक्षित रहेगा। साथ ही पिन से आप इसे किसी भी फ़ोन से खोल सकेंगे।'
                : 'This case stays saved in your account, and this PIN lets you reopen it from any phone.'}
            </p>
          </div>

          <div>
            <input
              type="tel"
              maxLength={4}
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ''))}
              placeholder="----"
              className="w-full text-center tracking-widest text-3xl font-bold font-mono h-14 rounded-xl border border-slate-300 bg-white placeholder:text-slate-400/50 focus:outline-none focus:ring-2 focus:ring-[#0f766e]"
            />
            {pinError && <p className="mt-1.5 text-sm font-medium text-red-600">{pinError}</p>}
          </div>

          <div className="flex gap-3">
            <Button
              variant="secondary"
              fullWidth
              onClick={() => setSelectedMode(null)}
              disabled={createCase.isPending}
            >
              {t('common.cancel')}
            </Button>
            <Button
              variant="primary"
              fullWidth
              loading={createCase.isPending}
              onClick={handleConfirmCreate}
            >
              {t('common.continue')}
            </Button>
          </div>
        </Card>
      )}

      {/* Main Options: Living Check, Family Claim, Voice Assistant */}
      <div className="space-y-4">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-lg sm:text-xl font-bold text-slate-900">
            {isHi ? 'आज आप क्या करना चाहते हैं?' : 'What would you like to do today?'}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {/* 1. Living Cover Check + Yojana Enrollment */}
          <button
            type="button"
            onClick={() => handleStartCase('protect')}
            className="text-left rounded-2xl border-2 border-[#0f766e]/40 bg-teal-50/25 p-5 sm:p-6 transition-all hover:border-[#0f766e] hover:shadow-xs cursor-pointer group flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-800 text-2xl group-hover:scale-105 transition-transform">
                🛡️
              </span>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#0f766e]">
                  {t('landing.protect_title')}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {isHi
                    ? 'जाँचें कि आपका बीमा चालू है या नहीं — और अगर योजना शुरू नहीं है तो उसे शुरू करने के नियम जानें।'
                    : 'Check if your own insurance is active — or get step-by-step guidance to start the yojana.'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#0f766e]">
              {isHi ? 'सुरक्षा जाँच शुरू करें →' : 'Start Living Check →'}
            </span>
          </button>

          {/* 2. Family Claim (Deceased / Accident) */}
          <button
            type="button"
            onClick={() => handleStartCase('claim')}
            className="text-left rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 transition-all hover:border-[#0f766e] hover:shadow-xs cursor-pointer group flex flex-col justify-between gap-4"
          >
            <div className="space-y-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-teal-100 text-[#0f766e] text-2xl group-hover:scale-105 transition-transform">
                🏛️
              </span>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900 group-hover:text-[#0f766e]">
                  {t('landing.claim_title')}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                  {t('landing.claim_desc')}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-[#0f766e]">
              {isHi ? 'दावा प्रक्रिया शुरू करें →' : 'Start Family Claim →'}
            </span>
          </button>

          {/* 3. Talk to Haq Mitra (Voice AI) */}
          <Link
            to="/assistant"
            className="text-left rounded-2xl border-2 border-[#0f766e] bg-[#0f766e] p-5 sm:p-6 text-white transition-all hover:bg-[#0d5f58] flex flex-col justify-between gap-4 group"
          >
            <div className="space-y-3">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15 text-2xl group-hover:scale-105 transition-transform">
                🎙️
              </span>
              <div>
                <h3 className="text-base sm:text-lg font-bold">
                  {isHi ? 'हक़ मित्र से बोलकर बात करें' : 'Talk to Haq Mitra'}
                </h3>
                <p className="mt-1.5 text-xs sm:text-sm text-teal-50/90 leading-relaxed">
                  {isHi
                    ? 'बिना किसी फॉर्म के बस बोलकर अपनी स्थिति बताएं। मित्र खुद सवाल पूछकर कागज़ात जाँचेगा।'
                    : 'Just speak your situation in Hindi or English. Haq Mitra guides you step by step.'}
                </p>
              </div>
            </div>
            <span className="text-xs font-bold text-white">
              {isHi ? 'बोलकर शुरू करें →' : 'Open Voice Guide →'}
            </span>
          </Link>
        </div>
      </div>

      {/* Saved Cases Section (Account cases when logged in, localStorage cases for guests) */}
      <div className="space-y-4 pt-2 border-t border-slate-200">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-slate-900">
            {isHi ? 'मेरे केस' : 'My Saved Cases'} ({loggedIn ? savedCases.length : guestCases.length})
          </h2>
          {!loggedIn && (
            <Link to="/account" className="text-xs font-semibold text-[#0f766e] hover:underline">
              {isHi ? 'सभी डिवाइस पर सेव करने के लिए लॉगिन करें →' : 'Sign in to sync across devices →'}
            </Link>
          )}
        </div>

        {loggedIn ? (
          casesQuery.isLoading ? (
            <Card className="p-8 text-center text-slate-500">{t('common.loading')}</Card>
          ) : savedCases.length === 0 ? (
            <Card className="p-6 text-center text-sm text-slate-500 border-dashed border-2 border-slate-200 bg-slate-50/50">
              {isHi
                ? 'अभी कोई पुराना केस नहीं है। ऊपर किसी भी विकल्प से शुरू करने पर आपका केस यहीं सुरक्षित रहेगा।'
                : 'No saved cases yet. Any check or claim you start above will automatically stay saved here.'}
            </Card>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedCases.map((c) => {
                const target = c.mode === 'protect' ? `/case/${c.id}/alerts` : `/case/${c.id}/result`;
                return (
                  <Link
                    key={c.id}
                    to={target}
                    className="block rounded-2xl border border-slate-200 bg-white p-5 transition-all hover:border-[#0f766e] hover:shadow-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <span className="font-mono text-xs font-bold text-[#0f766e] bg-teal-50 px-2 py-0.5 rounded">
                          {c.code}
                        </span>
                        <h3 className="font-bold text-base text-slate-900 mt-1.5">
                          {c.subject_name || (isHi ? 'नाम दर्ज नहीं' : 'Unnamed Case')}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {c.mode === 'protect'
                            ? isHi
                              ? '🛡️ जीवित सुरक्षा जाँच'
                              : '🛡️ Living Cover Check'
                            : isHi
                              ? '🏛️ परिवार बीमा दावा'
                              : '🏛️ Family Insurance Claim'}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-base text-emerald-900 block font-mono">
                          {formatINR(c.total_claimable)}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          {new Date(c.updated_at).toLocaleDateString()}
                        </span>
                      </div>
                    </div>
                    <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0f766e]">
                      <span>{isHi ? 'जहाँ छोड़ा था वहाँ से आगे बढ़ें' : 'Continue where you left off'}</span>
                      <span>→</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )
        ) : guestCases.length === 0 ? (
          <Card className="p-6 text-center text-sm text-slate-500 border-dashed border-2 border-slate-200 bg-slate-50/50">
            {isHi
              ? 'अभी कोई पुराना केस नहीं है। ऊपर किसी भी विकल्प से शुरू करें।'
              : 'No saved cases yet. Start a check or claim above to begin.'}
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {guestCases.map((c) => (
              <Card key={c.caseId} className="p-5 flex flex-col justify-between gap-3 bg-white border-slate-200">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-sm font-bold text-[#0f766e] bg-teal-50 px-2.5 py-1 rounded">
                      {c.code || c.caseId}
                    </span>
                    <p className="text-xs text-slate-500 mt-2">
                      {isHi ? 'सहेजा गया:' : 'Saved:'} {new Date(c.savedAt).toLocaleString()}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      forgetCase(c.caseId);
                      setGuestCases(listSavedCases());
                    }}
                    className="text-xs text-slate-400 hover:text-red-600 cursor-pointer"
                    aria-label={isHi ? 'हटाएँ' : 'Remove'}
                  >
                    ✕
                  </button>
                </div>
                <Link
                  to={`/case/${c.caseId}/result`}
                  className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs font-semibold text-[#0f766e] hover:underline"
                >
                  <span>{isHi ? 'केस खोलें और आगे बढ़ें' : 'Open & Continue Case'}</span>
                  <span>→</span>
                </Link>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
