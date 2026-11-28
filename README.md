# CampusFest Growth OS

CampusFest Growth OS is a source-grounded attendee-growth planning workspace for the RISA Labs Growth APM assignment. It uses the existing React, TypeScript, TanStack Start, Vite, Tailwind, and Recharts stack.

**Live app:** https://fest-attendee-forecast-lab.lovable.app

**Lovable project:** https://lovable.dev/projects/5fe01f2c-0d39-488c-9d2d-ca7b27591575

## Workspace

- **Command Center:** historical attendance, planning targets, channel signals, and editable scenario highlights.
- **Funnel Analytics:** the v4 external-registration funnel, conversion rates, and separately counted walk-ins.
- **Campaigns:** searchable and sortable historical first-touch channel performance, with an attendee chart and CSV source export.
- **Budget & Scenarios:** editable budget components, attendance targets, recovery assumptions, acquisition yield, and prospect ceiling.
- **Strategy:** editable channel-mix shares recalculated against the current base scenario.
- **Experiments:** persistent experiment hypotheses, owners, metrics, lifecycle status, filters, and manually entered outcome notes.
- **Tasks:** persistent task ownership, priority, due date, status, and filters.
- **Growth Copilot:** Gemini-backed analysis of current workbook metrics, planning inputs, tasks, and experiment records. It receives the approved budget plan separately from editable assumptions; strategy shares refer only to acquisition attendees, and no canonical prioritisation scores are defined. If no Gemini key is configured, it clearly identifies and uses local analytics.
- **Data & Sources:** v4 source figures, metric definitions, planning inputs, and source limitations.

## Data integrity

Workbook facts and derived calculations live in `src/lib/campusfest-data.ts`, separately from route UI. The source values are grouped in the typed `GrowthDataset`; `ACTIVE_GROWTH_DATASET` currently points to the default CampusFest v4 instance, and calculation/context builders accept a dataset explicitly. Workbook upload and replacement are not implemented. The historical baseline is 3,625 identified external people, 2,800 registrations, 2,500 confirmed registrations, 1,925 registered verified attendees, 125 verified walk-ins, and 2,050 unique verified attendees. Acquisition yield is registered verified attendees divided by identified external people; walk-ins are excluded.

Channel totals are reported separately from the funnel. The channel rows sum to 3,500 identified people, 125 below the funnel total; the repository does not include an explanation for this difference, so the app does not allocate the missing count. First-touch attribution and CAC are not presented as causal incrementality. Targets, budget, recovery, and strategy mix are planning assumptions, not historical outcomes.

The Copilot receives the approved acquisition and attendance-recovery allocations separately from the initial execution budget, contingency, conditional scale-up reserve, and total ceiling. The conditional reserve is not upfront execution funding. Strategy channel-mix shares describe incremental acquisition attendees, not budget percentages; no canonical channel prioritisation scores are present.

Planning assumptions, tasks, experiments, and strategy mix persist in this browser's local storage. They are not synchronized to a server. Experiment outcomes remain blank unless entered by a user. The repository does not include the underlying attendee-level dataset or workbook file, so the UI does not claim to validate or re-import source rows.

## Development

```sh
npm install
npm run dev
```

### Gemini configuration

The development command runs Vite's Node.js server. Put `GEMINI_API_KEY=...` in the
root `.dev.vars` file; it is gitignored and loaded into the development server process
by `vite.config.ts` for server use. Restart `npm run dev` after changing the file.
`src/server.ts` sends the key to Google in a server-side request header; it is not
injected into client-side code.

Production builds use Nitro's Cloudflare Worker runtime. Configure `GEMINI_API_KEY`
as a secret in the Lovable project's Secrets settings so it is available as a Worker
environment binding. If deploying the generated Worker independently, set the same
binding with the deployment platform's secret management (for Wrangler:
`wrangler secret put GEMINI_API_KEY`). Redeploy after setting or changing a secret.
The app reports Gemini connected only after a successful Gemini response; otherwise
the status reports fallback active when no key is configured, or provider error
when a configured request fails.

Run the checks with:

```sh
npm test
npx tsc --noEmit
npm run build
npm run lint
```
