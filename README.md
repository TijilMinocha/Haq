<p align="center">
  <img src="client/public/logo.jpg" alt="Haq logo" width="120" />
</p>

<h1 align="center">Haq</h1>

<p align="center">
  <b>Find the government insurance a family has already paid for, and prepare the claim.</b><br/>
  Hack With Delhi 4.0 · Track 1: Fintech and Financial Inclusion · Team Two Brain Cells
</p>

<p align="center">
  <a href="https://haq-nu.vercel.app">Live app</a> ·
  <a href="https://drive.google.com/file/d/1veXKKRRLhhbZLaE20WfcRD21dtCPmzu4/view?usp=sharing">Demo video</a> ·
  <a href="https://haq-api-rwbu.onrender.com/docs">API docs</a> ·
  <a href="https://docs.google.com/presentation/d/1RTC8TVyl6Sr7NbrZ8uBc9caVWTykA7qL/edit?usp=sharing">Pitch deck</a>
</p>

---

## The problem

Crores of low-income Indians hold three government insurance covers through their
savings account, often without knowing it:

| Scheme | Cover | Cost | How it is paid |
|---|---|---|---|
| PMJJBY (life) | ₹2 lakh on death from any cause | ₹436 a year | Auto-debited from the account |
| PMSBY (accident) | ₹2 lakh on accidental death or total disability | ₹20 a year | Auto-debited from the account |
| RuPay PMJDY card (accident) | ₹1–2 lakh on accidental death | Free | Valid only if the card was used in the 90 days before |

No policy document reaches the family. The only trace is a line in the passbook:
`PMJJBY PREMIUM 436.00`. When the account holder dies, the family often does not know a
claim exists, which documents it needs, or that deadlines are running. Cumulative
enrolments stood at **27.84 crore (PMJJBY)** and **58.78 crore (PMSBY)** by July 2026
(PIB). Settlement ratios count only the claims that were filed, so claims never filed are
invisible in the official numbers.

## What Haq does

A Bank Mitra (a banking correspondent who already serves these families) or a family
member photographs the passbook, or simply talks to Haq. Haq:

1. **Reads the passbook as the policy document.** It finds premium debits and card use,
   and works out which covers were in force on the day of the event.
2. **Adds up every cover.** An accidental death can mean PMJJBY + PMSBY + RuPay, up to
   ₹6 lakh, which the family would not know to ask for together.
3. **Checks eligibility with written rules, not AI.** The 30-day waiting period for new
   PMJJBY members, the RuPay 90-day card-use window, accident-only covers, age limits.
   Every result comes with its reason and the passbook line it rests on.
4. **Catches rejections before filing.** A name spelled differently on the death
   certificate, a missing FIR or post-mortem report, no registered nominee. It shows
   them on day one, and for a name mismatch it drafts the same-person affidavit.
5. **Prepares the paperwork.** It fills in the official PMJJBY, PMSBY and RuPay 2026-27
   claim forms, adds a bilingual checklist, counts down each deadline, and writes an
   escalation letter and an RBI Ombudsman complaint draft if the claim stalls.
6. **Talks the family through it.** *Haq Mitra*, a voice guide in Hindi or English, asks
   what happened, opens the case, asks for one document at a time and explains the result
   out loud. The rules engine still makes every decision.

**Protect mode** helps living users: *your PMJJBY cover has lapsed*, *your RuPay cover
ends in 12 days: use the card once*, *no nominee is registered*, with where to go and
what to carry to switch each cover on.

Haq estimates what to verify; it does not approve claims. The bank and the insurer still
verify every claim.

## Highlights

| | |
|---|---|
| 🎙️ **Haq Mitra voice guide** | Speak your situation in Hindi or English. Gemini runs the conversation with function calling (`start_case`, `ask_for_document`, `save_case_details`, `read_progress`, `show_final_report`), and Haq's OCR and rules engine do the work. Gemini never sees a document: only rule codes, amounts and document kinds. Capped at 6 tool rounds per turn; falls back to a rules-only script if the model is unavailable |
| 📲 **WhatsApp handoff** | One tap sends the case code, the cover found, missing documents and, in protect mode, the protection gap and next steps to WhatsApp, in Hindi or English. The family keeps the case in the app they already use |
| 👤 **Citizen accounts + dashboard** | Optional sign-up. Logged-in users get a workspace with all their cases across devices; guests keep cases on the phone. Resuming a case by code while logged in links it to the account |
| 📄 **Multi-page PDF passbooks** | Upload a whole 6-page statement. Text PDFs are read directly from their text layer (no OCR needed); scanned PDFs are OCR'd page by page, up to 15 pages |
| 🔁 **OCR fallback chain** | Text layer → Tesseract (English, then Hindi + English) → RapidOCR (ONNX) when the Tesseract binary is missing |
| 🏦 **Hardened passbook parser** | Real bank formats, OCR noise and Devanagari digits (`४३६` → `436`), tested against a corpus of passbook layouts |
| 🛡️ **Bank counter defence** | If the branch refuses, Haq reads out what to say ("the premium debit is proof of cover") and drafts an RBI Integrated Ombudsman complaint |
| ✍️ **Same-person affidavit** | Generated when the names on the passbook and death certificate differ, the most common reason a file comes back |
| 🧭 **3-step action plan** | Every result ends with what to fix, what to collect and where to submit, with the DFS 7 + 7 day settlement timeline |
| 🔒 **Security audit** | 16 attack scenarios checked endpoint by endpoint, each pinned by a test: [docs/security-audit.md](docs/security-audit.md) |
| 🕐 **IST clock** | Deadlines and waiting periods are counted in Indian time, whatever timezone the server runs in; future event dates are rejected |
| 🧪 **Sample case packs** | Full ₹6 lakh, partial ₹2 lakh and ₹0 cases, each with every document as a PDF, one click from the upload screens |

