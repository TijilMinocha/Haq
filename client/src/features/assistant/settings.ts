import { readJson, writeJson } from '@/lib/storage';

const KEY = 'haq.assistant.settings';

export interface AssistantSettings {
  apiKey: string;
  model: string;
  autoListen: boolean;
}

export const DEFAULT_MODEL = 'gemini-2.5-flash';

export function loadSettings(): AssistantSettings {
  const stored = readJson<Partial<AssistantSettings>>(KEY, {});
  // Env vars let the deployed demo run without pasting a key or model in the UI.
  const fromBuildKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  const fromBuildModel = (import.meta.env.VITE_GEMINI_MODEL as string | undefined)?.trim();
  return {
    apiKey: stored.apiKey?.trim() || fromBuildKey || '',
    model: stored.model?.trim() || fromBuildModel || DEFAULT_MODEL,
    autoListen: stored.autoListen ?? true,
  };
}

export function saveSettings(settings: AssistantSettings): void {
  writeJson(KEY, settings);
}
