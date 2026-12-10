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
