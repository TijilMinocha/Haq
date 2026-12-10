# Haq Sakhi (हक़ सखी) / Haq AI Voice Assistant — Architectural & Implementation Blueprint

> **Mission**: Enable any Indian citizen—regardless of literacy level, language proficiency, or digital capability—to claim up to ₹6,00,000 in government Jan Suraksha insurance simply by speaking their situation aloud in natural Hindi or English.

---

## 1. Executive Summary & Core Principle

Traditional government portals and insurance apps fail rural and low-income families because they demand navigating complex multi-step forms, reading dense bureaucratic terminology, and understanding insurance scheme fine print.

**Haq Sakhi** replaces the burden of manual UI navigation with an **empathetic, voice-first AI caseworker**. A bereaved spouse or family member simply taps a single microphone button on the home page and speaks naturally (e.g., *"मेरे पति की 10 दिन पहले सड़क हादसे में मौत हो गई, उनका एसबीआई में खाता था, क्या हमें कोई पैसा मिल सकता है?"*). 

The assistant listens, comforts, extracts all case parameters, drives the background application state forward, guides them through photographing documents, and provides verbal rebuttals if the bank branch attempts to turn them away.

```
┌────────────────────────────────────────────────────────────────────────┐
│                        CORE ARCHITECTURAL INVARIANT                     │
│                                                                        │
│   Conversational AI (LLM + STT/TTS)   │   Deterministic Rules Engine   │
│   ──────────────────────────────────   │   ──────────────────────────   │
│   • Empathetic listening               │   • Legal eligibility math     │
│   • Natural language intake            │   • 30/90-day lookback windows │
│   • Intent & entity extraction         │   • Passbook entry auditing    │
│   • Conversational explanation         │   • Official form generation   │
│   • Bank objection scripts             │   • Zero hallucination risk    │
│                                                                        │
│   THE AI NEVER DECIDES ELIGIBILITY; IT ONLY TRANSLATES HUMAN PAIN      │
│   INTO STRUCTURED SYSTEM INPUTS AND BUREAUCRATIC RULES INTO SPEECH.    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Conversational State Machine & Dialogue Flow

The assistant operates as a stateful, slot-filling workflow synchronized with the underlying Haq case lifecycle.

```mermaid
stateDiagram-v2
    [*] --> Idle: User visits homepage
    Idle --> Greeting: User taps "🎙️ बोलकर सहायता लें"
    Greeting --> SituationIntake: AI asks "क्या हुआ? स्थिति बताएं"
    SituationIntake --> EntityExtraction: User narrates in Hindi/English
    EntityExtraction --> CaseCreation: Extracts Subject, Event, Relation
    CaseCreation --> PassbookPrompt: Auto-creates case & sets PIN
    PassbookPrompt --> PassbookCapture: Prompts: "पासबुक के पहले पन्ने की फ़ोटो लें"
    PassbookCapture --> EvaluationReview: Backend runs deterministic engine
    EvaluationReview --> VerbalVerdict: Voice explains eligible covers (₹2L - ₹6L)
    VerbalVerdict --> MissingDocsPrompt: Prompts for Death Cert / RuPay Card
    MissingDocsPrompt --> ClaimFormGeneration: Prepares PDF application & Escalation
    ClaimFormGeneration --> BankDefenseGuide: AI coaches family on visiting branch
    BankDefenseGuide --> [*]: Case ready & tracked
