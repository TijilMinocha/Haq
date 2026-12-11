import { api, unwrap } from '@/api/client';
import type { CaseUpdate, CaseView, DocumentKind, Evaluation } from '@/api/types';
import { saveCase } from '@/lib/caseStore';
import { compressImage } from '@/lib/image';

import { AssistantError, type ToolDeclaration } from './gemini';

/**
 * Documents the assistant may ask for. All nine of `DocumentKind`, listed here because the
 * function declaration needs them as a literal enum for Gemini to pick from.
 */
export const DOCUMENT_KINDS = [
  'passbook',
  'death_certificate',
  'aadhaar_deceased',
  'aadhaar_nominee',
  'fir',
  'postmortem',
  'disability_certificate',
  'nominee_bank_proof',
  'rupay_card',
] as const satisfies readonly DocumentKind[];

export type AssistantDocumentKind = (typeof DOCUMENT_KINDS)[number];

export const DOCUMENT_LABELS: Record<DocumentKind, { hi: string; en: string }> = {
  passbook: { hi: 'बैंक पासबुक', en: 'Bank passbook' },
  death_certificate: { hi: 'मृत्यु प्रमाण पत्र', en: 'Death certificate' },
  aadhaar_deceased: { hi: 'मृतक का आधार', en: "Deceased's Aadhaar" },
  aadhaar_nominee: { hi: 'नॉमिनी का आधार', en: "Nominee's Aadhaar" },
  fir: { hi: 'एफ़आईआर (FIR)', en: 'FIR copy' },
  postmortem: { hi: 'पोस्टमार्टम रिपोर्ट', en: 'Post-mortem report' },
  disability_certificate: { hi: 'विकलांगता प्रमाण पत्र', en: 'Disability certificate' },
  nominee_bank_proof: { hi: 'नॉमिनी के बैंक खाते का प्रमाण', en: "Nominee's bank proof" },
  rupay_card: { hi: 'रुपे कार्ड', en: 'RuPay card' },
};

const EVENT_TYPES = ['natural_death', 'accidental_death', 'accidental_disability'] as const;

type EventTypeValue = NonNullable<NonNullable<CaseUpdate['event']>['type']>;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const TOOLS: ToolDeclaration[] = [
  {
    name: 'start_case',
    description:
      'Open a new case in Haq once you know why the family is here. Call this exactly once, ' +
      'before asking for any document.',
    parameters: {
      type: 'OBJECT',
      properties: {
        mode: {
          type: 'STRING',
          description:
            "claim: the account holder died or was disabled and the family wants to claim. " +
            'protect: a living person wants to check that their own cover is active.',
          enum: ['claim', 'protect'],
        },
      },
      required: ['mode'],
    },
  },
  {
    name: 'ask_for_document',
    description:
      'Show an upload button for one document. Call this instead of asking the user to send a ' +
      'file. The screen shows the button, the user photographs the page, and the server reads ' +
      'it with OCR. After the upload completes you get a new turn: call read_progress then.',
    parameters: {
      type: 'OBJECT',
      properties: {
        kind: {
          type: 'STRING',
          description: 'Which document to ask for.',
          enum: [...DOCUMENT_KINDS],
        },
        why: {
          type: 'STRING',
          description:
            "One short reason, in the user's language, e.g. 'प्रीमियम कटौती देखने के लिए'. " +
            'It is printed under the upload button.',
        },
      },
      required: ['kind', 'why'],
    },
  },
  {
    name: 'save_case_details',
    description:
      'Store details the user said out loud. The rules engine needs the event date to work out ' +
      'deadlines, and the event type to decide which covers apply. Send only the fields you ' +
      'actually heard; never guess a date.',
    parameters: {
      type: 'OBJECT',
      properties: {
        subject_name: { type: 'STRING', description: 'Full name of the account holder.' },
        date_of_birth: {
          type: 'STRING',
          description: 'Account holder date of birth as YYYY-MM-DD.',
        },
        event_type: {
          type: 'STRING',
          description: 'What happened.',
          enum: [...EVENT_TYPES],
        },
        event_date: { type: 'STRING', description: 'Date of death or disability as YYYY-MM-DD.' },
        nominee_name: { type: 'STRING', description: 'Nominee name as the user gave it.' },
        nominee_relation: { type: 'STRING', description: 'Nominee relation, e.g. पत्नी or son.' },
      },
    },
  },
  {
    name: 'read_progress',
    description:
      'Read what Haq has so far: which documents were read, every cover found with its amount ' +
      'and status, the blockers that would get a claim rejected, which documents are still ' +
      'missing, and how many days are left. Call it after each upload and before you say a total.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'show_final_report',
    description:
      'Show the final card with the filled claim forms and the escalation letter to download. ' +
      'Call it last, after you have told the user the total.',
    parameters: { type: 'OBJECT', properties: {} },
  },
];

