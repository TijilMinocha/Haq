import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { downloadAffidavit, downloadEscalation, downloadForm } from '@/api/downloads';
import type { CaseUpdate, CaseView, DocumentKind, Evaluation } from '@/api/types';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { daysLeftLabel, formatINR } from '@/lib/format';
import { speak, stopSpeaking } from '@/lib/speech';

import { AssistantSetup } from './AssistantSetup';
import { DOCUMENT_LABELS } from './tools';
import { START_CHIPS, useAssistant, type AssistantProblem, type Bubble } from './useAssistant';

const PHASE_LABEL: Record<'hi' | 'en', Record<string, string>> = {
  hi: {
    idle: 'माइक दबाकर बोलिए',
    listening: 'सुन रहा हूँ…',
    thinking: 'सोच रहा हूँ…',
    speaking: 'बोल रहा हूँ…',
  },
  en: {
    idle: 'Tap the mic and speak',
    listening: 'Listening…',
    thinking: 'Thinking…',
    speaking: 'Speaking…',
  },
};

const PROBLEM_TEXT: Record<AssistantProblem, { hi: string; en: string }> = {
  missing_key: { hi: 'पहले Gemini कुंजी जोड़ें।', en: 'Add a Gemini key first.' },
  bad_key: {
    hi: 'कुंजी काम नहीं कर रही। सेटिंग्स में दोबारा जाँचें।',
    en: 'The key was rejected. Check it in settings.',
  },
  bad_model: {
    hi: 'यह मॉडल नहीं मिला। सेटिंग्स में मॉडल का नाम ठीक करें।',
    en: 'That model ID was not found. Correct it in settings.',
  },
  quota: {
    hi: 'मुफ़्त सीमा कुछ देर के लिए भर गई है। एक मिनट बाद फिर बोलिए।',
    en: 'The free limit is used up for now. Try again in a minute.',
  },
  network: {
    hi: 'इंटरनेट या Gemini से संपर्क नहीं हो पाया।',
    en: 'Could not reach Gemini. Check the connection.',
  },
  blocked: {
    hi: 'यह सवाल नहीं भेजा जा सका। दूसरे शब्दों में बोलिए।',
    en: 'That request was blocked. Try saying it differently.',
  },
  unknown: { hi: 'कुछ गड़बड़ हो गई। फिर कोशिश करें।', en: 'Something went wrong. Try again.' },
  no_mic: {
    hi: 'माइक नहीं मिला। ब्राउज़र में अनुमति दें या नीचे लिखकर भेजें।',
    en: 'Microphone unavailable. Allow it in the browser, or type below.',
  },
  unreadable: {
    hi: 'यह फ़ोटो पढ़ी नहीं जा सकी। सीधी रोशनी में, पूरा पन्ना दिखाकर दोबारा लें।',
    en: 'That photo could not be read. Retake it flat, in even light, with the whole page visible.',
  },
  upload_failed: {
    hi: 'फ़ाइल नहीं भेजी जा सकी। दोबारा कोशिश करें।',
    en: 'The file did not upload. Try again.',
  },
};

