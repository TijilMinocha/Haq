import { useState } from 'react';

import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';

import { MODELS } from './gemini';
import { DEFAULT_MODEL, type AssistantSettings } from './settings';

interface AssistantSetupProps {
  settings: AssistantSettings;
  lang: 'hi' | 'en';
  onSave: (settings: AssistantSettings) => void;
  onDismiss?: () => void;
}

export function AssistantSetup({ settings, lang, onSave, onDismiss }: AssistantSetupProps) {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model || DEFAULT_MODEL);
  const [autoListen, setAutoListen] = useState(settings.autoListen);
  const isHi = lang === 'hi';

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="space-y-1">
        <h2 className="text-lg font-bold text-slate-900">
          {isHi ? 'Gemini कुंजी जोड़ें' : 'Add a Gemini key'}
        </h2>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
          {isHi
            ? 'हक़ मित्र की बातचीत Google के मुफ़्त Gemini API से चलती है। कुंजी सिर्फ़ आपके ब्राउज़र में रहती है और सीधे Google को भेजी जाती है। Documents कभी Gemini को नहीं जाते — उन्हें सर्वर पर Tesseract पढ़ता है।'
            : 'Haq Mitra runs on Google’s free Gemini API. The key stays in this browser and is sent only to Google. Documents never reach Gemini: the server reads them with Tesseract.'}
        </p>
      </div>

      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-slate-800">
          {isHi ? 'API कुंजी' : 'API key'}
        </span>
        <input
          type="password"
          value={apiKey}
          onChange={(event) => setApiKey(event.target.value.trim())}
          placeholder="AIza…"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
        />
        <span className="block text-xs text-slate-500">
          {isHi ? 'aistudio.google.com/apikey से मुफ़्त बनाएँ' : 'Free from aistudio.google.com/apikey'}
        </span>
      </label>

      <label className="block space-y-1.5">
        <span className="text-sm font-semibold text-slate-800">{isHi ? 'मॉडल' : 'Model'}</span>
        <input
          list="assistant-models"
          value={model}
          onChange={(event) => setModel(event.target.value.trim())}
          placeholder="gemini-2.5-flash"
          autoComplete="off"
          spellCheck={false}
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 font-mono text-sm text-slate-900 outline-none focus:border-[#0f766e] focus:ring-2 focus:ring-[#0f766e]/20"
        />
        <datalist id="assistant-models">
          {MODELS.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <span className="block text-xs text-slate-500">
          {isHi
            ? 'AI Studio में जो मॉडल आपकी कुंजी को मिले, उसका पूरा नाम यहाँ लिखें। ग़लत नाम पर तुरंत त्रुटि दिखेगी।'
            : 'Type the exact ID your key can reach (see AI Studio). A wrong ID shows a clear error on the next turn.'}
        </span>
      </label>

      <label className="flex items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <input
          type="checkbox"
          checked={autoListen}
          onChange={(event) => setAutoListen(event.target.checked)}
          className="mt-0.5 h-4 w-4 accent-[#0f766e]"
        />
        <span className="text-xs sm:text-sm text-slate-700">
          {isHi
            ? 'जवाब बोलने के बाद माइक अपने आप चालू हो — हाथ लगाने की ज़रूरत नहीं'
            : 'Reopen the microphone after each reply, so the conversation runs hands-free'}
        </span>
      </label>

      <div className="flex gap-3">
        {onDismiss && (
          <Button variant="secondary" fullWidth onClick={onDismiss}>
            {isHi ? 'बंद करें' : 'Close'}
          </Button>
        )}
        <Button
          fullWidth
          disabled={apiKey.length === 0 || model.length === 0}
          onClick={() => onSave({ apiKey, model, autoListen })}
        >
          {isHi ? 'सहेजें' : 'Save'}
        </Button>
      </div>
    </Card>
  );
}