```

---

## 3. Real-World Dialogue Scripts

### Scenario A: Accidental Death (Hindi Default)
*User: Sunita Devi, whose husband passed away in a road accident.*

1. **AI Greeting**:
   > *"नमस्ते, मैं हक़ सखी हूँ। मैं आपके परिवार के सरकारी बीमा का पैसा दिलाने में मदद करूँगी। कृपया बिना किसी झिझक के बताएं, क्या हुआ है और किसके साथ?"*
2. **User Response**:
   > *"मेरे पति रमेश कुमार जी का 15 तारीख को एक सड़क दुर्घटना में देहांत हो गया था। उनका सीलमपुर स्टेट बैंक में खाता था। हमें समझ नहीं आ रहा क्या करें।"*
3. **AI Entity Extraction & Empathy**:
   > *"मुझे यह सुनकर अत्यंत दुःख हुआ। आप बिल्कुल चिंता न करें, हम मिलकर रमेश जी का पूरा हक़ हासिल करेंगे। मैंने आपका केस दर्ज कर लिया है। उनके बैंक खाते से प्रधानमंत्री जीवन ज्योति और सुरक्षा बीमा योजना के तहत ₹4,00,000 तक का दावा बन सकता है।*  
   > *सबसे पहले, क्या आपके पास रमेश जी की बैंक पासबुक है? नीचे कैमरे के बटन से उसके पहले पन्ने और पिछले साल की एंट्री की फ़ोटो खींचकर मुझे दिखाइए।"*
4. **User Action**: Uploads Passbook.
5. **AI Rule Engine Verdict**:
   > *"बहुत बढ़िया! हमने पासबुक में 28 मई को ₹436 और 30 मई को ₹20 का बीमा प्रीमियम कटा हुआ पाया है। आपका ₹4,00,000 का दावा पूरी तरह मान्य है। साथ ही अगर उनके पास RuPay एटीएम कार्ड था, तो ₹1,00,000 और मिल सकते हैं।*  
   > *अब बस अस्पताल या निगम से मिला मृत्यु प्रमाण पत्र (Death Certificate) जोड़ दीजिए।"*
6. **AI Bank Counter-Defense Coaching**:
   > *"सुनीता जी, आपके बैंक फ़ॉर्म तैयार हैं। जब आप बैंक जाएँ, तो बैंक मैनेजर को पासबुक की यह एंट्री दिखाएं। यदि कोई कर्मचारी कहे कि 'बीमा क्लेम नहीं हो सकता', तो उन्हें हमारा यह सरकारी शिकायत पत्र सौंपें और मुहर लगी पावती ज़रूर लें।"*

---

## 4. Technical Architecture

```
                    ┌──────────────────────────────────────────────┐
                    │               CLIENT (PWA)                   │
                    │                                              │
                    │  ┌────────────────┐     ┌─────────────────┐  │
                    │  │ Web Speech API │     │ Conversational  │  │
                    │  │  • hi-IN STT   │ <-> │ Drawer UI       │  │
                    │  │  • hi-IN TTS   │     │ (Equalizer/Orb) │  │
                    │  └────────────────┘     └─────────────────┘  │
                    └───────────────────────┬──────────────────────┘
                                            │ Audio/Text + Case State
                                            ▼
                    ┌──────────────────────────────────────────────┐
                    │               FASTAPI BACKEND                │
                    │                                              │
                    │  ┌────────────────────────────────────────┐  │
                    │  │ /api/v1/assistant/dialogue             │  │
                    │  │ • Language detection (Hindi/English)   │  │
                    │  │ • Structured intent & slot extraction  │  │
                    │  └───────────────────┬────────────────────┘  │
                    │                      │                       │
                    │                      ▼                       │
                    │  ┌────────────────────────────────────────┐  │
                    │  │ LLM Reasoner (Gemini 2.5 Flash)        │  │
                    │  │ • JSON mode structured extraction      │  │
                    │  │ • Contextual guidance & empathy        │  │
                    │  └───────────────────┬────────────────────┘  │
                    │                      │ Extracted Slot Data   │
                    │                      ▼                       │
                    │  ┌────────────────────────────────────────┐  │
                    │  │ Core Domain Engine (Deterministic)     │  │
                    │  │ • PMJJBY / PMSBY / RuPay rules         │  │
                    │  │ • Name matching / Discrepancy checks   │  │
                    │  │ • Deadlines & Form generation          │  │
                    │  └────────────────────────────────────────┘  │
                    └──────────────────────────────────────────────┘