export function AssistantScreen() {
  const assistant = useAssistant();
  const { bubbles, phase, problem, started, settings, lang, micSupported } = assistant;

  const [showSettings, setShowSettings] = useState(false);
  const [draft, setDraft] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const isHi = lang === 'hi';

  const latestFindings = bubbles.reduce<Evaluation | undefined>(
    (found, bubble) => (bubble.kind === 'findings' ? bubble.evaluation : found),
    undefined,
  );
  const hasDocuments = bubbles.some(
    (bubble) => bubble.kind === 'request' && bubble.state === 'read',
  );

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [bubbles.length, phase]);

  const sendDraft = (): void => {
    const text = draft.trim();
    if (text.length === 0) return;
    setDraft('');
    void assistant.submit(text);
  };

  const replay = (text: string): void => {
    stopSpeaking();
    speak(text, lang);
  };

  if (settings.apiKey.length === 0) {
    return (
      <div className="mx-auto max-w-xl space-y-4 pt-4">
        <div className="text-center space-y-2">
          <h1 className="text-2xl font-extrabold text-slate-900">
            {isHi ? 'हक़ मित्र — आवाज़ से बीमा सहायक' : 'Haq Mitra — voice insurance guide'}
          </h1>
          <p className="text-sm text-slate-600">
            {isHi
              ? 'बोलकर बताइए क्या मामला है, काग़ज़ात दिखाइए, और यहीं पर पता चलेगा कि कितना बीमा बनता है।'
              : 'Say what happened, show your documents, and see what cover you can claim — all on this one screen.'}
          </p>
        </div>
        <AssistantSetup
          settings={settings}
          lang={lang}
          onSave={(next) => {
            assistant.applySettings(next);
            setShowSettings(false);
          }}
        />
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100dvh-9rem)] min-h-[560px] max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-teal-50/60 px-3 py-2.5 sm:px-4">
        <div className="flex min-w-0 items-center gap-2.5">
          <span
            aria-hidden="true"
            className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#0f766e] text-base font-black text-white"
          >
            हक़
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-slate-900">
              {isHi ? 'हक़ मित्र' : 'Haq Mitra'}
            </p>
            <p
              className="truncate text-xs font-medium text-[#0f766e]"
              aria-live="polite"
            >
              {PHASE_LABEL[lang][phase] ?? PHASE_LABEL[lang]['idle']}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            aria-label={isHi ? 'सेटिंग्स' : 'Settings'}
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden="true">
              <circle cx="12" cy="12" r="3" />
              <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 9 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 4.6 9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z" />
            </svg>
          </button>
          <button
            type="button"
            onClick={assistant.restart}
            aria-label={isHi ? 'नया मामला' : 'New case'}
            className="grid h-9 w-9 place-items-center rounded-lg text-slate-600 hover:bg-white hover:text-slate-900"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v6h6M20 20v-6h-6" />
              <path strokeLinecap="round" d="M20 10a8 8 0 0 0-14-3M4 14a8 8 0 0 0 14 3" />
            </svg>
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto bg-slate-50/70 px-3 py-4 sm:px-4">
        {!started && bubbles.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-2 text-center">
            <p className="max-w-sm text-sm leading-relaxed text-slate-600 sm:text-base">
              {isHi
                ? 'कोई फ़ॉर्म नहीं। बस बोलिए — हक़ मित्र एक-एक सवाल पूछेगा, काग़ज़ात पढ़ेगा, और बताएगा कि कितना बीमा बनता है।'
                : 'No forms. Just talk: Haq Mitra asks one question at a time, reads your documents, and tells you what cover you can claim.'}
            </p>
            <Button size="lg" onClick={assistant.begin}>
              {isHi ? '🎙️ बात शुरू करें' : '🎙️ Start talking'}
            </Button>
            {!micSupported && (
              <p className="max-w-xs text-xs text-amber-800">
                {isHi
                  ? 'इस ब्राउज़र में माइक नहीं चलता — नीचे लिखकर भेजिए, सब कुछ वैसे ही काम करेगा।'
                  : 'This browser has no speech input — type below instead, everything else still works.'}
              </p>
            )}
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {START_CHIPS[lang].map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => void assistant.submit(chip)}
                  className="rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0f766e] hover:text-[#0f766e]"
                >
                  {chip}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {bubbles.map((bubble) => (
              <BubbleView
                key={bubble.id}
                bubble={bubble}
                isHi={isHi}
                lang={lang}
                canReplay={phase === 'idle'}
                onReplay={replay}
                onUpload={(file, kind) => void assistant.attachFile(file, kind)}
                onUpdateDetails={assistant.updateDetails}
                caseView={assistant.activeCaseView}
                savingDetails={assistant.savingDetails}
                evaluation={latestFindings}
                hasDocuments={hasDocuments}
              />
            ))}
            {!bubbles.some((b) => b.kind === 'user') && (
              <div className="space-y-2 pt-1">
                <div className="flex flex-wrap gap-2">
                  {START_CHIPS[lang].map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => void assistant.submit(chip)}
                      className="rounded-full border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#0f766e] hover:text-[#0f766e] cursor-pointer"
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                {!micSupported && (
                  <p className="text-xs text-amber-800">
                    {isHi
                      ? 'इस ब्राउज़र में माइक नहीं चलता — नीचे लिखकर भेजिए, सब कुछ वैसे ही काम करेगा।'
                      : 'This browser has no speech input — type below instead, everything else still works.'}
                  </p>
                )}
              </div>
            )}
            <div ref={endRef} />
          </div>
        )}
      </div>

      {problem && (
        <div className="border-t border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900 sm:px-4">
          {PROBLEM_TEXT[problem][lang]}
        </div>
      )}

      <div className="flex items-end gap-2 border-t border-slate-200 bg-white px-3 py-3 sm:px-4">
        <button
          type="button"
          onClick={assistant.toggleMic}
          disabled={phase === 'thinking'}
          aria-label={isHi ? 'माइक' : 'Microphone'}
          className={`grid h-14 w-14 shrink-0 place-items-center rounded-full text-white transition-colors disabled:opacity-50 ${
            phase === 'listening'
              ? 'bg-red-600 ring-4 ring-red-200'
              : phase === 'speaking'
                ? 'bg-[#0f766e] ring-4 ring-teal-200'
                : 'bg-[#0f766e] hover:bg-[#0d5f58]'
          }`}
        >
          {phase === 'thinking' ? (
            <span className="h-5 w-5 animate-spin rounded-full border-2 border-white border-t-transparent" />
          ) : (
            <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={1.9} aria-hidden="true">
              <rect x="9" y="2.5" width="6" height="11" rx="3" />
              <path strokeLinecap="round" d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
            </svg>
          )}
        </button>

        <div className="flex min-w-0 flex-1 items-end gap-2 rounded-2xl border border-slate-300 bg-white px-3 py-2 focus-within:border-[#0f766e] focus-within:ring-2 focus-within:ring-[#0f766e]/20">
          <input
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') sendDraft();
            }}
            placeholder={
              phase === 'listening'
                ? isHi
                  ? 'बोलिए…'
                  : 'Speak…'
                : isHi
                  ? 'या यहाँ लिखिए…'
                  : 'Or type here…'
            }
            className="min-w-0 flex-1 bg-transparent py-1 text-sm text-slate-900 outline-none placeholder:text-slate-400"
          />
          <button
            type="button"
            onClick={sendDraft}
            disabled={draft.trim().length === 0 || phase === 'thinking'}
            aria-label={isHi ? 'भेजें' : 'Send'}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#0f766e] text-white disabled:bg-slate-300"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={2} aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" d="m5 12 7-7 7 7M12 5v14" />
            </svg>
          </button>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-40 grid place-items-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md">
            <AssistantSetup
              settings={settings}
              lang={lang}
              onSave={(next) => {
                assistant.applySettings(next);
                setShowSettings(false);
              }}
              onDismiss={() => setShowSettings(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

interface BubbleViewProps {
  bubble: Bubble;
  isHi: boolean;
  lang: 'hi' | 'en';
  canReplay: boolean;
  onReplay: (text: string) => void;
  onUpload: (file: File, kind?: DocumentKind) => void;
  onUpdateDetails: (patch: CaseUpdate) => Promise<boolean>;
  caseView: CaseView | null;
  savingDetails: boolean;
  evaluation: Evaluation | undefined;
  hasDocuments: boolean;
}

function BubbleView({
  bubble,
  isHi,
  lang,
  canReplay,
  onReplay,
  onUpload,
  onUpdateDetails,
  caseView,
  savingDetails,
  evaluation,
  hasDocuments,
}: BubbleViewProps) {
  if (bubble.kind === 'assistant') {
    return (
      <div className="flex justify-start">
        <div className="max-w-[85%] rounded-2xl rounded-tl-md border border-slate-200 bg-white px-3.5 py-2.5 shadow-2xs">
          <p className="text-sm leading-relaxed text-slate-800">{bubble.text}</p>
          {canReplay && (
            <button
              type="button"
              onClick={() => onReplay(bubble.text)}
              className="mt-1.5 text-[11px] font-semibold text-[#0f766e] hover:underline"
            >
              🔊 {isHi ? 'फिर सुनें' : 'Play again'}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (bubble.kind === 'user') {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-tr-md bg-[#0f766e] px-3.5 py-2.5">
          <p className="text-sm leading-relaxed text-white">{bubble.text}</p>
        </div>
      </div>
    );
  }

  if (bubble.kind === 'notice') {
    return (
      <p className="mx-auto max-w-sm text-center text-xs text-slate-500">{bubble.text}</p>
    );
  }

  if (bubble.kind === 'case') {
    return (
      <Card className="border-[#0f766e]/40 bg-teal-50/40 p-3.5">
        <p className="text-[11px] font-bold uppercase tracking-wide text-[#0f766e]">
          {isHi ? 'केस खुल गया' : 'Case opened'}
        </p>
        <div className="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-1">
          <span className="font-mono text-lg font-black tracking-wide text-slate-900">
            {bubble.code}
          </span>
          <span className="text-xs text-slate-600">
            {isHi ? 'पिन' : 'PIN'}{' '}
            <span className="font-mono text-sm font-bold text-slate-900">{bubble.pin}</span>
          </span>
        </div>
        <p className="mt-1 text-[11px] leading-snug text-slate-600">
          {isHi
            ? 'यही कोड और पिन डालकर आप बाद में किसी भी फ़ोन से केस खोल सकते हैं।'
            : 'Write these down: code and PIN reopen this case from any phone.'}
        </p>
      </Card>
    );
  }

  if (bubble.kind === 'request') {
    const label = DOCUMENT_LABELS[bubble.docKind][lang];
    return (
      <Card className="space-y-2.5 border-slate-300 p-3.5">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="text-sm font-bold text-slate-900">{label}</p>
            {bubble.why.length > 0 && (
              <p className="text-xs leading-snug text-slate-600">{bubble.why}</p>
            )}
          </div>
          {bubble.state === 'read' && (
            <span className="shrink-0 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
              ✓ {isHi ? 'पढ़ा गया' : 'read'}
            </span>
          )}
        </div>

        {bubble.state === 'waiting' && (
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#0f766e]/40 bg-teal-50/40 px-3 py-3 text-sm font-semibold text-[#0f766e] hover:bg-teal-50">
            <span aria-hidden="true">📷</span>
            {isHi ? 'फ़ोटो लें या फ़ाइल चुनें' : 'Photograph or choose a file'}
            <input
              type="file"
              accept="image/*,application/pdf"
              capture="environment"
              className="hidden"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) onUpload(file);
                event.target.value = '';
              }}
            />
          </label>
        )}

        {bubble.state === 'reading' && (
          <p className="flex items-center gap-2 rounded-xl bg-slate-100 px-3 py-2.5 text-xs font-semibold text-slate-700">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-500 border-t-transparent" />
            {isHi ? 'पढ़ा जा रहा है…' : 'Reading the page…'}
          </p>
        )}
      </Card>
    );
  }

  if (bubble.kind === 'findings') {
    return (
      <FindingsCard
        evaluation={bubble.evaluation}
        lang={lang}
        hasDocuments={hasDocuments}
        onUpload={onUpload}
        onUpdateDetails={onUpdateDetails}
        caseView={caseView}
        savingDetails={savingDetails}
      />
    );
  }

  return <FinalCard caseId={bubble.caseId} isHi={isHi} evaluation={evaluation} />;
}

interface FindingsCardProps {
  evaluation: Evaluation;
  lang: 'hi' | 'en';
  hasDocuments: boolean;
  onUpload: (file: File, kind?: DocumentKind) => void;
  onUpdateDetails: (patch: CaseUpdate) => Promise<boolean>;
  caseView: CaseView | null;
  savingDetails: boolean;
}

function FindingsCard({
  evaluation,
  lang,
  hasDocuments,
  onUpload,
  onUpdateDetails,
  caseView,
  savingDetails,
}: FindingsCardProps) {
  const { t: translate } = useTranslation();
  const isHi = lang === 'hi';
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [eventType, setEventType] = useState<string>(caseView?.event.type ?? '');
  const [eventDate, setEventDate] = useState<string>(caseView?.event.date ?? '');
  const [subjectName, setSubjectName] = useState<string>(caseView?.subject.name ?? '');
  const [nomineeName, setNomineeName] = useState<string>(caseView?.nominee.name ?? '');
  const [savedMsg, setSavedMsg] = useState(false);

  const [syncedCase, setSyncedCase] = useState(caseView);
  if (caseView !== syncedCase) {
    setSyncedCase(caseView);
    setEventType(caseView?.event.type ?? '');
    setEventDate(caseView?.event.date ?? '');
    setSubjectName(caseView?.subject.name ?? '');
    setNomineeName(caseView?.nominee.name ?? '');
  }

  const covers = evaluation.covers.filter((cover) => cover.status !== 'not_found');
  const blockers = evaluation.flags.filter((flag) => flag.severity === 'blocker');
  const missingKinds = Array.from(
    new Set(
      evaluation.checklist
        .filter((item) => item.required && item.status === 'missing')
        .map((item) => item.document_kind),
    ),
  );

  const handleSaveDetails = async () => {
    setSavedMsg(false);
    const patch: CaseUpdate = {
      event: {
        type: eventType
          ? (eventType as 'natural_death' | 'accidental_death' | 'accidental_disability')
          : null,
        date: eventDate || null,
      },
      subject: {
        name: subjectName.trim() || null,
      },
      nominee: {
        name: nomineeName.trim() || null,
      },
    };
    const ok = await onUpdateDetails(patch);
    if (ok) {
      setSavedMsg(true);
      setDetailsOpen(false);
    }
  };

  return (
    <Card className="space-y-3 border-[#0f766e]/30 p-4">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
          {isHi ? 'अब तक मिला बीमा' : 'Cover found so far'}
        </span>
        <span className="text-[11px] font-medium text-slate-400">
          {isHi ? 'बैंक जाँच के बाद ही पक्का' : 'confirmed after bank check'}
        </span>
      </div>

      <p className="text-3xl font-black tracking-tight text-[#0f766e]">
        {formatINR(evaluation.total_claimable)}
      </p>

      {covers.length > 0 && (
        <ul className="space-y-1.5">
          {covers.map((cover) => (
            <li
              key={cover.scheme}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 px-3 py-2"
            >
              <span className="text-sm font-semibold text-slate-800">
                {translate(`schemes.${cover.scheme}.name`)}
              </span>
              <span className="flex items-center gap-2">
                <span className="text-sm font-bold text-slate-700">
                  {cover.amount > 0 ? formatINR(cover.amount) : '—'}
                </span>
                <StatusBadge status={cover.status} />
              </span>
            </li>
          ))}
        </ul>
      )}

      {blockers.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3">
          <p className="text-xs font-bold text-red-900">
            {isHi ? 'ये रुकावटें पहले ठीक करनी होंगी' : 'Fix these before filing'}
          </p>
          <ul className="mt-1 space-y-1">
            {blockers.map((flag) => (
              <li key={flag.code} className="text-xs leading-snug text-red-800">
                • {flag.message}
              </li>
            ))}
          </ul>
        </div>
      )}

      {missingKinds.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-800">
            {isHi ? 'अपलोड करें (अभी बाक़ी काग़ज़ात):' : 'Upload missing documents:'}
          </p>
          <div className="flex flex-wrap gap-1.5">
            {missingKinds.map((docKind) => (
              <label
                key={docKind}
                className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#0f766e]/40 bg-teal-50/50 px-2.5 py-1 text-[11px] font-semibold text-[#0f766e] hover:bg-teal-100/70"
              >
                <span aria-hidden="true">📤</span>
                <span>{DOCUMENT_LABELS[docKind][lang]}</span>
                <input
                  type="file"
                  accept="image/*,application/pdf"
                  capture="environment"
                  className="hidden"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) onUpload(file, docKind);
                    event.target.value = '';
                  }}
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {caseView && (
        <div className="border-t border-slate-100 pt-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                setDetailsOpen((prev) => !prev);
                setSavedMsg(false);
              }}
              className="text-xs font-semibold text-[#0f766e] hover:underline"
            >
              📅{' '}
              {detailsOpen
                ? isHi
                  ? 'विवरण बंद करें'
                  : 'Hide details form'
                : isHi
                  ? 'मृत्यु की तारीख / केस विवरण भरें'
                  : 'Add date of death / case details'}
            </button>
            {savedMsg && (
              <span className="text-[11px] font-semibold text-emerald-700">
                ✓ {isHi ? 'सेव हो गया' : 'Saved'}
              </span>
            )}
          </div>

          {detailsOpen && (
            <div className="mt-2.5 space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {isHi ? 'घटना का प्रकार' : 'Event type'}
                  </span>
                  <select
                    value={eventType}
                    onChange={(event) => setEventType(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  >
                    <option value="">{isHi ? 'चुनें...' : 'Select...'}</option>
                    <option value="natural_death">
                      {isHi ? 'सामान्य मृत्यु' : 'Natural death'}
                    </option>
                    <option value="accidental_death">
                      {isHi ? 'दुर्घटना मृत्यु' : 'Accidental death'}
                    </option>
                    <option value="accidental_disability">
                      {isHi ? 'दुर्घटना विकलांगता' : 'Accidental disability'}
                    </option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {isHi ? 'मृत्यु / घटना की तारीख' : 'Date of death / event'}
                  </span>
                  <input
                    type="date"
                    value={eventDate}
                    onChange={(event) => setEventDate(event.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {isHi ? 'खाताधारक का नाम' : 'Account holder name'}
                  </span>
                  <input
                    type="text"
                    value={subjectName}
                    onChange={(event) => setSubjectName(event.target.value)}
                    placeholder={isHi ? 'वैकल्पिक' : 'Optional'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </label>

                <label className="space-y-1">
                  <span className="font-semibold text-slate-700">
                    {isHi ? 'नॉमिनी का नाम' : 'Nominee name'}
                  </span>
                  <input
                    type="text"
                    value={nomineeName}
                    onChange={(event) => setNomineeName(event.target.value)}
                    placeholder={isHi ? 'वैकल्पिक' : 'Optional'}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                  />
                </label>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  size="sm"
                  loading={savingDetails}
                  onClick={() => void handleSaveDetails()}
                >
                  {isHi ? 'सेव करके दोबारा जाँचें' : 'Save & recheck'}
                </Button>
              </div>
            </div>
          )}
        </div>
      )}

      {evaluation.deadlines.length > 0 && (
        <ul className="space-y-1">
          {evaluation.deadlines.map((deadline) => (
            <li
              key={`${deadline.scheme}-${deadline.code}`}
              className="flex items-center justify-between gap-2 text-xs text-slate-700"
            >
              <span className="font-semibold">{translate(`schemes.${deadline.scheme}.name`)}</span>
              <span
                className={
                  deadline.days_left < 30 ? 'font-bold text-red-700' : 'font-medium text-slate-600'
                }
              >
                {daysLeftLabel(deadline.days_left, translate)}
              </span>
            </li>
          ))}
        </ul>
      )}

      {evaluation.total_claimable === 0 && covers.length === 0 && (
        <p className="text-xs text-slate-600 leading-relaxed">
          {hasDocuments
            ? isHi
              ? 'अपलोड किए गए पन्ने में कोई बीमा प्रीमियम कटौती (₹436 या ₹20) नहीं मिली। अगर पासबुक के और पन्ने हैं (खासकर मई–जून की एंट्री), तो उन्हें अपलोड करें।'
              : 'No insurance premium debit (₹436 or ₹20) was found on the uploaded page. If your passbook has other pages (especially May–June entries), please upload those.'
            : isHi
              ? 'अभी तक कोई बीमा नहीं मिला — पासबुक की फ़ोटो पढ़ने के बाद पता चलेगा।'
              : 'No cover found yet — this fills in once the passbook is read.'}
        </p>
      )}
    </Card>
  );
}

function FinalCard({
  caseId,
  isHi,
  evaluation,
}: {
  caseId: string;
  isHi: boolean;
  evaluation: Evaluation | undefined;
}) {
  const schemes = (evaluation?.covers ?? [])
    .filter((cover) => cover.amount > 0)
    .map((cover) => cover.scheme);
  const primary = schemes[0];
  const hasMismatch = (evaluation?.flags ?? []).some((flag) => flag.code === 'name_mismatch');

  if (schemes.length === 0) {
    return (
      <Card className="space-y-2 border-slate-300 bg-slate-50/60 p-4">
        <p className="text-sm font-bold text-slate-900">
          {isHi ? 'कोई दावा योग्य बीमा नहीं मिला' : 'No claimable cover found'}
        </p>
        <p className="text-xs leading-relaxed text-slate-600">
          {isHi
            ? 'अपलोड किए गए काग़ज़ात में PMJJBY/PMSBY प्रीमियम या RuPay कार्ड का योग्य लेन-देन नहीं मिला, इसलिए अभी कोई दावा फ़ॉर्म नहीं बना है। अगर पासबुक के मई–जून वाले पन्ने अलग हैं, तो उन्हें दोबारा अपलोड करके जाँचें।'
            : 'No PMJJBY/PMSBY premium debit or qualifying RuPay transaction was found in the uploaded documents, so no claim forms were generated. If your May–June passbook entries are on another page, upload that page to re-check.'}
        </p>
      </Card>
    );
  }

  return (
    <Card className="space-y-2.5 border-slate-300 p-4">
      <p className="text-sm font-bold text-slate-900">
        {isHi ? 'दावा फ़ॉर्म भरकर तैयार हैं' : 'Your claim forms are ready'}
      </p>
      <p className="text-xs leading-snug text-slate-600">
        {isHi
          ? 'फ़ॉर्म डाउनलोड करके बैंक शाखा में जमा करें। साथ में सूची में लिखे काग़ज़ात ले जाएँ।'
          : 'Download, sign, and submit at the bank branch together with the documents on your checklist.'}
      </p>
      <div className="flex flex-wrap gap-2">
        {schemes.map((scheme) => (
          <button
            key={scheme}
            type="button"
            onClick={() => void downloadForm(caseId, scheme).catch(() => undefined)}
            className="rounded-lg border border-[#0f766e] px-3 py-2 text-xs font-bold text-[#0f766e] hover:bg-teal-50"
          >
            ⬇ {scheme} {isHi ? 'फ़ॉर्म' : 'form'}
          </button>
        ))}
        {primary !== undefined && (
          <button
            type="button"
            onClick={() => void downloadEscalation(caseId, primary).catch(() => undefined)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            ⬇ {isHi ? 'शिकायत पत्र' : 'Escalation letter'}
          </button>
        )}
        {hasMismatch && (
          <button
            type="button"
            onClick={() => void downloadAffidavit(caseId).catch(() => undefined)}
            className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
          >
            ⬇ {isHi ? 'शपथ पत्र (PDF)' : 'Affidavit (PDF)'}
          </button>
        )}
      </div>
    </Card>
  );
}
