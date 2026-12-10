import { describe, expect, it } from 'vitest';

import type { CaseView } from '@/api/types';

import { callsOf, errorFromResponse, textOf, type GeminiPart } from './gemini';
import { DOCUMENT_KINDS, DOCUMENT_LABELS, fallbackSummaryResponse, summarise } from './tools';

const view: CaseView = {
  id: 'c1',
  code: 'HAQ-ABCD',
  mode: 'claim',
  language: 'hi',
  subject: { name: 'Sunita Devi', date_of_birth: '1968-04-02' },
  event: { type: 'accidental_death', date: '2025-03-12' },
  nominee: { name: 'Sunita Devi', relation: 'wife' },
  documents: [
    {
      id: 'd1',
      kind: 'passbook',
      status: 'extracted',
      confidence: 0.87,
      fields: {
        account_holder: 'Sunita Devi',
        account_last4: '6789',
        nominee_name: 'Sunita Devi',
        transactions: [],
      },
    },
  ],
  evaluation: {
    total_claimable: 600000,
    covers: [
      { scheme: 'PMJJBY', status: 'eligible', amount: 200000, evidence: [], reasons: [] },
      {
        scheme: 'PMSBY',
        status: 'needs_verification',
        amount: 200000,
        evidence: [],
        reasons: [{ code: 'accident_needs_fir', params: {} }],
      },
    ],
    flags: [
      {
        code: 'name_mismatch',
        severity: 'blocker',
        params: {},
        message: 'The name differs between the passbook and the death certificate.',
      },
    ],
    checklist: [
      { scheme: 'PMJJBY', document_kind: 'death_certificate', required: true, status: 'missing' },
      { scheme: 'PMJJBY', document_kind: 'passbook', required: true, status: 'received' },
    ],
    deadlines: [
      { scheme: 'PMJJBY', code: 'claim_window', due_date: '2025-09-12', days_left: 41, hard: true },
    ],
    alerts: [],
  },
  updated_at: '2025-08-01T10:00:00Z',
};

describe('gemini part parsing', () => {
  it('joins text parts and skips thought-free tool parts', () => {
    const parts: GeminiPart[] = [
      { text: '  नमस्ते,' },
      { functionCall: { name: 'read_progress', args: {} } },
      { text: 'कैसे हैं आप?  ' },
    ];
    expect(textOf(parts)).toBe('नमस्ते, कैसे हैं आप?');
  });

  it('returns an empty string when the model only called a tool', () => {
    expect(textOf([{ functionCall: { name: 'read_progress', args: {} } }])).toBe('');
  });

  it('collects every function call with args defaulted to an object', () => {
    const parts: GeminiPart[] = [
      { text: 'एक मिनट' },
      { functionCall: { name: 'start_case', args: { mode: 'claim' } } },
      { functionCall: { name: 'read_progress', args: {} } },
    ];
    expect(callsOf(parts)).toEqual([
      { name: 'start_case', args: { mode: 'claim' } },
      { name: 'read_progress', args: {} },
    ]);
  });
});

describe('what the model is told about a case', () => {
  const payload = JSON.stringify(summarise(view));

  it('carries the rules engine output the narrator needs', () => {
    expect(summarise(view)).toMatchObject({
      total_claimable: 600000,
      missing_documents: ['death_certificate'],
      documents_read: [{ kind: 'passbook', status: 'extracted', confidence: 87 }],
      details_known: { subject_name: true, event_type: 'accidental_death' },
    });
    expect(payload).toContain('accident_needs_fir');
  });

  it('never carries a name, an account or a date out of the case', () => {
    expect(payload).not.toContain('Sunita');
    expect(payload).not.toContain('6789');
    expect(payload).not.toContain('1968-04-02');
    expect(payload).not.toContain('account_holder');
  });
});

describe('what Gemini errors are called in front of the user', () => {
  it('calls a mistyped or retired model ID a bad model, not a bad key', () => {
    const error = errorFromResponse(404, {
      error: { message: 'models/gemini-3.8-flash is not found for API version v1beta' },
    });
    expect(error.code).toBe('bad_model');
  });

  it('treats 401 and 403 as a rejected key', () => {
    expect(errorFromResponse(401, {}).code).toBe('bad_key');
    expect(errorFromResponse(403, {}).code).toBe('bad_key');
  });

  it('reports the free-tier ceiling separately so the user knows to wait', () => {
    expect(errorFromResponse(429, {}).code).toBe('quota');
  });

  it('does not blame the key when a 400 is just a malformed request', () => {
    expect(errorFromResponse(400, { error: { message: 'invalid argument' } }).code).toBe(
      'unknown',
    );
    expect(errorFromResponse(400, { error: { message: 'API key not valid' } }).code).toBe(
      'bad_key',
    );
  });
});

describe('document labels', () => {
  it('has a Hindi and English label for every document kind the tool can ask for', () => {
    for (const kind of DOCUMENT_KINDS) {
      expect(DOCUMENT_LABELS[kind].hi.length).toBeGreaterThan(0);
      expect(DOCUMENT_LABELS[kind].en.length).toBeGreaterThan(0);
    }
  });
});

describe('quota fallback summary', () => {
  it('names the claimable amount and asks for the next missing document', () => {
    const reply = fallbackSummaryResponse(view, 'en');
    expect(reply.nextDoc).toBe('death_certificate');
    expect(reply.text).toContain('6 lakh');
  });

  it('never claims all docs are given when only passbook is uploaded and event type is unknown', () => {
    const passbookOnly: CaseView = {
      ...view,
      event: { type: null, date: null },
      evaluation: {
        ...view.evaluation,
        checklist: [
          { scheme: 'PMJJBY', document_kind: 'passbook', required: true, status: 'received' },
        ],
      },
    };
    const reply = fallbackSummaryResponse(passbookOnly, 'en');
    expect(reply.finalReport).toBeUndefined();
    expect(reply.text).toContain('natural death, accidental death, or disability');
  });
});