export interface RequestedDocument {
  kind: DocumentKind;
  why: string;
}

export interface ToolOutcome {
  response: Record<string, unknown>;
  caseId?: string;
  caseCode?: string;
  pin?: string;
  request?: RequestedDocument;
  findings?: Evaluation;
  finalReport?: boolean;
}

export interface ToolContext {
  caseId: string | null;
  language: 'hi' | 'en';
}

function isDocumentKind(value: unknown): value is DocumentKind {
  return typeof value === 'string' && (DOCUMENT_KINDS as readonly string[]).includes(value);
}

function str(args: Record<string, unknown>, key: string): string | undefined {
  const value = args[key];
  return typeof value === 'string' && value.trim() !== '' ? value.trim() : undefined;
}

/**
 * What Gemini is allowed to see about a case: codes, amounts and document kinds. Never the
 * extracted fields, never a name, an Aadhaar or an account number -- the reasoning the narrator
 * does needs the rules engine's output, not the family's personal data.
 */
export function summarise(view: CaseView): Record<string, unknown> {
  const checks = view.evaluation.checklist;
  return {
    documents_read: view.documents.map((doc) => ({
      kind: doc.kind,
      status: doc.status,
      confidence: Math.round(doc.confidence * 100),
    })),
    details_known: {
      subject_name: view.subject.name !== null,
      date_of_birth: view.subject.date_of_birth !== null,
      event_type: view.event.type,
      event_date: view.event.date,
      nominee: view.nominee.name !== null,
    },
    total_claimable: view.evaluation.total_claimable,
    covers: view.evaluation.covers.map((cover) => ({
      scheme: cover.scheme,
      status: cover.status,
      amount: cover.amount,
      reasons: cover.reasons.map((reason) => reason.code),
    })),
    blockers: view.evaluation.flags
      .filter((flag) => flag.severity === 'blocker')
      .map((flag) => ({ code: flag.code, message: flag.message })),
    warnings: view.evaluation.flags
      .filter((flag) => flag.severity !== 'blocker')
      .map((flag) => ({ code: flag.code, message: flag.message })),
    missing_documents: checks
      .filter((item) => item.required && item.status === 'missing')
      .map((item) => item.document_kind),
    deadlines: view.evaluation.deadlines.map((deadline) => ({
      scheme: deadline.scheme,
      code: deadline.code,
      due_date: deadline.due_date,
      days_left: deadline.days_left,
    })),
    alerts: view.evaluation.alerts.map((alert) => alert.code),
  };
}