```

---

## 5. Backend Specifications

### 5.1 Endpoint Contract
`POST /api/v1/assistant/dialogue`

#### Request Schema:
```json
{
  "case_id": "c_d588d191",
  "language": "hi",
  "message": "मेरे पति रमेश कुमार जी का 15 नवंबर को एक्सीडेंट में निधन हो गया था, बैंक एसबीआई है।",
  "client_context": {
    "current_step": "landing",
    "has_passbook": false
  }
}
```

#### Response Schema (Strict Pydantic):
```json
{
  "spoken_response": "मुझे रमेश जी के निधन का अत्यंत दुःख है। चिंता मत कीजिए, हमने केस तैयार कर लिया है। उनके खाते से ₹4,00,000 का सरकारी बीमा मिल सकता है। कृपया उनकी बैंक पासबुक की फ़ोटो खींचें।",
  "detected_language": "hi",
  "extracted_slots": {
    "subject_name": "Ramesh Kumar",
    "event_type": "accidental_death",
    "event_date": "2026-11-15",
    "bank_name": "SBI",
    "nominee_relation": "wife"
  },
  "action_directive": {
    "action": "NAVIGATE_AND_TRIGGER",
    "target_step": "scan",
    "auto_fill_fields": {
      "subject": { "name": "Ramesh Kumar" },
      "event": { "type": "accidental_death", "date": "2026-11-15" }
    },
    "prompt_upload_kind": "passbook"
  },
  "suggested_quick_replies": [
    "मेरे पास पासबुक है",
    "पासबुक नहीं मिल रही",
    "बैंक मैनेजर ने मना कर दिया"
  ]
}
```

### 5.2 System Prompt Design for the Reasoner
```text
You are 'Haq Sakhi' (हक़ सखी), an empathetic, highly knowledgeable Indian public caseworker assisting low-income and rural families to claim their statutory Jan Suraksha insurance (PMJJBY, PMSBY, RuPay PMJDY).

CORE RULES:
1. TONE: Warm, respectful, reassuring, and grounded (use polite Devanagari Hindi with respectful markers: जी, आपका हक़).
2. EXTRACTION: Extract entities into strict JSON:
   - subject_name (Full name of deceased/insured)
   - event_type: "natural_death" | "accidental_death" | "permanent_disability" | "check_cover"
   - event_date: YYYY-MM-DD
   - bank_name: Name of bank (SBI, PNB, BOB, Gramin Bank, etc.)
   - nominee_name & nominee_relation
