# CampusFest Growth OS

**An AI-powered Growth Operations Dashboard for attendee acquisition, attendance forecasting, campaign strategy, and execution management.**

Built for the **RISA Labs Growth APM Challenge**.

CampusFest Growth OS transforms historical event data and planning assumptions into an actionable growth operating system. It helps teams understand the acquisition funnel, identify channel opportunities, allocate budgets, forecast attendance, manage experiments, and make evidence-based growth decisions with an embedded AI Copilot.

---

## Product Overview

The platform brings growth analytics, planning, and execution into one interactive workspace.

### Core Features

| Module | Capabilities |
|---|---|
| **Command Center** | Historical attendance, growth targets, channel signals, and scenario highlights |
| **Funnel Analytics** | Registration funnel, conversion rates, and separately counted walk-ins |
| **Campaign Analytics** | Historical first-touch channel performance, attendee distribution, and CSV export |
| **Budget & Scenarios** | Editable attendance targets, acquisition yield, recovery assumptions, budgets, and prospect ceiling |
| **Growth Strategy** | Channel allocation and recalculation against the selected acquisition scenario |
| **Experiments** | Hypotheses, owners, success metrics, lifecycle status, and experiment notes |
| **Task Management** | Task ownership, priority, deadlines, status, and filtering |
| **Growth Copilot** | Gemini-powered analysis, recommendations, and proposed execution actions |
| **Data & Sources** | Source figures, metric definitions, planning assumptions, and data limitations |

<img width="1812" height="837" alt="image" src="https://github.com/user-attachments/assets/70fedda7-bc89-422c-939d-7a09d54bc5a5" />

<img width="1807" height="841" alt="image" src="https://github.com/user-attachments/assets/0ecb9c03-716c-4702-bd6c-b5e5e3fcd3ad" />



## Historical Funnel & Growth Baseline

The application uses the CampusFest historical dataset represented in its TypeScript data layer.

| Funnel Stage | Historical Count |
|---|---:|
| Identified external people | 3,625 |
| Registrations | 2,800 |
| Confirmed registrations | 2,500 |
| Registered verified attendees | 1,925 |
| Verified walk-ins | 125 |
| **Total unique verified attendees** | **2,050** |

Historical net marketing spend: **₹2,74,000**

The planning acquisition yield is calculated as:

`1,925 / 3,625 = 53.10%`

This is a historical planning proxy, not a guaranteed future conversion rate.

<img width="1806" height="842" alt="image" src="https://github.com/user-attachments/assets/761e7bc1-ae83-4d8a-82cf-d6d16d803983" />


### Funnel and Attribution Principles

- Walk-ins are counted separately from registered attendees.
- Acquisition and attendance recovery are treated as distinct growth levers.
- First-touch attribution is descriptive and is not treated as proof of causal incrementality.
- Historical channel performance is not assumed to predict future performance without validation.

## Attendance Planning

The application supports two planning scenarios.

| Metric | Base Scenario | Stretch Scenario |
|---|---:|---:|
| Historical verified attendance | 2,050 | 2,050 |
| Additional acquisition attendees | 310 | 400 |
| Attendance recovery contribution | 40 | 50 |
| **Target attendance** | **2,400** | **2,500** |

Acquisition requirements are calculated separately from attendance recovery.

**Acquisition requirement:**

`Target attendance - Historical attendance - Recovery contribution`

**Prospect requirement:**

`CEILING(Acquisition requirement / Planning acquisition yield)`

The 4,500 prospect ceiling is a planning assumption, not a verified market-size estimate.

## Channel Strategy & Prioritisation

The proposed strategy focuses on channels with promising historical performance and clear opportunities for controlled experimentation.

| Channel / Initiative | Strategic Decision |
|---|---|
| Peer Referrals | Double down |
| Institutional Partnerships | Double down |
| Campus Ambassadors | Maintain and optimise |
| Community-led Acquisition | Run a controlled pilot |
| Attendance Recovery | Test through a controlled experiment |
| Paid Social | Deprioritise |
| Creator Partnerships | Deprioritise |

The strategy separates acquisition from attendance recovery to avoid double-counting attendees.

Channel prioritisation scores are management judgements, not statistically validated performance measures.

<img width="1802" height="838" alt="image" src="https://github.com/user-attachments/assets/9ae76596-1eeb-45ae-9081-a816162bced0" />


## Budget Governance

The approved budget ceiling is **₹3,00,000**.

| Budget Component | Allocation |
|---|---:|
| Initial acquisition budget | ₹1,45,000 |
| Attendance recovery budget | ₹20,000 |
| Contingency reserve | ₹25,000 |
| Conditional scale-up reserve | ₹1,10,000 |
| **Total budget ceiling** | **₹3,00,000** |

Initial execution budget: **₹1,65,000**

The entire budget is not committed upfront. Conditional scale-up funding is reserved for deployment based on campaign performance and decision gates.

Acquisition channel-mix percentages represent the distribution of incremental acquisition attendees. They are not budget allocation percentages.

<img width="1802" height="836" alt="image" src="https://github.com/user-attachments/assets/b1c389dc-56c9-4e72-bd0a-fa78b79fb5dd" />


## Campaign Governance: SCALE / CHANGE / STOP

The platform uses decision gates to support disciplined campaign management.