export function fallbackSummaryResponse(
  view: CaseView,
  language: 'hi' | 'en',
): { text: string; nextDoc?: DocumentKind; finalReport?: boolean } {
  const ev = view.evaluation;
  const activeCovers = ev.covers.filter((c) => c.amount > 0);
  const uploadedKinds = new Set(view.documents.map((d) => d.kind));
  const missing = Array.from(
    new Set(
      ev.checklist
        .filter((item) => item.required && item.status === 'missing')
        .map((item) => item.document_kind),
    ),
  );

  // If event type isn't known yet in claim mode, the backend checklist only has passbook so far.
  if (view.mode === 'claim' && !view.event.type) {
    if (activeCovers.length === 0) {
      return {
        text:
          language === 'hi'
            ? 'अभी तक पासबुक में कोई बीमा प्रीमियम कटौती नहीं मिली। अगर और पन्ने हैं (खासकर मई–जून के) तो अपलोड करें, और बताएं कि घटना किस प्रकार और किस तारीख को हुई।'
            : 'No insurance premium deduction was found on this passbook page yet. If you have more pages (especially May–June), upload them, and tell me what happened and on what date.',
        nextDoc: 'passbook',
      };
    }
    const totalLakhs = (ev.total_claimable / 100000).toFixed(
      ev.total_claimable % 100000 === 0 ? 0 : 1,
    );
    return {
      text:
        language === 'hi'
          ? `अच्छी खबर है — आपकी पासबुक से लगभग ${totalLakhs} लाख रुपये तक का बीमा दिख रहा है। आगे कौन-से काग़ज़ लगेंगे यह बताने के लिए कृपया बताएं: क्या यह स्वाभाविक मृत्यु थी, सड़क/अन्य दुर्घटना, या विकलांगता — और घटना की तारीख क्या थी?`
          : `Good news — from your passbook, up to ${totalLakhs} lakh rupees in cover is visible. To tell you which documents are needed next, please tell me whether this was a natural death, accidental death, or disability, and the date it happened.`,
    };
  }

  // Ensure core claim documents are never skipped even if checklist is partial.
  if (view.mode === 'claim') {
    const coreDocs: DocumentKind[] =
      view.event.type === 'accidental_disability'
        ? ['disability_certificate', 'aadhaar_deceased', 'nominee_bank_proof']
        : ['death_certificate', 'aadhaar_deceased', 'aadhaar_nominee', 'nominee_bank_proof'];
    for (const kind of coreDocs) {
      if (!uploadedKinds.has(kind) && !missing.includes(kind)) {
        missing.push(kind);
      }
    }
  }

  const nextDoc = missing[0];

  if (activeCovers.length === 0) {
    return {
      text:
        language === 'hi'
          ? 'अभी तक अपलोड किए गए पन्नों में कोई बीमा प्रीमियम कटौती नहीं मिली। अगर पासबुक के मई या जून वाले पन्ने अलग हैं, तो कृपया उन्हें अपलोड करें।'
          : 'No insurance premium deduction was found on the uploaded pages yet. If you have other passbook pages from May or June, please upload them.',
      nextDoc: 'passbook',
    };
  }

  const totalLakhs = (ev.total_claimable / 100000).toFixed(ev.total_claimable % 100000 === 0 ? 0 : 1);
  if (nextDoc) {
    const docLabel = DOCUMENT_LABELS[nextDoc][language];
    return {
      text:
        language === 'hi'
          ? `अच्छी खबर है — आपकी पासबुक से लगभग ${totalLakhs} लाख रुपये तक के बीमा की पात्रता दिख रही है। आगे बढ़ने के लिए कृपया ${docLabel} अपलोड करें।`
          : `Good news — from your passbook, you may be eligible for up to ${totalLakhs} lakh rupees in cover. To move forward, please upload your ${docLabel}.`,
      nextDoc,
    };
  }

  const hasNameMismatch = ev.flags.some((f) => f.code === 'name_mismatch');
  if (hasNameMismatch) {
    return {
      text:
        language === 'hi'
          ? `आपके काग़ज़ात मिल गए हैं और ${totalLakhs} लाख रुपये तक का दावा बनता है, लेकिन पासबुक और मृत्यु प्रमाण पत्र में नाम की वर्तनी अलग है — बैंक में एक साधारण शपथ पत्र (Affidavit) साथ ले जाएं। नीचे आपका दावा फ़ॉर्म तैयार है।`
          : `Your documents are in with up to ${totalLakhs} lakh rupees claimable, though there is a minor name spelling mismatch between the passbook and death certificate — bring a simple Same-Person Affidavit to the bank. Your claim forms are ready below.`,
      finalReport: true,
    };
  }

  return {
    text:
      language === 'hi'
        ? `आपके सभी ज़रूरी काग़ज़ात मिल गए हैं और ${totalLakhs} लाख रुपये तक का दावा बनता है। नीचे आपका दावा फ़ॉर्म तैयार है।`
        : `All required documents are in, with up to ${totalLakhs} lakh rupees claimable. Your claim forms are ready below.`,
    finalReport: true,
  };
}