## Try it in two minutes

No login is needed for the family flow.

1. Open the [live app](https://haq-nu.vercel.app). The first load can take up to a minute while the
   free server wakes up.
2. Go to **[/demo](https://haq-nu.vercel.app/demo)** and pick a scenario:

   | Scenario | Story | What you should see |
   |---|---|---|
   | **Sunita** | Husband died in a road accident; she thinks there is no insurance | **₹6,00,000** across three covers, a name-mismatch blocker, missing FIR and post-mortem report |
   | **Meena** | Natural death 20 days after joining PMJJBY | ₹0, with the waiting-period rule explained, not a silent rejection |
   | **Raju** | Living user checks his own cover | PMJJBY lapsed, RuPay cover ending in 12 days, no nominee |

3. On the result screen, press **Read Out Results** (परिणाम बोलकर सुनाएँ) to hear it,
   share it on WhatsApp, then continue to the documents checklist and the claim forms
   screen to download the filled official claim form and the escalation letter.

**Talk to it:** open **[/assistant](https://haq-nu.vercel.app/assistant)**, tap the mic and
say, for example, *"मेरे पति की सड़क दुर्घटना में मौत हो गई"*. Upload the sample documents
when Haq Mitra asks for them. (Chrome or Edge on Android or desktop works best for speech.)

**Upload your own run:** start a new claim from the home page and use the sample buttons
on the upload screens, or upload files from
[`client/public/samples/`](client/public/samples/):
- `cases/full_6lakh/`, `cases/partial_2lakh/`, `cases/noclaim_0/`: a 6-page passbook
  PDF and every supporting document for each outcome
- `sunita_passbook.png`, `ramesh death certificate.png`, `sunita_rupay_card.png`: phone-style photos

Real OCR reads them on the server. All sample people, accounts and numbers are invented.

**Bank Mitra view:** `/operator/login` with `mitra@haq.demo`; the demo password is shown
on the login screen.

## Features

| | |
|---|---|
| **Passbook OCR** | Tesseract reads passbooks, death certificates, Aadhaar and RuPay cards. It tolerates phone photos: tilted, unevenly lit, with common misreads like `O`/`0` and Hindi digits. Multi-page PDFs and RapidOCR fallback |
| **Rules engine** | Pure, tested Python. Scheme amounts, waiting periods and card windows live in one yearly config file, `fy2026_27.yaml` |
| **Cross-document checks** | Names compared across Hindi and English documents; dates of birth, accounts and nominee checked |
| **Official forms** | The government PMJJBY and PMSBY claim-cum-discharge forms and the 2026-27 RuPay form, filled in, plus Haq's bilingual checklist pages |
| **Escalation kit** | Bilingual escalation letter, RBI Ombudsman complaint draft, same-person affidavit, spoken counter script |
| **Deadlines** | A countdown for each scheme's claim window, in IST |
| **Voice guide** | Haq Mitra: a Hindi/English conversation that runs the whole claim, built on Gemini function calling and the browser's speech APIs |
| **Hindi first** | Every screen in Hindi and English, voice input and read-aloud in the browser |
| **Share** | WhatsApp summary of the case, cover and missing documents |
| **Three ways in** | Families need no account: a case code plus a 4-digit PIN resume the case on any phone. Citizens can sign up to keep cases across devices. Bank Mitras log in and see the cases they created |
| **Privacy** | Aadhaar and card numbers are masked before anything is stored. Uploaded files are discarded after reading; only the extracted fields are kept. The voice guide's model never receives documents or extracted fields |
| **Free to run** | Open-source OCR, browser speech, Gemini free tier for the optional voice guide. Runs on free hosting tiers |

## How it works

```mermaid
flowchart LR
    A[Phone or Bank Mitra counter<br/>React PWA, Hindi/English] -->|photo / PDF| B[FastAPI]
    V[Haq Mitra voice guide<br/>Web Speech + Gemini tools] -->|tool calls: open case,<br/>upload, read progress| B
    B --> C[Read: PDF text layer →<br/>Tesseract → RapidOCR<br/>deskew, mask Aadhaar]
    C --> D[Parsers<br/>passbook, certificate, Aadhaar, card]
    D --> E[(PostgreSQL<br/>extracted fields only)]
    E --> F[Rules engine<br/>PMJJBY · PMSBY · RuPay<br/>FY config]
    F --> G[Result: covers, reasons,<br/>blockers, deadlines, checklist]
    G -->|codes + amounts only| V
    G --> H[PDFs: official forms filled,<br/>bilingual letter, affidavit]
    G --> W[WhatsApp share]
```

- **Why rules and not an LLM decides eligibility:** a family's ₹2 lakh should not depend
  on a probabilistic answer. Every decision is a pure function of the case facts,
  traceable to a passbook line and a rule, and covered by tests.
- **Where the LLM sits:** the voice guide talks; the rules engine decides. Gemini can only
  call five tools, and what it reads back is a summary of rule outputs (scheme, status,
  amount, flag codes, missing document kinds), never a name, Aadhaar or account number. A
  test (`assistant.test.ts`) guards that boundary.
- **Why the passbook:** it is the one record every enrolled family has. Premium debits
  prove enrolment; card transactions prove RuPay eligibility.
- **Two OCR passes:** Tesseract's Hindi model misreads the digit 1 as the Devanagari
  danda (।), which breaks dates and amounts. Haq reads in English first and falls back to
  Hindi + English only when the English pass is incomplete.

| Layer | Choice |
|---|---|
| Client | React 19, TypeScript (strict), Vite, Tailwind, TanStack Query, react-i18next, PWA |
| Voice | Web Speech API (hi-IN / en-IN), Gemini 2.5 Flash with function calling |
| API | FastAPI, Pydantic v2; the TypeScript client types are generated from its OpenAPI spec |
| Data | PostgreSQL (Neon), SQLAlchemy 2 async, Alembic |
| Documents | Tesseract + OpenCV, RapidOCR (ONNX), PyMuPDF (PDF text, forms and Hindi PDFs), rapidfuzz |
| Hosting | Render (API, Docker), Vercel (client), Neon (database) |

## Testing

- **Server:** 410+ automated tests: every rule, flag and alert code; the
  three scenarios; Postgres persistence; access control, uploads and HTTP hardening from
  the security audit; a passbook corpus of real-bank formats; the IST clock; extraction
  parsers; form filling.
- **OCR:** tests that run real Tesseract on the sample photos (in CI and Docker).
- **Client:** 18 tests, including the voice guide's privacy boundary and tool handling;
  lint, strict type-check and a production build in CI.

These show the logic is correct on known inputs. They do not yet measure OCR accuracy
across real banks' passbook photos, or outcomes for real families; see the limits below.

## Limits

- Haq **indicates possible cover**. Enrolment, card status and the payout are confirmed
  by the bank and the insurer.
- The parsers are tuned on synthetic passbooks and a corpus of known formats. Each bank's
  layout will need testing with real photos.
- The voice guide calls Gemini from the browser with a demo key; production needs a
  server-side proxy, and the free tier limits requests per minute. What a user says to it
  is sent to Google; their documents are not.
- Scheme values follow the FY 2026-27 circulars. A new year means a new config file and,
  for RuPay, a new form.
- The case data is personal. Before a pilot with real families we need agreed consent,
  retention and deletion rules.

## Roadmap

1. A pilot with five Bank Mitras: do families leave one visit knowing what to verify
   and what to bring back?
2. More passbook layouts from more banks.
3. Move the voice guide behind a server proxy, and add a WhatsApp bot so a family can
   send a passbook photo without installing anything.
4. **Reverse claims:** match death registrations against enrolments so the state reaches
   the family first. (Concept only.)

## Team: Two Brain Cells

| Name | Role |
|---|---|
| **Tijil Minocha** (lead) | Backend: API, rules engine, OCR, official forms, security, deployment |
| **Piyush Patel** | Frontend: app screens, Hindi-first UX, voice guide, WhatsApp sharing, PWA |
| **Shriyansh Gupta** | Backend: database, persistence, testing |
| **Shubham Gupta** | Frontend & content write-up |

Built with help from the Covexcode CLI; see [COVEXCODE.md](COVEXCODE.md).

## Repository

```
client/   React PWA (screens in src/features, voice guide in src/features/assistant,
          API client generated from the server)
server/   FastAPI app: api → services → domain (pure rules) ; infra (db, OCR, PDF)
docs/     proposal, engineering plan, security audit, deployment guide, frontend handoff
```

Run it locally: see [docs/development.md](docs/development.md). Deploy it: see
[docs/deploy.md](docs/deploy.md). For the voice guide locally, set `VITE_GEMINI_API_KEY`
in `client/.env` (a free key from Google AI Studio) or paste one in the assistant's settings.

## Sources

- PMJJBY and PMSBY enrolment figures: Press Information Bureau releases
  [2287200](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2287200) and
  [2237489](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2237489).
- Official claim forms and where each came from:
  [`server/app/infra/pdf/official/SOURCES.md`](server/app/infra/pdf/official/SOURCES.md).
- Scheme rules as configured: [`fy2026_27.yaml`](server/app/domain/config/fy2026_27.yaml).
