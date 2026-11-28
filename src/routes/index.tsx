import { createFileRoute } from "@tanstack/react-router";
import {
  ArrowDownRight,
  ArrowRight,
  BarChart3,
  Check,
  ChevronDown,
  CircleHelp,
  Compass,
  Database,
  FileSpreadsheet,
  Gauge,
  Handshake,
  Layers3,
  Menu,
  Megaphone,
  Search,
  ShieldAlert,
  Sparkles,
  Target,
  Users,
  Wallet,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { Button } from "@/components/ui/button";
import {
  DataSourcesPage,
  ExperimentsPage,
  GrowthCopilotPage,
  StrategyPage,
  TasksPage,
} from "@/components/growth-operations";
import { usePersistentState } from "@/hooks/use-persistent-state";
import {
  ACTIVE_GROWTH_DATASET,
  calculateBudgetTotal,
  calculateFirstTouchCac,
  calculateScenario,
  formatReportingDate,
  getChannelTotals,
  getFunnelConversionRates,
  getHistoricalMetrics,
  DEFAULT_CHANNEL_MIX,
  DEFAULT_ASSUMPTIONS,
  type ChannelPerformance,
  type GrowthDataset,
  type GrowthExperiment,
  type GrowthTask,
  type PlanningAssumptions,
} from "@/lib/campusfest-data";

type Page =
  | "Command Center"
  | "Funnel Analytics"
  | "Campaigns"
  | "Budget & Scenarios"
  | "Strategy"
  | "Experiments"
  | "Tasks"
  | "Growth Copilot"
  | "Data & Sources";
type ChannelMetric = ChannelPerformance;
type CampaignSort = "attendees" | "spend" | "cac";

const activeNavigation: { label: Page; icon: typeof Gauge }[] = [
  { label: "Command Center", icon: Gauge },
  { label: "Funnel Analytics", icon: BarChart3 },
  { label: "Campaigns", icon: Megaphone },
  { label: "Budget & Scenarios", icon: Wallet },
];

const deferredNavigation: { label: Page; icon: typeof Gauge }[] = [
  { label: "Strategy", icon: Compass },
  { label: "Experiments", icon: Layers3 },
  { label: "Tasks", icon: Check },
  { label: "Growth Copilot", icon: Sparkles },
  { label: "Data & Sources", icon: Database },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPlanningAssumptions(value: unknown): value is PlanningAssumptions {
  if (!isRecord(value)) return false;
  return [
    "baseTarget",
    "stretchTarget",
    "yieldPercent",
    "baseRecovery",
    "stretchRecovery",
    "prospectCeiling",
    "marketingBudgetCeiling",
    "initialExecutionBudget",
    "contingencyBudget",
    "conditionalReserve",
  ].every((key) => typeof value[key] === "number" && Number.isFinite(value[key]));
}

function isGrowthTasks(value: unknown): value is GrowthTask[] {
  return (
    Array.isArray(value) &&
    value.every(
      (task) =>
        isRecord(task) &&
        typeof task["id"] === "string" &&
        typeof task["title"] === "string" &&
        typeof task["owner"] === "string" &&
        (task["priority"] === "Low" ||
          task["priority"] === "Medium" ||
          task["priority"] === "High") &&
        (task["status"] === "Todo" ||
          task["status"] === "In progress" ||
          task["status"] === "Done") &&
        typeof task["dueDate"] === "string",
    )
  );
}

function isGrowthExperiments(value: unknown): value is GrowthExperiment[] {
  const statuses: readonly string[] = ["Idea", "Planned", "Running", "Complete", "Paused"];
  return (
    Array.isArray(value) &&
    value.every(
      (experiment) =>
        isRecord(experiment) &&
        typeof experiment["id"] === "string" &&
        typeof experiment["name"] === "string" &&
        typeof experiment["hypothesis"] === "string" &&
        typeof experiment["metric"] === "string" &&
        typeof experiment["owner"] === "string" &&
        typeof experiment["outcome"] === "string" &&
        typeof experiment["status"] === "string" &&
        statuses.includes(experiment["status"]),
    )
  );
}

function isChannelMix(value: unknown): value is { name: string; share: number }[] {
  return (
    Array.isArray(value) &&
    value.every(
      (channel) =>
        isRecord(channel) &&
        typeof channel["name"] === "string" &&
        typeof channel["share"] === "number" &&
        Number.isFinite(channel["share"]),
    )
  );
}

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CampusFest Growth OS | Growth Command Center" },
      {
        name: "description",
        content: `Review ${ACTIVE_GROWTH_DATASET.metadata.eventName} historical attendee growth, channel performance, funnel conversion and editable budget scenarios.`,
      },
      { property: "og:title", content: "CampusFest Growth OS | Growth Command Center" },
      {
        property: "og:description",
        content:
          "A source-grounded view of CampusFest historical attendance, acquisition channels and growth planning scenarios.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const dataset = ACTIVE_GROWTH_DATASET;
  const [page, setPage] = useState<Page>("Command Center");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [campaignSearch, setCampaignSearch] = useState("");
  const [campaignSort, setCampaignSort] = useState<CampaignSort>("attendees");
  const {
    value: assumptions,
    setValue: setAssumptions,
    error: assumptionsError,
  } = usePersistentState(
    "campusfest-assumptions",
    { ...DEFAULT_ASSUMPTIONS },
    isPlanningAssumptions,
  );
  const {
    value: tasks,
    setValue: setTasks,
    error: tasksError,
  } = usePersistentState<GrowthTask[]>("campusfest-tasks", [], isGrowthTasks);
  const {
    value: experiments,
    setValue: setExperiments,
    error: experimentsError,
  } = usePersistentState<GrowthExperiment[]>("campusfest-experiments", [], isGrowthExperiments);
  const {
    value: channelMix,
    setValue: setChannelMix,
    error: channelMixError,
  } = usePersistentState<{ name: string; share: number }[]>(
    "campusfest-channel-mix",
    DEFAULT_CHANNEL_MIX.map((channel) => ({ ...channel })),
    isChannelMix,
  );
  const storageErrors = [assumptionsError, tasksError, experimentsError, channelMixError].filter(
    (error): error is string => error !== null,
  );

  const filteredChannels = useMemo(() => {
    const query = campaignSearch.trim().toLowerCase();
    const filtered = dataset.channels.filter((campaign) =>
      campaign.channel.toLowerCase().includes(query),
    );
    return filtered.sort((left, right) => {
      if (campaignSort === "spend") return right.spend - left.spend;
      if (campaignSort === "cac") {
        return (
          (calculateFirstTouchCac(left.spend, left.attendees) ?? Number.POSITIVE_INFINITY) -
          (calculateFirstTouchCac(right.spend, right.attendees) ?? Number.POSITIVE_INFINITY)
        );
      }
      return right.attendees - left.attendees;
    });
  }, [campaignSearch, campaignSort, dataset]);

  const choosePage = (nextPage: Page) => {
    setPage(nextPage);
    setMobileNavOpen(false);
  };

  const updateAssumption = (key: keyof PlanningAssumptions, value: number) => {
    setAssumptions((current) => ({
      ...current,
      [key]: key === "yieldPercent" ? Math.max(0.01, value) : Math.round(Math.max(0, value)),
    }));
  };

  const updateChannelMix = (name: string, share: number) => {
    setChannelMix((current) =>
      current.map((channel) =>
        channel.name === name ? { ...channel, share: Math.round(Math.max(0, share)) } : channel,
      ),
    );
  };

  return (
    <div className="min-h-screen bg-background text-foreground lg:flex">
      {mobileNavOpen && (
        <button
          className="fixed inset-0 z-40 bg-background/80 backdrop-blur-sm lg:hidden"
          aria-label="Close navigation"
          onClick={() => setMobileNavOpen(false)}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[min(19rem,86vw)] flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground transition-transform duration-200 lg:sticky lg:top-0 lg:z-20 lg:h-screen lg:w-64 lg:translate-x-0 ${mobileNavOpen ? "translate-x-0" : "-translate-x-full"}`}
      >
        <div className="flex items-center justify-between border-b border-sidebar-border px-5 py-5">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-brand-teal text-primary-foreground">
              <Gauge className="size-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-sidebar-foreground">CampusFest</p>
              <p className="text-xs text-muted-foreground">Growth OS</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="text-sidebar-foreground lg:hidden"
            aria-label="Close navigation"
            onClick={() => setMobileNavOpen(false)}
          >
            <X />
          </Button>
        </div>

        <div className="px-4 pb-2 pt-5">
          <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Workspace
          </p>
        </div>
        <nav className="flex-1 space-y-1 overflow-y-auto px-3" aria-label="Main navigation">
          {activeNavigation.map(({ label, icon: Icon }) => {
            const selected = page === label;
            return (
              <Button
                key={label}
                type="button"
                variant="ghost"
                aria-current={selected ? "page" : undefined}
                onClick={() => choosePage(label)}
                className={`h-10 w-full justify-start gap-3 rounded-md px-3 text-sm ${selected ? "bg-sidebar-accent text-sidebar-accent-foreground" : "text-sidebar-foreground hover:bg-sidebar-accent/70"}`}
              >
                <Icon
                  className={`size-4 ${selected ? "text-brand-teal" : "text-muted-foreground"}`}
                />
                <span>{label}</span>
                {selected && <span className="ml-auto size-1.5 rounded-full bg-brand-teal" />}
              </Button>
            );
          })}
          <div className="px-3 pb-1 pt-5 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
            Growth operations
          </div>
          {deferredNavigation.map(({ label, icon: Icon }) => {
            const selected = page === label;

            return (
              <Button
                key={label}
                type="button"
                variant="ghost"
                aria-current={selected ? "page" : undefined}
                onClick={() => choosePage(label)}
                className={`h-10 w-full justify-start gap-3 rounded-md px-3 text-sm ${
                  selected
                    ? "bg-sidebar-accent text-sidebar-accent-foreground"
                    : "text-sidebar-foreground hover:bg-sidebar-accent/70"
                }`}
              >
                <Icon
                  className={`size-4 ${selected ? "text-brand-teal" : "text-muted-foreground"}`}
                />
                <span className="min-w-0 flex-1 truncate">{label}</span>
                {selected && <span className="ml-auto size-1.5 rounded-full bg-brand-teal" />}
              </Button>
            );
          })}
        </nav>

        <div className="m-3 rounded-md border border-sidebar-border bg-sidebar-accent/55 p-3">
          <div className="flex items-center gap-2 text-xs font-medium text-sidebar-foreground">
            <ShieldAlert className="size-3.5 text-brand-teal" />
            Historical workspace
          </div>
          <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
            Read-only source facts. Planning inputs and operational records persist locally.
          </p>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="lg:hidden"
              aria-label="Open navigation"
              onClick={() => setMobileNavOpen(true)}
            >
              <Menu />
            </Button>
            <div className="hidden items-center gap-2 text-xs text-muted-foreground sm:flex">
              <span>{dataset.metadata.eventName}</span>
              <span className="text-border">/</span>
              <span className="text-foreground">{page}</span>
            </div>
            <div className="text-sm font-semibold sm:hidden">{page}</div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground sm:inline-flex">
              <span className="size-1.5 rounded-full bg-brand-teal" />
              Snapshot · {formatReportingDate(dataset)}
            </span>
            <span className="grid size-8 place-items-center rounded-full border border-border bg-card text-xs font-semibold text-brand-teal">
              RP
            </span>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
          {storageErrors.length > 0 && (
            <div
              role="alert"
              className="mb-4 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-xs leading-relaxed text-foreground"
            >
              <p className="font-semibold">Browser storage needs attention</p>
              <ul className="mt-1 list-inside list-disc">
                {storageErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}
          {page === "Command Center" && (
            <CommandCenter dataset={dataset} assumptions={assumptions} onNavigate={choosePage} />
          )}
          {page === "Funnel Analytics" && <FunnelAnalytics dataset={dataset} />}
          {page === "Campaigns" && (
            <Campaigns
              dataset={dataset}
              search={campaignSearch}
              onSearchChange={setCampaignSearch}
              campaigns={filteredChannels}
              sort={campaignSort}
              onSortChange={setCampaignSort}
            />
          )}
          {page === "Budget & Scenarios" && (
            <BudgetScenarios
              dataset={dataset}
              assumptions={assumptions}
              onAssumptionChange={updateAssumption}
              onReset={() => setAssumptions({ ...DEFAULT_ASSUMPTIONS })}
            />
          )}
          {page === "Strategy" && (
            <StrategyPage
              dataset={dataset}
              assumptions={assumptions}
              channelMix={channelMix}
              onChannelMixChange={updateChannelMix}
            />
          )}
          {page === "Experiments" && (
            <ExperimentsPage
              experiments={experiments}
              onExperimentsChange={(update) => setExperiments(update)}
            />
          )}
          {page === "Tasks" && (
            <TasksPage tasks={tasks} onTasksChange={(update) => setTasks(update)} />
          )}
          {page === "Growth Copilot" && (
            <GrowthCopilotPage
              dataset={dataset}
              assumptions={assumptions}
              tasks={tasks}
              experiments={experiments}
              channelMix={channelMix}
              onTasksChange={(update) => setTasks(update)}
            />
          )}
          {page === "Data & Sources" && (
            <DataSourcesPage dataset={dataset} assumptions={assumptions} />
          )}
        </main>
      </div>
    </div>
  );
}

function PageHeading({
  eyebrow,
  title,
  description,
  sourceLabel,
}: {
  eyebrow: string;
  title: string;
  description: string;
  sourceLabel: string;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.13em] text-brand-teal">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-normal text-foreground sm:text-3xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand-teal/25 bg-brand-teal/10 px-3 py-1.5 text-xs font-medium text-brand-teal">
        <FileSpreadsheet className="size-3.5" />
        Source: {sourceLabel}
      </span>
    </div>
  );
}

function Classification({ children, planning = false }: { children: string; planning?: boolean }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-semibold uppercase tracking-wide ${planning ? "bg-brand-indigo/15 text-indigo-tint" : "bg-brand-teal/10 text-brand-teal"}`}
    >
      <span className={`size-1.5 rounded-full ${planning ? "bg-brand-indigo" : "bg-brand-teal"}`} />
      {children}
    </span>
  );
}

function MetricCard({
  label,
  value,
  detail,
  classification,
  planning,
  icon: Icon,
}: {
  label: string;
  value: string;
  detail: string;
  classification: string;
  planning?: boolean;
  icon: typeof Users;
}) {
  return (
    <section className="min-w-0 rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-medium text-muted-foreground">{label}</p>
        <Icon className={`size-4 shrink-0 ${planning ? "text-brand-indigo" : "text-brand-teal"}`} />
      </div>
      <p className="mt-3 break-words text-2xl font-semibold tabular-nums tracking-normal text-foreground sm:text-3xl">
        {value}
      </p>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs text-muted-foreground">{detail}</span>
        <Classification planning={planning ?? false}>{classification}</Classification>
      </div>
    </section>
  );
}

function PanelHeading({
  title,
  subtitle,
  trailing,
}: {
  title: string;
  subtitle?: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {subtitle && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{subtitle}</p>
        )}
      </div>
      {trailing}
    </div>
  );
}

function CommandCenter({
  dataset,
  assumptions,
  onNavigate,
}: {
  dataset: GrowthDataset;
  assumptions: PlanningAssumptions;
  onNavigate: (page: Page) => void;
}) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const channelPerformance = dataset.channels;
  const baseGap = assumptions.baseTarget - historicalMetrics.totalVerifiedAttendance;
  const stretchGap = assumptions.stretchTarget - historicalMetrics.totalVerifiedAttendance;
  const baseScenario = calculateScenario({
    dataset,
    target: assumptions.baseTarget,
    recoveryTarget: assumptions.baseRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const bestCac = [...channelPerformance].sort(
    (left, right) =>
      (calculateFirstTouchCac(left.spend, left.attendees) ?? 0) -
      (calculateFirstTouchCac(right.spend, right.attendees) ?? 0),
  )[0];
  const showRateLoss =
    historicalMetrics.confirmedRegistrations - historicalMetrics.registeredVerifiedAttendees;
  const budgetTotal = calculateBudgetTotal(assumptions);
  const channelMax = Math.max(...channelPerformance.map((channel) => channel.attendees));

  return (
    <>
      <PageHeading
        eyebrow="Growth overview"
        title="Command Center"
        description="A source-grounded view of historical attendee growth and the planning targets built on it."
        sourceLabel={dataset.metadata.sourceLabel}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Verified attendance"
          value={historicalMetrics.totalVerifiedAttendance.toLocaleString("en-IN")}
          detail="Unique external attendees"
          classification="Historical actual"
          icon={Users}
        />
        <MetricCard
          label="Base attendance target"
          value={assumptions.baseTarget.toLocaleString("en-IN")}
          detail={`${Math.abs(baseGap).toLocaleString("en-IN")} ${baseGap >= 0 ? "above" : "below"} historical attendance`}
          classification="Proposed"
          planning
          icon={Target}
        />

        <MetricCard
          label="Stretch attendance target"
          value={assumptions.stretchTarget.toLocaleString("en-IN")}
          detail={`${Math.abs(stretchGap).toLocaleString("en-IN")} ${stretchGap >= 0 ? "above" : "below"} historical attendance`}
          classification="Proposed"
          planning
          icon={Users}
        />
        <MetricCard
          label="Marketing budget ceiling"
          value={formatInr(assumptions.marketingBudgetCeiling)}
          detail="Proposed planning ceiling"
          classification="Planning assumption"
          planning
          icon={Wallet}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.35fr_0.9fr]">
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Attendance vs planning targets"
            subtitle="Historical unique attendance compared with proposed targets; targets are not actuals."
            trailing={<Classification planning>Planning targets</Classification>}
          />
          <div className="space-y-5">
            <div>
              <div className="mb-2 flex items-center justify-between gap-3 text-xs">
                <span className="font-medium text-foreground">Historical actual</span>
                <span className="tabular-nums text-muted-foreground">
                  {historicalMetrics.totalVerifiedAttendance.toLocaleString("en-IN")}
                </span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-brand-teal"
                  style={{
                    width: `${assumptions.stretchTarget > 0 ? Math.min(100, (historicalMetrics.totalVerifiedAttendance / assumptions.stretchTarget) * 100) : 0}%`,
                  }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-muted-foreground">
                {assumptions.stretchTarget > 0
                  ? `${((historicalMetrics.totalVerifiedAttendance / assumptions.stretchTarget) * 100).toFixed(1)}% of stretch target`
                  : "Set a stretch target above zero"}
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TargetProgress
                label="Base target"
                value={assumptions.baseTarget}
                percentage={
                  assumptions.baseTarget > 0
                    ? historicalMetrics.totalVerifiedAttendance / assumptions.baseTarget
                    : 0
                }
              />
              <TargetProgress
                label="Stretch target"
                value={assumptions.stretchTarget}
                percentage={
                  assumptions.stretchTarget > 0
                    ? historicalMetrics.totalVerifiedAttendance / assumptions.stretchTarget
                    : 0
                }
                stretch
              />
            </div>
          </div>
          <div className="mt-5 flex flex-wrap gap-2 border-t border-border pt-4">
            <span className="rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
              Base gap{" "}
              <strong className="ml-1 font-semibold text-foreground">
                {baseGap.toLocaleString("en-IN")}
              </strong>
            </span>
            <span className="rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
              Stretch gap{" "}
              <strong className="ml-1 font-semibold text-foreground">
                {stretchGap.toLocaleString("en-IN")}
              </strong>
            </span>
            <span className="rounded-md bg-muted px-2.5 py-1.5 text-xs text-muted-foreground">
              Acquisition yield{" "}
              <strong className="ml-1 font-semibold text-foreground">
                {assumptions.yieldPercent.toFixed(2)}%
              </strong>
            </span>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Budget allocation"
            subtitle="Proposed components against the marketing ceiling—not historical spend."
            trailing={<Classification planning>Planning</Classification>}
          />
          <div className="mb-4 flex items-end justify-between gap-3">
            <div>
              <p className="text-2xl font-semibold tabular-nums">
                {formatInr(assumptions.initialExecutionBudget)}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">Initial execution budget</p>
            </div>
            <p className="pb-1 text-sm font-semibold tabular-nums text-brand-teal">
              {assumptions.marketingBudgetCeiling > 0
                ? `${Math.round((budgetTotal / assumptions.marketingBudgetCeiling) * 100)}% allocated`
                : "Ceiling is zero"}
            </p>
          </div>
          <BudgetStackedBar
            initial={assumptions.initialExecutionBudget}
            contingency={assumptions.contingencyBudget}
            reserve={assumptions.conditionalReserve}
          />
          <div className="mt-4 space-y-3">
            <BudgetLegend
              label="Initial execution"
              amount={assumptions.initialExecutionBudget}
              tone="teal"
            />
            <BudgetLegend
              label="Contingency"
              amount={assumptions.contingencyBudget}
              tone="indigo"
            />
            <BudgetLegend
              label="Conditional reserve"
              amount={assumptions.conditionalReserve}
              tone="muted"
            />
          </div>
          <Button
            type="button"
            variant="ghost"
            className="mt-4 h-8 px-0 text-xs text-brand-teal hover:bg-transparent hover:text-brand-teal/80"
            onClick={() => onNavigate("Budget & Scenarios")}
          >
            Edit budget assumptions <ArrowRight className="size-3.5" />
          </Button>
        </section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1fr_1fr]">
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Historical acquisition funnel"
            subtitle="Registered-attendance acquisition yield excludes walk-ins."
            trailing={
              <Button
                type="button"
                variant="ghost"
                className="h-8 gap-1 px-2 text-xs text-brand-teal"
                onClick={() => onNavigate("Funnel Analytics")}
              >
                Full funnel <ArrowRight className="size-3.5" />
              </Button>
            }
          />
          <FunnelBars dataset={dataset} compact />
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
            <span className="text-xs text-muted-foreground">
              Verified walk-ins shown separately
            </span>
            <span className="text-sm font-semibold tabular-nums">
              +{getHistoricalMetrics(dataset).walkInVerifiedAttendees.toLocaleString("en-IN")}{" "}
              walk-ins
            </span>
          </div>
        </section>

        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Channel performance"
            subtitle="First-touch attributed registered attendees and historical net spend."
            trailing={<Classification>Historical actual</Classification>}
          />
          <div className="space-y-3">
            {[...channelPerformance]
              .sort((left, right) => right.attendees - left.attendees)
              .slice(0, 5)
              .map((channel) => (
                <div
                  key={channel.channel}
                  className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1.5"
                >
                  <div className="flex min-w-0 items-center justify-between gap-2 text-xs">
                    <span className="truncate font-medium text-foreground">{channel.channel}</span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      {channel.attendees.toLocaleString("en-IN")}
                    </span>
                  </div>
                  <span className="row-span-2 self-center text-xs tabular-nums text-muted-foreground">
                    ₹{(calculateFirstTouchCac(channel.spend, channel.attendees) ?? 0).toFixed(2)} /
                    attendee
                  </span>
                  <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand-teal"
                      style={{ width: `${(channel.attendees / channelMax) * 100}%` }}
                    />
                  </div>
                </div>
              ))}
          </div>
          <div className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
            CAC is first-touch attributed, not causal or guaranteed marginal cost.
          </div>
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Growth opportunities"
            subtitle={`Signals visible in the historical data from ${dataset.metadata.displayName}.`}
          />
          <div className="space-y-3">
            <InsightRow
              icon={ArrowDownRight}
              tone="positive"
              title={`Lowest attributed CAC: ${bestCac?.channel ?? "Not available"}`}
              detail={`${bestCac?.attendees ?? 0} registered verified attendees at ₹${(bestCac ? calculateFirstTouchCac(bestCac.spend, bestCac.attendees) : 0)?.toFixed(2)} each.`}
            />
            <InsightRow
              icon={Target}
              tone="positive"
              title="Base scenario is recalculated from your inputs"
              detail={`${baseScenario.acquisitionAttendeesRequired.toLocaleString("en-IN")} acquisition attendees and ${baseScenario.prospectsRequired?.toLocaleString("en-IN") ?? "unavailable"} prospects at ${assumptions.yieldPercent.toFixed(2)}% yield, plus a separate ${assumptions.baseRecovery.toLocaleString("en-IN")} recovery assumption.`}
            />
          </div>
        </section>
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <PanelHeading
            title="Risks & caveats"
            subtitle="Interpret these figures within the source definitions."
          />
          <div className="space-y-3">
            <InsightRow
              icon={ShieldAlert}
              tone="caution"
              title={`${showRateLoss.toLocaleString("en-IN")} confirmed registrants did not check in`}
              detail="Recovery is a planning assumption; impact requires a measured intervention and holdout."
            />
            <InsightRow
              icon={CircleHelp}
              tone="caution"
              title="Channel attribution is not incrementality"
              detail={`${dataset.dataQuality.attributionMethod} attribution; channel CAC does not prove causal lift.`}
            />
          </div>
        </section>
      </div>
    </>
  );
}

function TargetProgress({
  label,
  value,
  percentage,
  stretch,
}: {
  label: string;
  value: number;
  percentage: number;
  stretch?: boolean;
}) {
  return (
    <div className="rounded-md bg-muted/55 p-3">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium tabular-nums text-foreground">
          {value.toLocaleString("en-IN")}
        </span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-muted">
        <div
          className={`h-full rounded-full ${stretch ? "bg-brand-indigo" : "bg-brand-teal"}`}
          style={{ width: `${Math.min(100, percentage * 100)}%` }}
        />
      </div>
      <p className="mt-2 text-[11px] tabular-nums text-muted-foreground">
        {(percentage * 100).toFixed(1)}% reached
      </p>
    </div>
  );
}

function BudgetStackedBar({
  initial,
  contingency,
  reserve,
}: {
  initial: number;
  contingency: number;
  reserve: number;
}) {
  const total = initial + contingency + reserve;
  const parts = [
    { value: initial, color: "bg-brand-teal" },
    { value: contingency, color: "bg-brand-indigo" },
    { value: reserve, color: "bg-muted-foreground/50" },
  ];
  return (
    <div
      className="flex h-3 overflow-hidden rounded-full bg-muted"
      role="img"
      aria-label="Budget allocation: initial execution, contingency and conditional reserve"
    >
      {parts.map((part, index) => (
        <span
          key={index}
          className={`h-full ${part.color}`}
          style={{ width: `${total > 0 ? (part.value / total) * 100 : 0}%` }}
        />
      ))}
    </div>
  );
}

function BudgetLegend({
  label,
  amount,
  tone,
}: {
  label: string;
  amount: number;
  tone: "teal" | "indigo" | "muted";
}) {
  const dotClass =
    tone === "teal"
      ? "bg-brand-teal"
      : tone === "indigo"
        ? "bg-brand-indigo"
        : "bg-muted-foreground/50";
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="flex min-w-0 items-center gap-2 text-muted-foreground">
        <span className={`size-2 shrink-0 rounded-sm ${dotClass}`} />
        <span className="truncate">{label}</span>
      </span>
      <span className="shrink-0 font-medium tabular-nums text-foreground">
        ₹{amount.toLocaleString("en-IN")}
      </span>
    </div>
  );
}

function FunnelBars({ dataset, compact = false }: { dataset: GrowthDataset; compact?: boolean }) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const funnelConversionRates = getFunnelConversionRates(dataset);
  const stages = [
    {
      label: "Identified external people",
      value: historicalMetrics.identifiedExternalPeople,
      conversion: null,
      color: "bg-brand-indigo",
    },
    {
      label: "External registrations",
      value: historicalMetrics.registrations,
      conversion: funnelConversionRates.identifiedToRegistration,
      color: "bg-brand-indigo/85",
    },
    {
      label: "Confirmed registrations",
      value: historicalMetrics.confirmedRegistrations,
      conversion: funnelConversionRates.registrationToConfirmed,
      color: "bg-brand-teal/80",
    },
    {
      label: "Registered verified attendees",
      value: historicalMetrics.registeredVerifiedAttendees,
      conversion: funnelConversionRates.confirmedToAttendance,
      color: "bg-brand-teal",
    },
  ];

  return (
    <div className={compact ? "space-y-3" : "space-y-5"}>
      {stages.map((stage) => (
        <div key={stage.label}>
          <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-xs">
            <span className="font-medium text-foreground">{stage.label}</span>
            <span className="flex items-baseline gap-2 tabular-nums">
              <strong className="text-sm text-foreground">
                {stage.value.toLocaleString("en-IN")}
              </strong>
              {stage.conversion !== null && (
                <span className="text-[11px] text-muted-foreground">
                  {(stage.conversion * 100).toFixed(2)}% from prior
                </span>
              )}
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-muted">
            <div
              className={`h-full rounded-full ${stage.color}`}
              style={{
                width: `${(stage.value / historicalMetrics.identifiedExternalPeople) * 100}%`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

function InsightRow({
  icon: Icon,
  title,
  detail,
  tone,
}: {
  icon: typeof Target;
  title: string;
  detail: string;
  tone: "positive" | "caution";
}) {
  return (
    <div className="flex gap-3 rounded-md bg-muted/45 p-3">
      <div
        className={`mt-0.5 grid size-7 shrink-0 place-items-center rounded-md ${tone === "positive" ? "bg-brand-teal/10 text-brand-teal" : "bg-brand-indigo/15 text-indigo-tint"}`}
      >
        <Icon className="size-3.5" />
      </div>
      <div className="min-w-0">
        <p className="text-xs font-semibold leading-relaxed text-foreground">{title}</p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function FunnelAnalytics({ dataset }: { dataset: GrowthDataset }) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const funnelConversionRates = getFunnelConversionRates(dataset);
  return (
    <>
      <PageHeading
        eyebrow="Historical performance"
        title="Funnel Analytics"
        description={`${dataset.metadata.sourceName} ${dataset.metadata.reportingPeriod.description.toLowerCase()} external attendee funnel. Walk-ins are counted separately from registered acquisition.`}
        sourceLabel={dataset.metadata.sourceLabel}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <MetricCard
          label="Identified people"
          value={historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}
          detail="External people"
          classification="Historical actual"
          icon={Users}
        />
        <MetricCard
          label="Registrations"
          value={historicalMetrics.registrations.toLocaleString("en-IN")}
          detail="Distinct external people"
          classification="Historical actual"
          icon={FileSpreadsheet}
        />
        <MetricCard
          label="Confirmed"
          value={historicalMetrics.confirmedRegistrations.toLocaleString("en-IN")}
          detail="Latest eligible status"
          classification="Historical actual"
          icon={Check}
        />
        <MetricCard
          label="Registered attendees"
          value={historicalMetrics.registeredVerifiedAttendees.toLocaleString("en-IN")}
          detail="Admitted + verified"
          classification="Historical actual"
          icon={Target}
        />
      </div>

      <section className="mt-4 rounded-lg border border-border bg-card p-4 sm:p-6">
        <PanelHeading
          title="Historical registered-attendance funnel"
          subtitle="Each conversion rate is measured against the immediately preceding stage."
          trailing={<Classification>Historical actual</Classification>}
        />
        <FunnelBars dataset={dataset} />
        <div className="mt-6 grid gap-3 border-t border-border pt-5 sm:grid-cols-3">
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Identified → registration</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {(funnelConversionRates.identifiedToRegistration * 100).toFixed(2)}%
            </p>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Registration → confirmed</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {(funnelConversionRates.registrationToConfirmed * 100).toFixed(2)}%
            </p>
          </div>
          <div className="rounded-md bg-muted/50 p-3">
            <p className="text-xs text-muted-foreground">Confirmed → registered attendance</p>
            <p className="mt-1 text-lg font-semibold tabular-nums">
              {(funnelConversionRates.confirmedToAttendance * 100).toFixed(2)}%
            </p>
          </div>
        </div>
      </section>

      <section className="mt-4 rounded-lg border border-brand-teal/25 bg-brand-teal/5 p-4 sm:p-5">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-semibold">Walk-ins and total verified attendance</h2>
              <Classification>Historical actual</Classification>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              {historicalMetrics.walkInVerifiedAttendees} verified external walk-ins are excluded
              from the {(historicalMetrics.acquisitionYield * 100).toFixed(2)}% acquisition yield
              and added only to unique attendance.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Walk-ins</p>
              <p className="text-xl font-semibold tabular-nums">
                {historicalMetrics.walkInVerifiedAttendees.toLocaleString("en-IN")}
              </p>
            </div>
            <span className="text-muted-foreground">+</span>
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Registered</p>
              <p className="text-xl font-semibold tabular-nums">
                {historicalMetrics.registeredVerifiedAttendees.toLocaleString("en-IN")}
              </p>
            </div>
            <span className="text-muted-foreground">=</span>
            <div className="text-right">
              <p className="text-xs text-brand-teal">Unique total</p>
              <p className="text-2xl font-semibold tabular-nums text-brand-teal">
                {historicalMetrics.totalVerifiedAttendance.toLocaleString("en-IN")}
              </p>
            </div>
          </div>
        </div>
      </section>
      <p className="mt-4 text-[11px] leading-relaxed text-muted-foreground">
        Source snapshot: {formatReportingDate(dataset)}, end of day{" "}
        {dataset.metadata.reportingPeriod.timezone}. Attendance counts unique external people with
        an admitted and verified check-in.
      </p>
    </>
  );
}

function Campaigns({
  dataset,
  search,
  onSearchChange,
  campaigns,
  sort,
  onSortChange,
}: {
  dataset: GrowthDataset;
  search: string;
  onSearchChange: (value: string) => void;
  campaigns: readonly ChannelMetric[];
  sort: CampaignSort;
  onSortChange: (value: CampaignSort) => void;
}) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const channelTotals = getChannelTotals(dataset);
  const channelCountDifference =
    historicalMetrics.identifiedExternalPeople - channelTotals.identifiedPeople;
  const channelDifferenceDescription =
    channelCountDifference > 0
      ? `${channelCountDifference.toLocaleString("en-IN")} below`
      : channelCountDifference < 0
        ? `${Math.abs(channelCountDifference).toLocaleString("en-IN")} above`
        : "equal to";
  const {
    identifiedPeople: totalPeople,
    spend: totalSpend,
    attendees: totalAttendees,
  } = channelTotals;

  return (
    <>
      <PageHeading
        eyebrow="Channel attribution"
        title="Campaigns"
        description={`Historical first-touch channel performance from ${dataset.metadata.displayName}. Current campaign status was not provided in the source.`}
        sourceLabel={dataset.metadata.sourceLabel}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard
          label="Attributed people"
          value={totalPeople.toLocaleString("en-IN")}
          detail="Sum of channel identified people"
          classification="Historical actual"
          icon={Users}
        />
        <MetricCard
          label="Net attributed spend"
          value={`₹${totalSpend.toLocaleString("en-IN")}`}
          detail={`Posted net spend in ${dataset.metadata.displayName}`}
          classification="Historical actual"
          icon={Wallet}
        />
        <MetricCard
          label="Registered attendance"
          value={totalAttendees.toLocaleString("en-IN")}
          detail="Walk-ins excluded from channels"
          classification="Historical actual"
          icon={Target}
        />
      </div>

      <section className="mt-4 rounded-lg border border-border bg-card p-4 sm:p-5">
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold">Channel performance</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-muted-foreground">
              “Attributed people” are identified external people. CAC is historical net spend
              divided by registered verified attendees.
            </p>
          </div>
          <div className="grid w-full gap-2 sm:max-w-lg sm:grid-cols-[minmax(0,1fr)_10rem]">
            <label className="relative block min-w-0">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                aria-label="Search channels"
                value={search}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder="Search channels"
                className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
            </label>
            <label>
              <span className="sr-only">Sort channels</span>
              <select
                aria-label="Sort channels"
                value={sort}
                onChange={(event) => {
                  if (
                    event.target.value === "attendees" ||
                    event.target.value === "spend" ||
                    event.target.value === "cac"
                  ) {
                    onSortChange(event.target.value);
                  }
                }}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option value="attendees">Sort: attendees</option>
                <option value="spend">Sort: spend</option>
                <option value="cac">Sort: CAC, lowest</option>
              </select>
            </label>
          </div>
        </div>

        <div className="mb-5 rounded-md border border-border bg-background/40 p-3">
          <p className="mb-2 text-xs font-medium text-muted-foreground">
            Attributed registered attendees by channel
          </p>
          <div
            className="h-64 min-w-0"
            role="img"
            aria-label="Bar chart of historical registered attendees attributed to each channel"
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={[...campaigns]}
                layout="vertical"
                margin={{ left: 4, right: 20, top: 4, bottom: 4 }}
              >
                <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="channel"
                  width={132}
                  tick={{ fill: "var(--muted-foreground)", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    background: "var(--card)",
                    borderColor: "var(--border)",
                    color: "var(--foreground)",
                  }}
                  formatter={(value) => [
                    `${Number(value).toLocaleString("en-IN")} attendees`,
                    "First-touch",
                  ]}
                />
                <Bar dataKey="attendees" fill="var(--brand-teal)" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="overflow-x-auto rounded-md border border-border">
          <table className="w-full min-w-[850px] border-collapse text-left text-sm">
            <thead className="bg-muted/60 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3 text-right">Attributed people</th>
                <th className="px-4 py-3 text-right">Spend</th>
                <th className="px-4 py-3 text-right">Attributed attendance</th>
                <th className="px-4 py-3 text-right">First-touch CAC</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody>
              {campaigns.map((campaign) => (
                <tr key={campaign.channel} className="border-t border-border/80">
                  <td className="whitespace-nowrap px-4 py-3.5 font-medium text-foreground">
                    {campaign.channel}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {campaign.identifiedPeople.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    ₹{campaign.spend.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3.5 text-right tabular-nums">
                    {campaign.attendees.toLocaleString("en-IN")}
                  </td>
                  <td className="px-4 py-3.5 text-right font-medium tabular-nums text-brand-teal">
                    ₹{(calculateFirstTouchCac(campaign.spend, campaign.attendees) ?? 0).toFixed(2)}
                  </td>
                  <td className="px-4 py-3.5">
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground">
                      <span className="size-1.5 rounded-full bg-muted-foreground/60" />
                      Not supplied
                    </span>
                  </td>
                </tr>
              ))}
              {campaigns.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-sm text-muted-foreground">
                    No channels match “{search}”.
                  </td>
                </tr>
              )}
            </tbody>
            <tfoot className="border-t border-border bg-muted/40 text-xs font-semibold text-foreground">
              <tr>
                <td className="px-4 py-3">Workbook total</td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {totalPeople.toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  ₹{totalSpend.toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  {totalAttendees.toLocaleString("en-IN")}
                </td>
                <td className="px-4 py-3 text-right tabular-nums">
                  ₹{(totalSpend / totalAttendees).toFixed(2)}
                </td>
                <td className="px-4 py-3 text-muted-foreground">Historical only</td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="mt-4 flex items-start gap-2 rounded-md border border-brand-indigo/20 bg-brand-indigo/10 p-3 text-xs leading-relaxed text-muted-foreground">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-indigo-tint" />
          <p>
            {dataset.dataQuality.attributionMethod} attribution describes a source relationship, not
            causal incrementality. The{" "}
            {historicalMetrics.walkInVerifiedAttendees.toLocaleString("en-IN")} verified walk-ins
            are separate and are not assigned to a channel. Current campaign status is absent from
            the source, so it is intentionally shown as “Not supplied.” Channel-level identified
            people total {channelTotals.identifiedPeople.toLocaleString("en-IN")}, which is{" "}
            {channelDifferenceDescription} the funnel total of{" "}
            {historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}
            {channelCountDifference === 0
              ? "."
              : "; the source package does not explain the difference."}
          </p>
        </div>
      </section>
    </>
  );
}

function BudgetScenarios({
  dataset,
  assumptions,
  onAssumptionChange,
  onReset,
}: {
  dataset: GrowthDataset;
  assumptions: PlanningAssumptions;
  onAssumptionChange: (key: keyof PlanningAssumptions, value: number) => void;
  onReset: () => void;
}) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const totalBudget = calculateBudgetTotal(assumptions);
  const budgetDelta = assumptions.marketingBudgetCeiling - totalBudget;
  const budgetUtilization =
    assumptions.marketingBudgetCeiling > 0 ? totalBudget / assumptions.marketingBudgetCeiling : 0;
  const baseScenario = calculateScenario({
    dataset,
    target: assumptions.baseTarget,
    recoveryTarget: assumptions.baseRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const stretchScenario = calculateScenario({
    dataset,
    target: assumptions.stretchTarget,
    recoveryTarget: assumptions.stretchRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });

  return (
    <>
      <PageHeading
        eyebrow="Editable planning model"
        title="Budget & Scenarios"
        description="Adjust planning inputs to recalculate prospect requirements, scenario headroom and proposed budget allocation. Historical source facts remain fixed."
        sourceLabel={dataset.metadata.sourceLabel}
      />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <MetricCard
          label="Initial execution"
          value={formatInr(assumptions.initialExecutionBudget)}
          detail="Bottom-up estimate; quotes pending"
          classification="Planning"
          planning
          icon={Megaphone}
        />
        <MetricCard
          label="Contingency"
          value={formatInr(assumptions.contingencyBudget)}
          detail="Proposed reserve"
          classification="Planning"
          planning
          icon={ShieldAlert}
        />
        <MetricCard
          label="Conditional reserve"
          value={formatInr(assumptions.conditionalReserve)}
          detail="Released after performance review"
          classification="Planning"
          planning
          icon={Handshake}
        />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[0.92fr_1.08fr]">
        <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
          <div className="mb-5 flex items-start justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">Planning assumptions</h2>
              <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                Changes apply immediately and persist in this browser.
              </p>
            </div>
            <Button type="button" variant="outline" size="sm" onClick={onReset}>
              Reset
            </Button>
          </div>

          <div className="space-y-5">
            <div>
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Budget · INR
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                  label="Marketing ceiling"
                  value={assumptions.marketingBudgetCeiling}
                  onChange={(value) => onAssumptionChange("marketingBudgetCeiling", value)}
                  step={5_000}
                />
                <NumberField
                  label="Initial execution"
                  value={assumptions.initialExecutionBudget}
                  onChange={(value) => onAssumptionChange("initialExecutionBudget", value)}
                  step={5_000}
                />
                <NumberField
                  label="Contingency"
                  value={assumptions.contingencyBudget}
                  onChange={(value) => onAssumptionChange("contingencyBudget", value)}
                  step={1_000}
                />
                <NumberField
                  label="Conditional reserve"
                  value={assumptions.conditionalReserve}
                  onChange={(value) => onAssumptionChange("conditionalReserve", value)}
                  step={5_000}
                />
              </div>
            </div>
            <div className="border-t border-border pt-4">
              <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Attendance planning
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <NumberField
                  label="Base target"
                  value={assumptions.baseTarget}
                  onChange={(value) => onAssumptionChange("baseTarget", value)}
                />
                <NumberField
                  label="Stretch target"
                  value={assumptions.stretchTarget}
                  onChange={(value) => onAssumptionChange("stretchTarget", value)}
                />
                <NumberField
                  label="Base recovery assumption"
                  value={assumptions.baseRecovery}
                  onChange={(value) => onAssumptionChange("baseRecovery", value)}
                />
                <NumberField
                  label="Stretch recovery assumption"
                  value={assumptions.stretchRecovery}
                  onChange={(value) => onAssumptionChange("stretchRecovery", value)}
                />
                <NumberField
                  label="Acquisition yield (%)"
                  value={assumptions.yieldPercent}
                  onChange={(value) => onAssumptionChange("yieldPercent", Math.max(0.01, value))}
                  step={0.1}
                  min={0.01}
                />
                <NumberField
                  label="Prospect ceiling"
                  value={assumptions.prospectCeiling}
                  onChange={(value) => onAssumptionChange("prospectCeiling", value)}
                />
              </div>
              <p className="mt-3 text-[11px] leading-relaxed text-muted-foreground">
                Fixed historical baseline:{" "}
                {historicalMetrics.totalVerifiedAttendance.toLocaleString("en-IN")} unique verified
                attendees and {historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}{" "}
                identified external people. Yield defaults to{" "}
                {historicalMetrics.registeredVerifiedAttendees.toLocaleString("en-IN")} registered
                attendees ÷ {historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}{" "}
                identified people.
              </p>
            </div>
          </div>
        </section>

        <div className="space-y-4">
          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <PanelHeading
              title="Budget ceiling"
              subtitle="Proposed allocation compared with the editable planning ceiling."
              trailing={<Classification planning>Planning assumption</Classification>}
            />
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-2xl font-semibold tabular-nums">{formatInr(totalBudget)}</p>
                <p className="mt-1 text-xs text-muted-foreground">Sum of proposed components</p>
              </div>
              <div className="text-right">
                <p className="text-xs text-muted-foreground">Ceiling</p>
                <p className="text-lg font-semibold tabular-nums">
                  {formatInr(assumptions.marketingBudgetCeiling)}
                </p>
              </div>
            </div>
            <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-muted">
              <div
                className={`h-full rounded-full ${budgetDelta < 0 ? "bg-destructive" : "bg-brand-teal"}`}
                style={{ width: `${Math.min(100, Math.max(0, budgetUtilization * 100))}%` }}
              />
            </div>
            <p
              className={`mt-2 text-xs ${budgetDelta < 0 ? "text-destructive" : "text-muted-foreground"}`}
            >
              {budgetDelta >= 0
                ? `${formatInr(budgetDelta)} remains unallocated · ${Math.round(budgetUtilization * 100)}% of ceiling allocated`
                : `${formatInr(Math.abs(budgetDelta))} above the proposed ceiling`}
            </p>
            <div className="mt-4 space-y-2 border-t border-border pt-4">
              <BudgetLegend
                label="Initial execution"
                amount={assumptions.initialExecutionBudget}
                tone="teal"
              />
              <BudgetLegend
                label="Contingency"
                amount={assumptions.contingencyBudget}
                tone="indigo"
              />
              <BudgetLegend
                label="Conditional reserve"
                amount={assumptions.conditionalReserve}
                tone="muted"
              />
            </div>
          </section>

          <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
            <PanelHeading
              title="Attendance scenarios"
              subtitle="Forecast math uses the historical acquisition yield and keeps recovery separate from acquisition."
              trailing={<Classification planning>Forecast model</Classification>}
            />
            <div className="overflow-x-auto">
              <table className="w-full min-w-[530px] border-collapse text-left text-xs">
                <thead className="text-[10px] font-semibold uppercase tracking-wide text-muted-foreground">
                  <tr>
                    <th className="pb-3 pr-3">Scenario</th>
                    <th className="pb-3 pr-3 text-right">Target</th>
                    <th className="pb-3 pr-3 text-right">Acquisition</th>
                    <th className="pb-3 pr-3 text-right">Prospects</th>
                    <th className="pb-3 text-right">Headroom</th>
                  </tr>
                </thead>
                <tbody>
                  <ScenarioRow
                    label="Base"
                    target={assumptions.baseTarget}
                    recovery={assumptions.baseRecovery}
                    scenario={baseScenario}
                  />
                  <ScenarioRow
                    label="Stretch"
                    target={assumptions.stretchTarget}
                    recovery={assumptions.stretchRecovery}
                    scenario={stretchScenario}
                  />
                </tbody>
              </table>
            </div>
            <p className="mt-4 border-t border-border pt-3 text-[11px] leading-relaxed text-muted-foreground">
              Prospects required = acquisition attendees ÷ yield, rounded up. Projected identified
              total starts from the historical{" "}
              {historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}; walk-in recovery
              does not increase prospect requirements.
            </p>
          </section>
        </div>
      </div>
      <div className="mt-4 flex items-start gap-2 rounded-md border border-brand-indigo/20 bg-brand-indigo/10 p-3 text-xs leading-relaxed text-muted-foreground">
        <CircleHelp className="mt-0.5 size-4 shrink-0 text-indigo-tint" />
        <p>
          All budget components, targets, recovery counts and yield inputs are proposed planning
          assumptions—not approved commitments or guaranteed forecasts. The workbook notes that
          vendor quotes are pending and recovery needs a measured holdout.
        </p>
      </div>
    </>
  );
}

function NumberField({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
  min?: number;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>
      <input
        type="number"
        min={min}
        step={step}
        value={Number.isInteger(value) ? value : Number(value.toFixed(2))}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
}

function ScenarioRow({
  label,
  target,
  recovery,
  scenario,
}: {
  label: string;
  target: number;
  recovery: number;
  scenario: ReturnType<typeof calculateScenario>;
}) {
  const headroom = scenario.prospectHeadroom;
  return (
    <tr className="border-t border-border/80">
      <td className="py-3 pr-3">
        <span className="font-semibold text-foreground">{label}</span>
        <span className="mt-1 block text-[10px] text-muted-foreground">+{recovery} recovery</span>
      </td>
      <td className="py-3 pr-3 text-right tabular-nums">{target.toLocaleString("en-IN")}</td>
      <td className="py-3 pr-3 text-right tabular-nums">
        {scenario.acquisitionAttendeesRequired.toLocaleString("en-IN")}
      </td>
      <td className="py-3 pr-3 text-right tabular-nums">
        {scenario.prospectsRequired?.toLocaleString("en-IN") ?? "—"}
      </td>
      <td
        className={`py-3 text-right font-semibold tabular-nums ${headroom !== null && headroom < 0 ? "text-destructive" : "text-brand-teal"}`}
      >
        {headroom?.toLocaleString("en-IN") ?? "—"}
      </td>
    </tr>
  );
}

function formatInr(value: number) {
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}