export async function loadCase(caseId: string): Promise<CaseView> {
  return unwrap(
    api.GET('/api/v1/cases/{case_id}', { params: { path: { case_id: caseId } } }),
  );
}

export async function uploadDocument(
  caseId: string,
  kind: DocumentKind,
  file: File,
): Promise<CaseView> {
  const compressed = await compressImage(file);
  return unwrap(
    api.POST('/api/v1/cases/{case_id}/documents', {
      params: { path: { case_id: caseId } },
      body: { kind, file: compressed as unknown as string },
      bodySerializer: () => {
        const form = new FormData();
        form.append('kind', kind);
        form.append('file', compressed);
        return form;
      },
    }),
  );
}

/** A case PIN the user never typed; it is spoken once and printed on the case card. */
function newPin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}

export async function executeTool(
  name: string,
  args: Record<string, unknown>,
  context: ToolContext,
): Promise<ToolOutcome> {
  switch (name) {
    case 'start_case': {
      if (context.caseId) {
        return { response: { ok: true, note: 'A case is already open; carry on.' } };
      }
      const mode = args.mode === 'protect' ? 'protect' : 'claim';
      const pin = newPin();
      const created = await unwrap(
        api.POST('/api/v1/cases', { body: { mode, language: context.language, pin } }),
      );
      saveCase(created.case_id, created.case_code, created.access_token);
      return {
        response: { ok: true, case_code: created.case_code, pin },
        caseId: created.case_id,
        caseCode: created.case_code,
        pin,
      };
    }

    case 'ask_for_document': {
      const kind = args.kind;
      if (!isDocumentKind(kind)) {
        return { response: { ok: false, error: 'unknown document kind' } };
      }
      const why = str(args, 'why') ?? '';
      return { response: { ok: true, shown: true, kind }, request: { kind, why } };
    }

    case 'save_case_details': {
      if (!context.caseId) {
        return { response: { ok: false, error: 'Open a case first with start_case.' } };
      }
      const eventDate = str(args, 'event_date');
      const dob = str(args, 'date_of_birth');
      if ((eventDate && !ISO_DATE.test(eventDate)) || (dob && !ISO_DATE.test(dob))) {
        return {
          response: { ok: false, error: 'Dates must be YYYY-MM-DD. Convert and call again.' },
        };
      }
      const subject: NonNullable<CaseUpdate['subject']> = {};
      const name = str(args, 'subject_name');
      if (name !== undefined) subject.name = name;
      if (dob !== undefined) subject.date_of_birth = dob;

      const event: NonNullable<CaseUpdate['event']> = {};
      const eventType = str(args, 'event_type') ?? '';
      if ((EVENT_TYPES as readonly string[]).includes(eventType)) {
        event.type = eventType as EventTypeValue;
      }
      if (eventDate !== undefined) event.date = eventDate;

      const nominee: NonNullable<CaseUpdate['nominee']> = {};
      const nomineeName = str(args, 'nominee_name');
      if (nomineeName !== undefined) nominee.name = nomineeName;
      const relation = str(args, 'nominee_relation');
      if (relation !== undefined) nominee.relation = relation;

      // Only the sections the user actually spoke about: a null would erase what is stored.
      const body: CaseUpdate = {};
      if (Object.keys(subject).length > 0) body.subject = subject;
      if (Object.keys(event).length > 0) body.event = event;
      if (Object.keys(nominee).length > 0) body.nominee = nominee;

      const view = await unwrap(
        api.PATCH('/api/v1/cases/{case_id}', {
          params: { path: { case_id: context.caseId } },
          body,
        }),
      );
      return { response: { ok: true, ...summarise(view) }, findings: view.evaluation };
    }

    case 'read_progress': {
      if (!context.caseId) {
        return { response: { ok: false, error: 'Open a case first with start_case.' } };
      }
      const view = await loadCase(context.caseId);
      return { response: { ok: true, ...summarise(view) }, findings: view.evaluation };
    }

    case 'show_final_report':
      return { response: { ok: true, shown: true }, finalReport: true };

    default:
      throw new AssistantError('unknown', `Unknown tool: ${name}`);
  }
}
