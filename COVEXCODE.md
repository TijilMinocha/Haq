# Covexcode notes

Facts from past sessions that are not obvious and cost real time to rediscover.

## Client tests hide the real error on this machine

`npm run test` in `client/` uses vitest's default reporter, which crashes while *printing* a
failure (`TypeError: Map.groupBy is not a function`) on the Node version installed here. The
suite's exit code is still 1, but the assertion message is swallowed. When a test fails, re-run
with a machine-readable reporter to see why:

```
cd client && npx vitest run --reporter=json --outputFile=test-out.json
```

Delete `test-out.json` afterwards.

## The voice assistant (`client/src/features/assistant/`)

- It calls Gemini directly from the browser. The API key lives in `localStorage`
  (`haq.assistant.settings`) or comes from `VITE_GEMINI_API_KEY` at build time. Keeping the key
  in the browser is deliberate for now; the cleaner fix is a server proxy, which is the backend
  lead's lane (`server/**`).
- **Gemini never sees a document.** Uploads go to the existing FastAPI OCR endpoint (Tesseract).
  Only `summarise()` in `tools.ts` is handed to the model: document kinds, cover amounts, status
  codes and rule messages -- never an extracted field, a name, an Aadhaar or an account number.
  `assistant.test.ts` guards that boundary; do not "improve" the prompt by adding the raw fields.
- Model calls use function calling with five tools (`start_case`, `ask_for_document`,
  `save_case_details`, `read_progress`, `show_final_report`). The tool loop is capped at six
  rounds, so a misbehaving model cannot spin forever.
- Voice is deliberately chained by hand (`speak` -> `onEnd` -> `listenOnce`) rather than by React
  effects: every step needs a token guard so a cancelled utterance or a stale recognition result
  cannot restart the wrong part of the conversation. There is a watchdog timer because a phone
  with no installed voice for the language never fires `onend`.

## Result screen read-aloud (`client/src/features/result/ResultScreen.tsx`)

- **Do not pass `formatINR(...)` into `speak(...)` on this screen.** Indian-locale browser TTS
  voices often read formatted rupee values like `₹4,00,000` digit by digit. `handleReadAloud`
  deliberately announces only whether a claim was found or not (overall and per scheme, noting
  when bank confirmation is needed for `needs_verification`).
- Always pass `() => setIsSpeaking(false)` as the `onEnd` callback to `speak(...)`; without it
  the button stays stuck on "Stop Speaking" after playback ends.

## Other recent client & PDF features

- **Protection alerts & WhatsApp share (`client/src/features/alerts/AlertsScreen.tsx`,
  `client/src/lib/share.ts`):** The alerts view supports sharing the full protection report over
  WhatsApp alongside the case checklist share flow.
- **Same-person affidavit (`server/app/infra/pdf/layouts/affidavit.html.j2`,
  `server/app/services/form_service.py`, `server/app/api/v1/forms.py`,
  `client/src/api/downloads.ts`):** Generated server-side alongside the claim form and covered by
  `server/tests/unit/forms/test_pdfs.py` and `server/tests/api/test_access_control.py`.

## Case PIN input (`client/src/features/dashboard/DashboardScreen.tsx`)

- the "Set 4-digit Case PIN" field used to start pre-filled with `1234`.
  It now starts empty with a faded `----` placeholder (`placeholder:text-slate-400/50`), so each
  user picks their own PIN. Keep the initial `pin` state as `''`; a non-empty default hides the
  placeholder and nudges everyone onto the same guessable PIN. The demo scenarios still use
  `1234` on purpose (`DemoScreen.tsx`).

## Server conventions

- **Not every `.py` file is CRLF — check before converting.** The audit's files under
  `server/` are LF (checked: `app/core/middleware.py`, `app/services/auth_service.py`,
  `app/api/v1/cases.py`, `tests/api/test_http_hardening.py`, `test_uploads.py`,
  `test_access_control.py`), so `edit_file` works on them directly. Where a file *is* CRLF,
  `write_file` writes LF and `upload`ed tools keep LF, and `uv run ruff format` does *not*
  fix it (`line-ending = "auto"` preserves whatever the file already has); `ruff format
  --check .` will not catch LF files either, but a CRLF-only diff shows up in every later
  review. To test a file: `b"\r\n" in path.read_bytes()`.
- **RUF001 flags the Devanagari digit zero `०` in string literals** (it is confusable with a
  Latin `o`/`0`). Write Hindi-digit test pages by translating ASCII digits instead:
  `str.maketrans("0123456789", "".join(chr(0x0966 + i) for i in range(10)))`.
- Edits to a CRLF file fail with "old_string was not found" because `edit_file` matches bytes;
  convert to LF, edit, convert back.
- **Log assertions in `server/tests` must attach to the `haq.access` logger, not the root
  logger.** `httpx` logs the full URL of every request the test client makes, so a root
  capture sees query strings and URL path ids and fails a test that is really about the
  server's own access line.
