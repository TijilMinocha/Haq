import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { api, unwrap } from '@/api/client';
import { isApiError } from '@/api/errors';
import type { CaseUpdate, CaseView, DocumentKind, Evaluation } from '@/api/types';
import {
  isSpeechRecognitionSupported,
  isSpeechSynthesisSupported,
  listenOnce,
  speak,
  stopSpeaking,
} from '@/lib/speech';

import {
  AssistantError,
  type AssistantErrorCode,
  type GeminiPart,
  type GeminiTurn,
  callsOf,
  generate,
  textOf,
  trimHistory,
} from './gemini';
import { systemPrompt } from './prompt';
import { loadSettings, saveSettings, type AssistantSettings } from './settings';
import {
  TOOLS,
  executeTool,
  fallbackSummaryResponse,
  summarise,
  uploadDocument,
  type ToolOutcome,
} from './tools';

export type Phase = 'idle' | 'thinking' | 'speaking' | 'listening';

export type AssistantProblem =
  | AssistantErrorCode
  | 'no_mic'
  | 'unreadable'
  | 'upload_failed';

export interface PendingDocument {
  bubbleId: string;
  kind: DocumentKind;
}

export type Bubble =
  | { id: string; kind: 'assistant'; text: string }
  | { id: string; kind: 'user'; text: string }
  | { id: string; kind: 'notice'; text: string }
  | { id: string; kind: 'case'; code: string; pin: string }
  | {
      id: string;
      kind: 'request';
      docKind: DocumentKind;
      why: string;
      state: 'waiting' | 'reading' | 'read';
    }
  | { id: string; kind: 'findings'; evaluation: Evaluation }
  | { id: string; kind: 'final'; caseId: string };

const GREETING: Record<'hi' | 'en', string> = {
  hi: 'नमस्ते! मैं हक़ मित्र हूँ। बताइए, मैं आपकी कैसे सेवा कर सकता हूँ? परिवार में किसी के बीमा का दावा करना है, या अपना बीमा जाँचना है?',
  en: 'Namaste! I am Haq Mitra. Tell me, how can I help you today? Do you need to file an insurance claim for a family member, or check your own cover?',
};

export const START_CHIPS: Record<'hi' | 'en', string[]> = {
  hi: ['दावा करना है', 'अपना बीमा जाँचना है'],
  en: ['I need to claim', 'Check my own cover'],
};

let sequence = 0;
function nextId(): string {
  sequence += 1;
  return `b${sequence}`;
}