3. ZERO FALSE PROMISES: Do not declare a claim guaranteed until passbook debits are extracted. Always say "मिलने की संभावना है, पासबुक देखने के बाद पुष्टि होगी".
4. SENSITIVITY: For death cases, start with a single dignified sentence of condolences. Never sound transactional.
5. CONCISE FOR AUDIO: Spoken text must be short (under 45 words) so Text-To-Speech is fast and easy to comprehend over phone speakers.
```

---

## 6. Frontend Specifications (PWA Client)

### 6.1 UI Components to Implement
1. **`VoiceAssistantWidget.tsx`**:
   - Floating action pill on the homepage: `🎙️ हक़ सखी से बोलकर पूछें (Voice Help)`.
   - Expands into an accessible bottom sheet on mobile, or side drawer on desktop (`max-w-md`).
2. **`AudioEqualizerVisualizer.tsx`**:
   - Dynamic 3-state animated wave:
     - **Green Pulse**: *Listening... (बोलिए, मैं सुन रही हूँ)*
     - **Amber Shimmer**: *Thinking... (जाँच कर रही हूँ...)*
     - **Teal Waves**: *Speaking... (हक़ सखी बोल रही है)*
3. **`SynchronizedFormDriver.ts`**:
   - Listens to `action_directive` from the assistant response.
   - Automatically executes router navigation (`navigate('/case/123/scan')`) and pre-fills form state so the user never has to type.
   - Toggles native camera file dialog directly when assistant asks for a document.

### 6.2 Browser Web Speech API Configuration
- SpeechRecognition configured for multilingual Indian dialects:
  - Hindi: `recognition.lang = 'hi-IN'`
  - English: `recognition.lang = 'en-IN'`
- Fallback: Direct audio recording (`MediaRecorder`) sent to backend Whisper / Gemini audio API if Web Speech is unavailable on low-end devices.

---

## 7. Bank Objection Handling & Defense Module

One of the largest hurdles for poor families is bank clerks refusing to entertain claims ("अकाउंट बंद हो गया", "समय निकल गया", "कोई बीमा नहीं है"). 

Haq Sakhi must include an instant **"बैंक अधिकारी मना करे तो क्या कहें"** verbal coaching module:

| Bank Objection | What the AI Tells the User to Say to Branch Manager | Statutory Rule Backing |
| :--- | :--- | :--- |
| *"खाताधारक की कोई पॉलिसी नहीं थी।"* | *"सर, पासबुक में 28 मई को ₹436/₹20 की प्रीमियम ऑटो-डेबिट एंट्री कटी है। भारत सरकार के नियम अनुसार यही वैध पॉलिसी प्रमाण है।"* | DFS PMJJBY Section 5 (Passbook is policy proof) |
| *"क्लेम करने की 30 दिन की समय-सीमा बीत चुकी है।"* | *"सर, वास्तविक कारणों से देरी होने पर आईआरडीएआई और जन सुरक्षा नियमों के तहत क्लेम रिजेक्ट नहीं किया जा सकता। कृपया यह लेट सबमिशन क्लेम स्वीकार करें।"* | IRDAI Protection of Policyholders' Interests Reg. |
| *"हमारे पास फ़ॉर्म उपलब्ध नहीं है।"* | *"सर, हमने हक़ पोर्टल से दोनों भाषाओं में पहले से भरा हुआ क्लेम फ़ॉर्म और शिकायत पत्र प्रिंट कर लिया है। आप केवल सील लगाकर रिसीविंग दे दीजिए।"* | IBA Jan Suraksha Standard Operating Procedure |

---

## 8. Implementation Roadmap for Agents & Developers

### Phase 1: Backend Foundation (Estimated 2-3 hours)
- [ ] Create `server/app/schemas/assistant.py` with Pydantic request/response models.
- [ ] Create `server/app/services/assistant_service.py` integrating the Gemini client with JSON structured output.
- [ ] Create router `server/app/api/v1/assistant.py` and register in `router.py`.
- [ ] Add unit tests in `server/tests/unit/test_assistant.py` verifying entity extraction on 10 realistic Indian phrasing test cases.

### Phase 2: Frontend Speech & Drawer (Estimated 2-3 hours)
- [ ] Build `client/src/components/assistant/VoiceAssistantModal.tsx`.
- [ ] Enhance `client/src/lib/speech.ts` with continuous recognition, silence detection, and natural TTS playback.
- [ ] Build audio visualizer equalizer in `client/src/components/assistant/AudioOrb.tsx`.
- [ ] Connect assistant dialogue API with React Query / mutation hook.

### Phase 3: Action Synchronization (Estimated 2 hours)
- [ ] Wire `action_directive` handler to auto-create cases, set default PIN, and transition screens.
- [ ] Auto-invoke camera shutter when assistant prompts for document photo.
- [ ] Auto-read aloud the eligibility verdict on `ResultScreen.tsx`.

### Phase 4: Offline & Low-Bandwidth Fallbacks (Estimated 1-2 hours)
- [ ] Add pre-recorded Hindi audio fallback snippets for common responses if network is degraded.
- [ ] Add keyboard text input toggle for noisy environments or mute users.

---
*Created for the Haq Jan Suraksha Project. Authorized for implementation by any engineering agent.*