| Decision | General Criteria |
|---|---|
| **SCALE** | At least 80% of target achieved, cost within approved plan, and tracking completeness at least 95% |
| **CHANGE** | 50–79% of target, moderate overspending, insufficient statistical evidence, or tracking below 95% |
| **STOP** | Below 50% of target for two consecutive reviews, or cost exceeding 1.25× the approved plan |

Attendance recovery has separate decision criteria based on incremental verified show-up uplift, confidence intervals, and cost per incremental recovered attendee.

The objective is to make growth decisions based on measurable outcomes rather than surface-level engagement metrics.

## AI Growth Copilot

The embedded Growth Copilot uses Google's Gemini API to interpret the application's current growth context.

It supports:

- Historical funnel and attendance analysis.
- Base and stretch scenario interpretation.
- Channel strategy recommendations.
- Approved budget allocation explanations.
- Campaign performance diagnosis.
- Task and experiment recommendations.
- Proposed execution actions requiring human confirmation.

<img width="1843" height="843" alt="image" src="https://github.com/user-attachments/assets/434d627d-82db-4ab7-88eb-41e58cacb289" />

### Grounding & Guardrails

The Copilot receives structured application context rather than relying solely on generic marketing knowledge.

Important distinctions are maintained between:

- Historical facts and planning assumptions.
- Acquisition attendees and recovered attendees.
- Acquisition channel mix and budget allocation.
- Initial execution funding and conditional reserves.

The application does not define canonical statistical prioritisation scores, and the Copilot should not invent them.

When Gemini is unavailable or no API key is configured, the application identifies the fallback state and uses local analytics where supported.

## Technical Architecture

**Frontend and application**
- React
- TypeScript
- TanStack Start
- Vite
- Tailwind CSS
- Radix UI
- Recharts

**Server and AI**
- Nitro
- Google Gemini API
- Server-side API requests

**Testing**
- Vitest
- TypeScript compiler checks
- Production build validation

### Data Architecture

The application uses a shared, typed `GrowthDataset` as its canonical source of historical and planning context.

- Historical baseline data and default planning inputs are represented in `src/lib/campusfest-data.ts`.
- Dashboard calculations and Copilot context use the shared application data layer.
- Calculation and context builders accept an explicit dataset.
- Planning assumptions, strategy mix, tasks, and experiments persist through browser local storage.

**Current scope:** The application does not dynamically import or replace its dataset from the original Excel workbook. The historical baseline is represented in the application's TypeScript source.

### Simplified Architecture

```text
             CampusFest Growth OS
                      |
          React + TypeScript UI
                      |
       +--------------+--------------+
       |              |              |
   Dashboard       Strategy       Execution
       |              |              |
       +--------------+--------------+
                      |
             Shared GrowthDataset
                      |
             Calculation Layer
                      |
             Growth Copilot
                      |
               Nitro Server
                      |
                 Gemini API
```

## Local Development

### Prerequisites

- Node.js
- npm
- A Google Gemini API key for live Copilot functionality

### Installation

Clone the repository:

```bash
git clone https://github.com/Rishhh07/fest-attendee-forecast-lab.git
cd fest-attendee-forecast-lab
```

Install dependencies:

```bash
npm install
```

### Environment Configuration

Create a `.dev.vars` file in the project root:

```env
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

The `.dev.vars` file is gitignored. Never commit API keys or other secrets.

Start the development server:

```bash
npm run dev
```

Open:

`http://localhost:8080`

### Validation Commands

```bash
npm test
npx tsc --noEmit
npm run build
```

## Deployment

The production build currently targets Nitro's Cloudflare Worker runtime.

To deploy independently:

1. Configure `GEMINI_API_KEY` as a server-side secret in the Cloudflare Worker environment.
2. Configure the Gemini model through the server-side environment configuration.
3. Build the application using `npm run build`.
4. Deploy the generated Nitro Worker output using the appropriate Cloudflare deployment workflow.
5. Verify dashboard functionality and test the Gemini Copilot in the deployed environment.

The repository does not currently claim a publicly deployed production URL.

## Assumptions & Limitations

- Historical figures are based on the supplied CampusFest dataset and represented in the application source.
- The acquisition yield is a planning proxy, not a guaranteed conversion rate.
- The prospect ceiling and attendance targets are planning assumptions.
- First-touch attribution does not establish incremental impact.
- Channel prioritisation scores are management judgements.
- The underlying attendee-level workbook is not bundled with the repository.
- Dynamic Excel import and dataset replacement are not implemented.
- Planning state is stored in browser local storage, not a shared server-side database.
- Tasks and experiments are not synchronized across users or devices.
- Experiment outcomes require manual entry.
- Live AI functionality depends on Gemini API availability, valid credentials, and applicable usage quotas.

## Design Philosophy

The operating model follows a continuous growth loop:

**MEASURE → DIAGNOSE → DECIDE → EXECUTE → MEASURE AGAIN**

The goal is not simply to build a dashboard, but to connect growth measurement with prioritisation, experimentation, resource allocation, and execution.

---

## Live Demo

🚀 **[Open CampusFest Growth OS](https://rishhh07-fest-attendee-forecast-lab.campusfest-growth-os.workers.dev)**

**GitHub Repository:** [View Source Code](https://github.com/Rishhh07/fest-attendee-forecast-lab)

**Built by Rishita Prajapati**  
IIT Kharagpur | RISA Labs Growth APM Challenge
