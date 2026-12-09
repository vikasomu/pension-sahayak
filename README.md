# पेंशन सहायक · Pension Sahayak

**Live demo** — [pension-sahayak.vercel.app](https://pension-sahayak.vercel.app)

**Demo accounts** — `officer1 / demo123` (Ward A), `officer2 / demo123` (Ward B), `admin / demo123` (all wards).

**Video walkthrough** — [27-second walkthrough](https://pension-sahayak.vercel.app/demo.mp4)

### How to test in two minutes

1. Choose **officer1** to fill in the demo credentials, then sign in. Review the priority queue or use the scheme, status and step filters.
2. Open **PS-001** and its **आय प्रमाण** document. In mock mode, extraction proposes ₹100,000 with 42% confidence. Compare the sample, correct the document field to ₹10,000 and confirm intake.
3. Type a short visit note, draft the report, edit it and confirm. Open **क्यों?** on the rules screen to see an explanation, then confirm.
4. Draft or type the applicant message, review the suggested and selected decisions in the modal, then record the decision. Expand the timeline for both versions of the income. Open **आँकड़े** for ward insights. Use the English toggle at any point.

## 1. Problem

Delayed government pension processing affects older people and women in distress, often when proof of age, income, address, or bank details needs another check. In September 2026 the Department of Social Welfare reported delays in disposing of pending old-age pension applications under its 45-day e-SLA. A separate department order documents home visits for verifying beneficiaries with pending arrears. These orders cover different contexts. Paper notes being retyped, wards using this queue, and the exact review sequence are product assumptions. [September 2026 circular](https://delhi.gov.in/sites/default/files/centralized-cos/scan_0062.pdf#page=1) · [Beneficiary home-visit verification order](https://it.delhigovt.nic.in/writereaddata/Odr2022731855.PDF#page=1)

## 2. Workflow

```mermaid
flowchart LR
    A[Intake and document checks] -->|Worker confirms| B[Field visit]
    B -->|Worker confirms| C[Deterministic eligibility]
    C -->|Worker confirms| D[Decision and message]
    D -->|Final confirmation| E[Approve or reject]
    D -->|Final confirmation| F[Return with corrections]
    F -->|Demo admin resubmits| A
```

The queue ranks active cases, highlights time remaining and missing documents, and preserves completed decisions under History. Every case has its own timeline. [Demo screenshots](docs/screenshots/README.md)

## 3. Where AI helps

| Step | AI role | Practical benefit | Officer control |
| --- | --- | --- | --- |
| Intake | Gemini reads the selected synthetic document | Reduces retyping and puts confidence beside each extracted field | Compare the document, edit values and confirm |
| Field visit | Structures typed or dictated rough notes | Produces an editable report organized into four sections | Check observations, edit and confirm |
| Eligibility | Orders two approved Hindi review sentences using only rule results | Gives a short review prompt beside the deterministic result | Review every rule and the values used |
| Decision | Drafts a Hindi applicant message from the selected action and reason | Speeds up writing a case-specific message | Edit the message and confirm the decision |

Code computes eligibility, chooses the corresponding demo suggestion, authorizes transitions and writes audit events. Keeping those operations deterministic preserves consistency and makes each decision auditable.

## 4. Human control and safety

The server permits decision writes only through the authenticated confirmation POST, at the decision step, with a matching case version. Reject and return require reasons. A conflict with the recommendation also requires a reason, and returns require correction items. Data changes and confirmation audits share one database transaction. Signed AI receipts preserve suggestions for comparison with officer edits.

A confidence below 0.7 adds a warning icon and label. Provider failures surface the Hindi manual-entry message and demo badge. Extraction, report and message drafting fall back to mock data. Eligibility falls back to a deterministic Hindi explanation. AI usage diagnostics contain task, outcome, source and latency only.

Officers can read and change cases in their ward. The admin can access both wards and simulate resubmission. The audit table has a database trigger protecting against updates, deletes and truncation, and the app exposes no such audit operations. All records are synthetic. Sample Aadhaar displays read `XXXX XXXX 1234`. Forms reject Aadhaar-shaped digit sequences, and photos must be fictional. The app can validate file structure and size. It relies on the worker to choose a synthetic photo.

## 5. Rules and assumptions

**VERIFIED** below means the supplied configuration uses portal-summary references. The notes below identify the gazette provisions reviewed and the remaining differences in public guidance.

| Rule | Old Age Assistance | Women in Distress, widow category | Evidence status |
| --- | --- | --- | --- |
| Minimum age | 60 | 18, no upper limit | Portal summary |
| Delhi residence | 5 years | 5 years | Portal summary |
| Annual income | Family income below ₹100,000 | Applicant income below ₹100,000 | Portal summary and boundary caveat below |
| Other pension | Must be absent | Must be absent | Portal summary |
| Bank account | Aadhaar-linked | Aadhaar-linked, singly operated, in Delhi | Portal summary |
| Husband's death certificate | — | Required in this demo | Widow-only scope assumption |
| Gender | — | Female | Portal summary and widow-only demo scope |
| SLA | 21 days | 21 days | Demo assumption |
| Low confidence | Below 0.7 | Below 0.7 | Demo assumption |

**Old Age Assistance.** Rules 3(g) and 6 name the District Social Welfare Officer as the authority for verification and sanction. Rule 4 requires at least five years of Delhi residence and limits overlapping pension assistance for the same purpose. Rule 3(f) refers to attaining age 60, while rule 4(a) says above 60. The 14 February 2017 amendment to rule 4(c) confirms an inclusive ₹100,000 family-income ceiling. Its payment bands start at age 60, consistent with the current department summary. The app keeps the original demo specification of age 60 inclusive and a strict income cutoff. The pension amounts and the range of eligible bank arrangements are outside this demo. [Old Age Assistance Rules, 2009](https://socialwelfare.delhi.gov.in/sites/default/files/generic_multiple_files/old_age_assistance_rules_2009.pdf) · [14 February 2017 income amendment, page 1](https://socialwelfare.delhi.gov.in/sites/default/files/generic_multiple_files/notification_amendment_in_quantum_inc_limit_2017_1.pdf#page=1) · [Current Social Welfare summary](https://socialwelfare.delhi.gov.in/social/financial-assistance-welfare-scheme-details-and-notifications-etc) · [Delhi myScheme catalog](https://www.myscheme.gov.in/search/state/Delhi)

**Women in Distress.** The February 2017 gazette amendment removes the age-60 ceiling, replaces family income with the applicant’s income, raises the figure to ₹100,000 from all sources, and adds Aadhaar-seeded bank account requirements. The March 2017 amendment links payment to Aadhaar-seeded direct benefit transfer. Read with the original rule 4(ii), the 2017 figure retains an inclusive income ceiling. The original rule 4(i) says more than five years, and its proof provision specifies at least five years. Department guidance also varies. The demo uses age 18 inclusive, five years inclusive, and income strictly below ₹100,000. Rule 6 of the principal notification names the District Social Welfare/Women and Child Development Officer or the Joint Director (Financial Assistance Section) for verification and sanction. The demo records an officer recommendation for either scheme. [2010 principal notification, Delhi Assembly proceedings, printed pp. 67–75](https://delhiassembly.delhi.gov.in/sites/default/files/dlas/universal/29may-2012.pdf#page=67) · [February 2017 Gazette amendment](https://wcd.delhi.gov.in/sites/default/files/WCD/generic_multiple_files/fas_amendment_gazette_348_widow.pdf) · [March 2017 Gazette amendment](https://wcd.delhi.gov.in/sites/default/files/WCD/generic_multiple_files/fas_amendment_gazette_396_widow.pdf) · [Department FAQ](https://wcd.delhi.gov.in/wcd/faq-delhi-pension-scheme-women-distress-widow-pension-scheme) · [myScheme Women in Distress listing](https://www.myscheme.gov.in/schemes/dpswdwp)

Product assumptions include a four-step sequence, a five-item visit checklist, and a 21-day clock from the original submission that carries forward on resubmission. Age is assessed at original submission. Pending age uses elapsed 24-hour units and “today” uses India time. Priority assigns one point per pending day, 12 per breached deadline or six in the final five days, four per missing document and six for resubmission. All required proof gaps receive the urgent label. Same-ward colleagues may act on the same case, and a version check requires the later writer to reload. Resubmission is a simulation that preserves the decision and audit records, reopens the original intake and reuses the sample documents.

## 6. Measuring impact

Insights shows average time to a recorded decision, cases breached or decided after the demo SLA, average active pending age, AI suggestion acceptance and override shares, and field-report timing. The return metric is the percentage of recorded decisions that return at least one document for correction. The field-report metric uses elapsed time from opening the field screen to confirmation. The baseline panel uses an illustrative 15 minutes per report.

Pilot with five workers in one ward for four weeks. Measure two weeks of baseline work and two weeks using the tool, compare cases by scheme and complexity, and ask workers about usability, time saved and accuracy. Measure missing-document returns at intake separately during the pilot. The hypothesis is that surfacing priorities, catching discrepancies at intake and reducing typing will save time while preserving officer control. Adoption, unreliable connectivity, misleading AI suggestions, and OCR quality for handwritten Hindi could reduce the benefit. Seeded metrics demonstrate instrumentation. A pilot would establish impact.

## 7. Technical decisions

- Next.js App Router, strict TypeScript, Tailwind CSS and next-intl share Hindi and English navigation, labels and errors. AI-generated text and fictional source records are in Hindi. A manifest and service worker provide install metadata and a bilingual offline screen. Private workflow pages are fetched from the network.
- PostgreSQL and Prisma support versioned, transactional writes and an append-only audit trail. bcrypt hashes and signed HTTP-only cookies cover the demo login. HTTPS deployments set Secure cookies. Database-backed counters limit login and provider use.
- Web Speech uses the browser's Hindi recognizer where supported, typically Chromium. Browser permissions and an internet connection may be needed. Typed notes are always available.
- Server-side Gemini has an eight-second overall provider budget, one retry on transient failures, Zod validation and a mock fallback. The synthetic-only restriction also aligns with the Gemini free-tier data-use terms. [Gemini pricing and data-use details](https://ai.google.dev/gemini-api/docs/pricing.md)
- The browser caps visit photos at 800 pixels on the longest edge and encodes JPEG at quality 0.7. PostgreSQL stores the resulting data URL. This is simple on a free database and uses more storage than binary storage. Sample documents live in the repository. Pre-rendered PNG copies give Gemini the same text independently of the server’s font installation.
- Vercel Hobby and Neon Free are the deployment targets. Hobby is for personal non-commercial use. Quota exhaustion may interrupt hosting or Gemini. Neon compute can pause while idle. Open the app before sharing to warm it up. [Vercel Hobby](https://vercel.com/docs/plans/hobby) · [Neon Free](https://neon.com/docs/introduction/plans)

## 8. Run locally and deploy

Use Node.js 22.13 or newer in the 22 series, npm and PostgreSQL. Clone this repository and enter its directory.

```sh
npm ci
cp .env.example .env
openssl rand -hex 32
```

In `.env`, use your local PostgreSQL URL for both database variables, put the generated secret in `SESSION_SECRET`, keep `AI_PROVIDER=mock`, and set `APP_BASE_URL=http://localhost:3017`. Mock mode needs no Google credential.

```sh
npm run db:migrate
npm run db:seed
npm run dev -- --port 3017
npm run lint
npm test
npm run build
```

`npm run db:seed` safely preserves existing cases. Use `npm run db:reset` followed by `npm run db:seed` only against a disposable database to restore the initial cases.

### Deploy on Vercel Hobby and Neon Free

1. Create a Neon Free project and database dedicated to this demo. In **Connect**, copy both PostgreSQL URLs with SSL. Put the pooled URL in `DATABASE_URL` and the direct URL in `DIRECT_URL` in a local, ignored environment file.
2. Run `npm ci`, `npm run db:migrate`, and `npm run db:seed` against the new Neon database. Keep migrations out of the Vercel build.
3. In [Google AI Studio](https://aistudio.google.com/apikey), create a key for a project with free quota. Confirm the current free model and its rate limits in your account. Start with `gemini-3.5-flash-lite`, which Google lists as the replacement for Gemini 2.5 Flash and offers on the Free Tier. [Google model deprecations](https://aistudio.google.com/docs/deprecations) · [Google pricing](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite)
4. Import the repository into a personal Vercel Hobby project, choose the Next.js preset and Node.js 22, and set `DATABASE_URL`, `DIRECT_URL`, a fresh `SESSION_SECRET`, `AI_PROVIDER=gemini`, `GEMINI_API_KEY`, the verified `GEMINI_MODEL`, and `APP_BASE_URL=https://YOUR-STABLE-DOMAIN.vercel.app` for Production. Use the exact origin without a trailing slash. For preview deployments set the matching preview origin or keep them outside reviewer testing.
5. Deploy, warm the database by signing in and follow the two-minute smoke test. Check both officer wards, the English toggle, Insights, and a valid Gemini response. For the intentional extraction demonstration, use mock mode on a separate preview or disable the key on a disposable environment.
6. Update the live URL and [demo screenshots](docs/screenshots/README.md) if the deployment changes. Resolve the rule discrepancies recorded above before considering a pilot with real records.

## 9. Project structure

| Path | Purpose |
| --- | --- |
| `app/`, `components/`, `messages/` | Routes, workflow screens, localized labels |
| `config/rules.ts`, `lib/` | Rules, priority, authorization, validation and AI |
| `prisma/` | Schema, migration and idempotent seed |
| `public/` | Synthetic samples, app icons and offline fallback |
| `tests/` | Rule, matching, priority, authorization and fallback tests |

## 10. Limitations and next steps

This is a synthetic-data reviewer demo. Future work includes e-District integration, consent-based identity verification, offline data entry and sync, applicant updates by SMS or WhatsApp, more Indian languages, Hindi handwriting OCR, other pension categories, an explicit DSWO sanction step, and analytics for supervisors. A public demo with shared accounts allows multiple reviewers to advance the same cases. Use an isolated database for each persistent test environment.
