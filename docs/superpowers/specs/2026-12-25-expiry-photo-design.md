# Expiry date from photo — design

Status: draft, optional, build last. Needs [inventory](2026-12-25-inventory-design.md).

## Intent
Point the phone at the printed date instead of typing it.

## Goals / non-goals
- Goals: one photo pre-fills date and type (DLC / DDM); typing always available.
- Non-goals: guessing a date from the product type, reading several packs in one photo.
- Anti-goals: saving a date nobody confirmed (food safety); keeping the photos.

## Approaches
1. Text recognition on the phone (Tesseract) — rejected as default: expected to struggle with dot-matrix print on curved, shiny packs; large download.
2. **Chosen:** small vision model called from a server action, structured answer. Expected to cope better with messy print, no download; costs a little per photo and sends the photo to the provider.
3. Dates inside 2D codes (GS1 DataMatrix) — later: the decoder already reads the format; add it if our products carry such codes.

## Design
- "Read date" button beside the date input of spec 1, hidden when no API key is configured.
- Capture → compress in the browser (`browser-image-compression`, already installed) → `readExpiryDate` action → `{ rawText, date | null, dateKind | null }`.
- The model returns the **text it sees**. `lib/parse-expiry.ts` turns it into a date, so date rules are testable and not left to the model.
- French formats: `12/03/27`, `12.03.2027`, `12 MARS 27`, `03/2027` (last day of the month). Always day before month. Lot numbers, times and production dates ignored.
- Rejected, field left empty: impossible date, more than 10 years ahead, two plausible dates, disagreement between raw text and model date.
- Result fills the input and shows the raw text beside it. The owner still taps Save. Past dates are allowed, with a warning.
- Failure or 8 s timeout → "Couldn't read it, type the date".

## Security and cost
- Action calls `auth()`, accepts only JPEG / PNG / WebP under 2 MB, and is rate limited (`lib/rate-limit.ts`).
- Text in the photo is data: the answer is schema-validated and used for nothing but the date.
- Photo kept in memory for the request only, never in Blob. Check the provider's retention terms.
- Env: provider API key, documented in `.env.example`. Set a monthly spending cap.

## Tests
- Unit: `parse-expiry` table of formats and rejections; action with mocked provider (success, timeout, malformed answer).
- E2E: button hidden without key; stubbed answer fills but does not save.

## Decide with evidence
Before building: 20 photos of real packs at home. Go if at least 16 are right and **none is wrong without being visibly doubtful**. Otherwise keep typing.
