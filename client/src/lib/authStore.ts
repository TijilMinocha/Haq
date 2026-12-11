import { readJson, remove, writeJson } from './storage';

const KEY = 'haq.operator';

export type SessionRole = 'citizen' | 'operator';

export interface OperatorSession {
  token: string;
  name: string;
  email: string;
  role?: SessionRole;
}

type Listener = () => void;
const listeners = new Set<Listener>();

// Cached snapshot so useSyncExternalStore receives a referentially stable value.
let cachedSession: OperatorSession | null | undefined;

export function getOperatorSession(): OperatorSession | null {
  if (cachedSession === undefined) {
    cachedSession = readJson<OperatorSession | null>(KEY, null);
  }
  return cachedSession;
}

export function getOperatorToken(): string | undefined {
  return getOperatorSession()?.token;
}

export function getSessionRole(): SessionRole | null {
  const session = getOperatorSession();
  if (!session) return null;
  return session.role ?? 'citizen';
}

export function isOperator(): boolean {
  return getOperatorToken() !== undefined;
}

export function setOperatorSession(session: OperatorSession): void {
  cachedSession = session;
  writeJson(KEY, session);
  listeners.forEach((l) => l());
}

export function clearOperatorSession(): void {
  cachedSession = null;
  remove(KEY);
  listeners.forEach((l) => l());
}

/** For useSyncExternalStore, so screens re-render on login and logout. */
export function subscribeOperator(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