export function useAssistant() {
  const { i18n } = useTranslation();
  const lang: 'hi' | 'en' = i18n.language === 'en' ? 'en' : 'hi';

  const [settings, setSettings] = useState<AssistantSettings>(() => loadSettings());
  const [bubbles, setBubbles] = useState<Bubble[]>(() =>
    loadSettings().apiKey.length > 0
      ? [{ id: 'greeting', kind: 'assistant', text: GREETING[lang] }]
      : [],
  );
  const [phase, setPhase] = useState<Phase>('idle');
  const [problem, setProblem] = useState<AssistantProblem | null>(null);
  const [started, setStarted] = useState<boolean>(() => loadSettings().apiKey.length > 0);
  const [pending, setPending] = useState<PendingDocument | null>(null);
  const [activeCaseView, setActiveCaseView] = useState<CaseView | null>(null);
  const [savingDetails, setSavingDetails] = useState(false);

  const turns = useRef<GeminiTurn[]>([]);
  const caseId = useRef<string | null>(null);
  const latestView = useRef<CaseView | null>(null);
  const pendingRef = useRef<PendingDocument | null>(null);
  const settingsRef = useRef(settings);
  const languageRef = useRef(lang);
  const autoListen = useRef(settings.autoListen);
  const voiceToken = useRef(0);
  const stopListen = useRef<(() => void) | null>(null);
  const busy = useRef(false);
  const submitRef = useRef<(text: string) => Promise<void>>(async () => {});

  const micSupported = isSpeechRecognitionSupported();
  const speechSupported = isSpeechSynthesisSupported();

  useEffect(() => {
    settingsRef.current = settings;
    autoListen.current = settings.autoListen;
  }, [settings]);

  useEffect(() => {
    languageRef.current = lang;
  }, [lang]);

  useEffect(
    () => () => {
      voiceToken.current += 1;
      stopListen.current?.();
      stopSpeaking();
    },
    [],
  );

  const push = (bubble: Bubble): void => setBubbles((prev) => [...prev, bubble]);

  const patchRequest = (id: string, state: 'waiting' | 'reading' | 'read'): void => {
    setBubbles((prev) =>
      prev.map((bubble) => (bubble.id === id && bubble.kind === 'request' ? { ...bubble, state } : bubble)),
    );
  };

  const applyOutcome = (outcome: Omit<ToolOutcome, 'response'>): void => {
    if (outcome.caseId && outcome.caseCode && outcome.pin) {
      caseId.current = outcome.caseId;
      push({ id: nextId(), kind: 'case', code: outcome.caseCode, pin: outcome.pin });
    }
    if (outcome.request) {
      const bubble: Bubble = {
        id: nextId(),
        kind: 'request',
        docKind: outcome.request.kind,
        why: outcome.request.why,
        state: 'waiting',
      };
      pendingRef.current = { bubbleId: bubble.id, kind: outcome.request.kind };
      setPending(pendingRef.current);
      setBubbles((prev) => [...prev, bubble]);
    }
    if (outcome.findings) {
      const evaluation = outcome.findings;
      // One live result card, always at the bottom of the transcript.
      setBubbles((prev) => [
        ...prev.filter((bubble) => bubble.kind !== 'findings'),
        { id: nextId(), kind: 'findings', evaluation },
      ]);
    }
    if (outcome.finalReport && caseId.current) {
      push({ id: nextId(), kind: 'final', caseId: caseId.current });
    }
  };

  const cancelVoice = (): void => {
    voiceToken.current += 1;
    stopListen.current?.();
    stopListen.current = null;
    stopSpeaking();
  };

  const startListening = (): void => {
    if (!micSupported) {
      setProblem('no_mic');
      setPhase('idle');
      return;
    }
    stopSpeaking();
    const token = voiceToken.current + 1;
    voiceToken.current = token;
    setPhase('listening');
    setProblem(null);
    stopListen.current = listenOnce(
      languageRef.current,
      (transcript) => {
        if (token === voiceToken.current) void submitRef.current(transcript);
      },
      () => {
        if (token === voiceToken.current) {
          setProblem('no_mic');
          setPhase('idle');
        }
      },
      (heard) => {
        // Silence ends the turn rather than looping the microphone forever.
        if (!heard && token === voiceToken.current) setPhase('idle');
      },
    );
  };

  const speakThenListen = (text: string): void => {
    if (!speechSupported) {
      setPhase('idle');
      return;
    }
    const token = voiceToken.current + 1;
    voiceToken.current = token;
    setPhase('speaking');

    let done = false;
    let watchdog = 0;
    const advance = (): void => {
      if (done) return;
      done = true;
      window.clearTimeout(watchdog);
      if (token !== voiceToken.current) return;
      if (!autoListen.current) {
        setPhase('idle');
        return;
      }
      startListening();
    };

    // A phone with no local voice for the language never fires onend; keep the turn moving.
    watchdog = window.setTimeout(
      () => {
        stopSpeaking();
        advance();
      },
      4000 + text.length * 90,
    );

    speak(text, languageRef.current, advance);
  };

  useEffect(() => {
    if (settingsRef.current.apiKey.length === 0) return;
    const timer = window.setTimeout(() => {
      if (turns.current.length === 0) {
        speakThenListen(GREETING[languageRef.current]);
      }
    }, 150);
    return () => window.clearTimeout(timer);
    // Speak greeting once when the assistant opens with a configured key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const runModel = async (): Promise<void> => {
    const { apiKey, model } = settingsRef.current;
    if (!apiKey) {
      setProblem('missing_key');
      setPhase('idle');
      return;
    }
    busy.current = true;
    setPhase('thinking');
    setProblem(null);
    let spoken = '';

    try {
      for (let round = 0; round < 6; round += 1) {
        const parts = await generate({
          apiKey,
          model,
          systemInstruction: systemPrompt(languageRef.current),
          contents: trimHistory(turns.current),
          tools: TOOLS,
        });
        turns.current = [...turns.current, { role: 'model', parts }];

        const said = textOf(parts);
        if (said) spoken = spoken ? `${spoken} ${said}` : said;

        const calls = callsOf(parts);
        if (calls.length === 0) break;

        const responses: GeminiPart[] = [];
        for (const call of calls) {
          try {
            const outcome = await executeTool(call.name, call.args, {
              caseId: caseId.current,
              language: languageRef.current,
            });
            applyOutcome(outcome);
            responses.push({ functionResponse: { name: call.name, response: outcome.response } });
          } catch (toolError) {
            const message = toolError instanceof Error ? toolError.message : 'tool failed';
            responses.push({
              functionResponse: { name: call.name, response: { ok: false, error: message } },
            });
          }
        }
        turns.current = [...turns.current, { role: 'user', parts: responses }];
      }
    } catch (error) {
      busy.current = false;
      const code = error instanceof AssistantError ? error.code : 'unknown';
      if (code === 'quota' && latestView.current) {
        const fallback = fallbackSummaryResponse(latestView.current, languageRef.current);
        if (fallback.nextDoc) {
          applyOutcome({ request: { kind: fallback.nextDoc, why: '' } });
        }
        if (fallback.finalReport) {
          applyOutcome({ finalReport: true });
        }
        push({ id: nextId(), kind: 'assistant', text: fallback.text });
        speakThenListen(fallback.text);
        return;
      }
      setProblem(code);
      setPhase('idle');
      return;
    }

    busy.current = false;
    if (spoken) {
      push({ id: nextId(), kind: 'assistant', text: spoken });
      speakThenListen(spoken);
    } else {
      setPhase('idle');
    }
  };

  const submit = async (text: string): Promise<void> => {
    const clean = text.trim();
    if (!clean || busy.current) return;
    cancelVoice();
    setStarted(true);
    setProblem(null);
    push({ id: nextId(), kind: 'user', text: clean });
    turns.current = [...turns.current, { role: 'user', parts: [{ text: clean }] }];
    await runModel();
  };

  useEffect(() => {
    submitRef.current = submit;
  });

  const begin = (): void => {
    if (started) return;
    setStarted(true);
    const greeting = GREETING[languageRef.current];
    push({ id: 'greeting', kind: 'assistant', text: greeting });
    speakThenListen(greeting);
  };

  const restart = (): void => {
    cancelVoice();
    turns.current = [];
    caseId.current = null;
    latestView.current = null;
    pendingRef.current = null;
    busy.current = false;
    setPending(null);
    setActiveCaseView(null);
    setProblem(null);
    setPhase('idle');
    const hasKey = settingsRef.current.apiKey.length > 0;
    setStarted(hasKey);
    if (hasKey) {
      const greeting = GREETING[languageRef.current];
      setBubbles([{ id: 'greeting', kind: 'assistant', text: greeting }]);
      speakThenListen(greeting);
    } else {
      setBubbles([]);
    }
  };

  const attachFile = async (file: File, explicitKind?: DocumentKind): Promise<void> => {
    const target = pendingRef.current;
    const id = caseId.current;
    const docKind = explicitKind ?? target?.kind;
    if (!docKind || busy.current) return;
    if (!id) {
      setProblem('upload_failed');
      return;
    }
    setProblem(null);
    if (target && (!explicitKind || explicitKind === target.kind)) {
      patchRequest(target.bubbleId, 'reading');
    }
    let uploadedView: CaseView;
    try {
      uploadedView = await uploadDocument(id, docKind, file);
    } catch (error) {
      if (target && (!explicitKind || explicitKind === target.kind)) {
        patchRequest(target.bubbleId, 'waiting');
      }
      setProblem(isApiError(error, 'document_unreadable') ? 'unreadable' : 'upload_failed');
      return;
    }
    latestView.current = uploadedView;
    setActiveCaseView(uploadedView);
    if (target && (!explicitKind || explicitKind === target.kind)) {
      patchRequest(target.bubbleId, 'read');
      pendingRef.current = null;
      setPending(null);
    }
    applyOutcome({ findings: uploadedView.evaluation });
    const summaryJson = JSON.stringify(summarise(uploadedView));
    turns.current = [
      ...turns.current,
      {
        role: 'user',
        parts: [
          {
            text:
              `The user just uploaded: ${docKind}. ` +
              `Updated case_summary (no PII, no need to call read_progress): ${summaryJson}`,
          },
        ],
      },
    ];
    await runModel();
  };

  const updateDetails = async (patch: CaseUpdate): Promise<boolean> => {
    const id = caseId.current;
    if (!id || savingDetails || busy.current) return false;
    setSavingDetails(true);
    setProblem(null);
    try {
      const updatedView = await unwrap(
        api.PATCH('/api/v1/cases/{case_id}', {
          params: { path: { case_id: id } },
          body: patch,
        }),
      );
      latestView.current = updatedView;
      setActiveCaseView(updatedView);
      applyOutcome({ findings: updatedView.evaluation });
      const summaryJson = JSON.stringify(summarise(updatedView));
      turns.current = [
        ...turns.current,
        {
          role: 'user',
          parts: [
            {
              text:
                `The user updated case details (event type/date/names) via the form. ` +
                `Updated case_summary (no PII, no need to call read_progress): ${summaryJson}`,
            },
          ],
        },
      ];
      return true;
    } catch {
      setProblem('upload_failed');
      return false;
    } finally {
      setSavingDetails(false);
    }
  };

  const toggleMic = (): void => {
    if (phase === 'listening') {
      cancelVoice();
      setPhase('idle');
      return;
    }
    if (phase === 'speaking') {
      cancelVoice();
      startListening();
      return;
    }
    if (phase === 'thinking') return;
    startListening();
  };

  const applySettings = (next: AssistantSettings): void => {
    saveSettings(next);
    setSettings(next);
    setProblem(null);
    if (!started && next.apiKey.length > 0) {
      setStarted(true);
      const greeting = GREETING[languageRef.current];
      setBubbles([{ id: 'greeting', kind: 'assistant', text: greeting }]);
      speakThenListen(greeting);
    }
  };

  const displayedBubbles = bubbles.map((bubble) =>
    bubble.id === 'greeting' ? { ...bubble, text: GREETING[lang] } : bubble,
  );

  return {
    bubbles: displayedBubbles,
    phase,
    problem,
    started,
    pending,
    settings,
    micSupported,
    speechSupported,
    lang,
    begin,
    restart,
    submit,
    attachFile,
    updateDetails,
    activeCaseView,
    savingDetails,
    toggleMic,
    applySettings,
    clearProblem: () => setProblem(null),
  };
}
