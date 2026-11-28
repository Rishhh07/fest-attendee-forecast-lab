import {
  ArrowUpRight,
  CheckCircle2,
  Circle,
  Download,
  FlaskConical,
  Lightbulb,
  MessageCircle,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  formatGrowthAnalysisMessage,
  formatProviderStatus,
  normalizeCurrencyLabels,
  type ConfiguredGrowthProvider,
  type GrowthProviderRequestHealth,
} from "@/lib/growth-ai";
import {
  calculateChannelMixPlan,
  calculateScenario,
  formatReportingDate,
  getChannelTotals,
  getHistoricalMetrics,
  getUnassignedChannelIdentifiedPeople,
  getGrowthCopilotAnswer,
  type GrowthDataset,
  type ExperimentStatus,
  type GrowthExperiment,
  type GrowthTask,
  type PlanningAssumptions,
  type TaskPriority,
  type TaskStatus,
} from "@/lib/campusfest-data";

function PageHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow: string;
  title: string;
  description: string;
}) {
  return (
    <div className="mb-6 flex flex-col justify-between gap-4 sm:mb-8 sm:flex-row sm:items-end">
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.13em] text-brand-teal">
          {eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-semibold sm:text-3xl">{title}</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {description}
        </p>
      </div>
      <span className="inline-flex w-fit items-center gap-2 rounded-full border border-brand-teal/25 bg-brand-teal/10 px-3 py-1.5 text-xs font-medium text-brand-teal">
        <span className="size-1.5 rounded-full bg-brand-teal" />
        Planning workspace
      </span>
    </div>
  );
}

function Panel({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-border bg-card p-4 sm:p-5">
      <div className="mb-5">
        <h2 className="text-sm font-semibold">{title}</h2>
        {description && (
          <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{description}</p>
        )}
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  placeholder,
  min,
  max,
  step,
  required = false,
}: {
  label: string;
  value: string | number;
  onChange: (value: string) => void;
  type?: "text" | "number" | "date";
  placeholder?: string;
  min?: number;
  max?: number;
  step?: number;
  required?: boolean;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        min={min}
        max={max}
        step={step}
        required={required}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
      />
    </label>
  );
}

function SelectField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: readonly string[];
  onChange: (value: string) => void;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-1.5 block text-xs text-muted-foreground">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function formatNumber(value: number) {
  return value.toLocaleString("en-IN");
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="rounded-md border border-border bg-background/50 p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-2 text-xl font-semibold tabular-nums">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{note}</p>
    </div>
  );
}

export function StrategyPage({
  dataset,
  assumptions,
  channelMix,
  onChannelMixChange,
}: {
  dataset: GrowthDataset;
  assumptions: PlanningAssumptions;
  channelMix: { name: string; share: number }[];
  onChannelMixChange: (name: string, share: number) => void;
}) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const channelPerformance = dataset.channels;
  const scenario = calculateScenario({
    dataset,
    target: assumptions.baseTarget,
    recoveryTarget: assumptions.baseRecovery,
    yieldRate: assumptions.yieldPercent / 100,
    prospectCeiling: assumptions.prospectCeiling,
  });
  const allocation = calculateChannelMixPlan(scenario.acquisitionAttendeesRequired, channelMix);
  const mixTotal = channelMix.reduce((total, item) => total + item.share, 0);

  return (
    <>
      <PageHeading
        eyebrow="Growth operations"
        title="Strategy"
        description="A living acquisition plan tied to the editable base scenario. The allocation below is a planning choice, not historical attribution or proven lift."
      />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat
          label="Base attendance target"
          value={formatNumber(assumptions.baseTarget)}
          note={`${formatNumber(assumptions.baseTarget - historicalMetrics.totalVerifiedAttendance)} above historical actual`}
        />
        <Stat
          label="Acquisition attendees needed"
          value={formatNumber(scenario.acquisitionAttendeesRequired)}
          note={`Excludes ${formatNumber(assumptions.baseRecovery)} separate recovery assumption`}
        />
        <Stat
          label="Prospects at current yield"
          value={
            scenario.prospectsRequired === null
              ? "Unavailable"
              : formatNumber(scenario.prospectsRequired)
          }
          note={`${assumptions.yieldPercent.toFixed(2)}% editable acquisition yield`}
        />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel
          title="Illustrative acquisition mix"
          description="Adjust the planning shares. Allocated attendee counts recalculate from the current base scenario and are normalized to the total of entered shares."
        >
          <div className="space-y-4">
            {allocation.map((item) => (
              <div
                key={item.name}
                className="grid grid-cols-[minmax(0,1fr)_5.5rem] items-center gap-3"
              >
                <div className="min-w-0">
                  <div className="mb-1.5 flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-medium">{item.name}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {item.attendees} attendees · {item.normalizedShare.toFixed(1)}% normalized
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-brand-teal"
                      style={{ width: `${item.normalizedShare}%` }}
                    />
                  </div>
                </div>
                <label className="text-xs text-muted-foreground">
                  <span className="sr-only">{item.name} planning share percent</span>
                  <input
                    aria-label={`${item.name} planning share percent`}
                    type="number"
                    min={0}
                    max={100}
                    step={1}
                    value={channelMix.find((channel) => channel.name === item.name)?.share ?? 0}
                    onChange={(event) =>
                      onChannelMixChange(item.name, Math.max(0, Number(event.target.value) || 0))
                    }
                    className="h-9 w-full rounded-md border border-input bg-background px-2 text-right tabular-nums text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
              </div>
            ))}
          </div>
          <p
            className={`mt-4 border-t border-border pt-3 text-xs ${mixTotal === 100 ? "text-muted-foreground" : "text-brand-teal"}`}
          >
            Entered shares total {mixTotal}%. Allocations normalize automatically and always sum to{" "}
            {formatNumber(scenario.acquisitionAttendeesRequired)} attendees.
          </p>
        </Panel>
        <div className="space-y-4">
          <Panel
            title="Historical channel signals"
            description={`Historical ${dataset.dataQuality.attributionMethod} figures from ${dataset.metadata.displayName}; attribution is not causal evidence.`}
          >
            <div className="space-y-3">
              {[...channelPerformance]
                .sort((left, right) => left.spend / left.attendees - right.spend / right.attendees)
                .slice(0, 3)
                .map((channel) => (
                  <div
                    key={channel.channel}
                    className="flex items-center justify-between gap-3 rounded-md bg-muted/40 p-3"
                  >
                    <div>
                      <p className="text-xs font-medium">{channel.channel}</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        {channel.attendees} attributed attendees
                      </p>
                    </div>
                    <p className="shrink-0 text-sm font-semibold tabular-nums text-brand-teal">
                      ₹{(channel.spend / channel.attendees).toFixed(2)}
                      <span className="ml-1 text-[10px] font-normal text-muted-foreground">
                        /attendee
                      </span>
                    </p>
                  </div>
                ))}
            </div>
          </Panel>
          <Panel title="Planning guardrails">
            <ul className="space-y-3 text-xs leading-relaxed text-muted-foreground">
              <li className="flex gap-2">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                Test channel ideas with holdouts before describing attributed acquisition as
                incremental growth.
              </li>
              <li className="flex gap-2">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                Keep recovery separate from acquisition. Recovery must be measured and is not
                included in prospect requirements.
              </li>
              <li className="flex gap-2">
                <Lightbulb className="mt-0.5 size-4 shrink-0 text-brand-teal" />
                Use the historical baseline from {dataset.metadata.displayName}:{" "}
                {formatNumber(historicalMetrics.totalVerifiedAttendance)} unique verified attendees.
              </li>
            </ul>
          </Panel>
        </div>
      </div>
    </>
  );
}

const experimentStatuses: readonly ExperimentStatus[] = [
  "Idea",
  "Planned",
  "Running",
  "Complete",
  "Paused",
];

function isExperimentStatus(value: string): value is ExperimentStatus {
  return experimentStatuses.some((status) => status === value);
}

export function ExperimentsPage({
  experiments,
  onExperimentsChange,
}: {
  experiments: GrowthExperiment[];
  onExperimentsChange: (update: (current: GrowthExperiment[]) => GrowthExperiment[]) => void;
}) {
  const [filter, setFilter] = useState("All");
  const [name, setName] = useState("");
  const [hypothesis, setHypothesis] = useState("");
  const [metric, setMetric] = useState("");
  const [owner, setOwner] = useState("");
  const visibleExperiments =
    filter === "All"
      ? experiments
      : experiments.filter((experiment) => experiment.status === filter);

  const addExperiment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const experiment: GrowthExperiment = {
      id: crypto.randomUUID(),
      name: name.trim(),
      hypothesis: hypothesis.trim(),
      metric: metric.trim(),
      owner: owner.trim(),
      status: "Idea",
      outcome: "",
    };
    onExperimentsChange((current) => [experiment, ...current]);
    setName("");
    setHypothesis("");
    setMetric("");
    setOwner("");
  };

  return (
    <>
      <PageHeading
        eyebrow="Test and learn"
        title="Experiments"
        description="Capture hypotheses, owners, success metrics, status, and manually recorded outcomes. Results remain blank until your team records them."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat
          label="Total experiments"
          value={formatNumber(experiments.length)}
          note="Persisted in this browser"
        />
        <Stat
          label="In flight"
          value={formatNumber(experiments.filter((item) => item.status === "Running").length)}
          note="Marked running by your team"
        />
        <Stat
          label="Completed"
          value={formatNumber(experiments.filter((item) => item.status === "Complete").length)}
          note="No outcomes inferred"
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <Panel
          title="Create an experiment"
          description="New experiments start as ideas. No result or lift is prefilled."
        >
          <form onSubmit={addExperiment} className="space-y-3">
            <Field
              label="Experiment name"
              value={name}
              onChange={setName}
              placeholder="e.g. Registration reminder timing"
              required
            />
            <Field
              label="Hypothesis"
              value={hypothesis}
              onChange={setHypothesis}
              placeholder="What change do you expect, and why?"
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field
                label="Primary metric"
                value={metric}
                onChange={setMetric}
                placeholder="e.g. verified attendance rate"
                required
              />
              <Field label="Owner" value={owner} onChange={setOwner} placeholder="Owner name" />
            </div>
            <Button type="submit" className="w-full">
              <Plus className="size-4" />
              Add experiment
            </Button>
          </form>
        </Panel>
        <Panel
          title="Experiment register"
          description="Update lifecycle status and add outcome notes only after observing results."
        >
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {visibleExperiments.length} shown · {experiments.length} total
            </p>
            <label className="w-full sm:w-48">
              <span className="mb-1.5 block text-xs text-muted-foreground">Filter status</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option>All</option>
                {experimentStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="space-y-3">
            {visibleExperiments.map((experiment) => (
              <article
                key={experiment.id}
                className="rounded-md border border-border bg-background/40 p-4"
              >
                <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
                  <div className="min-w-0">
                    <h3 className="break-words text-sm font-semibold">{experiment.name}</h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {experiment.hypothesis}
                    </p>
                    <p className="mt-2 text-[11px] text-muted-foreground">
                      Primary metric: {experiment.metric || "Not set"} · Owner:{" "}
                      {experiment.owner || "Unassigned"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <select
                      aria-label={`${experiment.name} status`}
                      value={experiment.status}
                      onChange={(event) => {
                        const status = event.target.value;
                        if (!isExperimentStatus(status)) return;
                        onExperimentsChange((current) =>
                          current.map((item) =>
                            item.id === experiment.id ? { ...item, status } : item,
                          ),
                        );
                      }}
                      className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                    >
                      {experimentStatuses.map((status) => (
                        <option key={status}>{status}</option>
                      ))}
                    </select>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Delete ${experiment.name}`}
                      onClick={() =>
                        onExperimentsChange((current) =>
                          current.filter((item) => item.id !== experiment.id),
                        )
                      }
                    >
                      <Trash2 className="size-4 text-muted-foreground" />
                    </Button>
                  </div>
                </div>
                <label className="mt-3 block">
                  <span className="mb-1.5 block text-xs text-muted-foreground">
                    Observed outcome notes (manual entry; no automatic lift calculation)
                  </span>
                  <textarea
                    aria-label={`${experiment.name} outcome notes`}
                    value={experiment.outcome}
                    onChange={(event) =>
                      onExperimentsChange((current) =>
                        current.map((item) =>
                          item.id === experiment.id
                            ? { ...item, outcome: event.target.value }
                            : item,
                        ),
                      )
                    }
                    rows={2}
                    placeholder="Leave blank until results are observed"
                    className="w-full resize-y rounded-md border border-input bg-background px-3 py-2 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  />
                </label>
              </article>
            ))}
            {visibleExperiments.length === 0 && (
              <div className="rounded-md border border-dashed border-border px-4 py-10 text-center">
                <FlaskConical className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                  {filter === "All"
                    ? "No experiments yet"
                    : `No ${filter.toLowerCase()} experiments`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Create a hypothesis to start your experiment register.
                </p>
              </div>
            )}
          </div>
        </Panel>
      </div>
      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        Experiment planning and outcomes are user-entered and stored in local browser storage.
        Nothing is presented as an observed result unless explicitly entered.
      </p>
    </>
  );
}

const taskStatuses: readonly TaskStatus[] = ["Todo", "In progress", "Done"];
const taskPriorities: readonly TaskPriority[] = ["Low", "Medium", "High"];

function isTaskStatus(value: string): value is TaskStatus {
  return taskStatuses.some((status) => status === value);
}

function isTaskPriority(value: string): value is TaskPriority {
  return taskPriorities.some((priority) => priority === value);
}

export function TasksPage({
  tasks,
  onTasksChange,
}: {
  tasks: GrowthTask[];
  onTasksChange: (update: (current: GrowthTask[]) => GrowthTask[]) => void;
}) {
  const [filter, setFilter] = useState("All");
  const [title, setTitle] = useState("");
  const [owner, setOwner] = useState("");
  const [priority, setPriority] = useState<TaskPriority>("Medium");
  const [dueDate, setDueDate] = useState("");
  const visibleTasks = filter === "All" ? tasks : tasks.filter((task) => task.status === filter);

  const addTask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const task: GrowthTask = {
      id: crypto.randomUUID(),
      title: title.trim(),
      owner: owner.trim(),
      priority,
      status: "Todo",
      dueDate,
    };
    onTasksChange((current) => [task, ...current]);
    setTitle("");
    setOwner("");
    setPriority("Medium");
    setDueDate("");
  };

  return (
    <>
      <PageHeading
        eyebrow="Execution"
        title="Tasks"
        description="Turn the growth plan into owned actions. Task status, ownership, priority, and due dates persist in this browser."
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat
          label="Open tasks"
          value={formatNumber(tasks.filter((task) => task.status !== "Done").length)}
          note="Todo or in progress"
        />
        <Stat
          label="In progress"
          value={formatNumber(tasks.filter((task) => task.status === "In progress").length)}
          note="Updated by your team"
        />
        <Stat
          label="Done"
          value={formatNumber(tasks.filter((task) => task.status === "Done").length)}
          note="User-confirmed completion"
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
        <Panel title="Add a task">
          <form onSubmit={addTask} className="space-y-3">
            <Field
              label="Task"
              value={title}
              onChange={setTitle}
              placeholder="What needs to happen?"
              required
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Owner" value={owner} onChange={setOwner} placeholder="Unassigned" />
              <SelectField
                label="Priority"
                value={priority}
                options={taskPriorities}
                onChange={(value) => {
                  if (isTaskPriority(value)) setPriority(value);
                }}
              />
              <Field label="Due date" type="date" value={dueDate} onChange={setDueDate} />
            </div>
            <Button type="submit" className="w-full">
              <Plus className="size-4" />
              Create task
            </Button>
          </form>
        </Panel>
        <Panel
          title="Task board"
          description="Update status inline; filter the board to focus on a workflow stage."
        >
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              {visibleTasks.length} shown · {tasks.length} total
            </p>
            <label className="w-full sm:w-48">
              <span className="mb-1.5 block text-xs text-muted-foreground">Filter status</span>
              <select
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
              >
                <option>All</option>
                {taskStatuses.map((status) => (
                  <option key={status}>{status}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="space-y-2">
            {visibleTasks.map((task) => (
              <article
                key={task.id}
                className="flex flex-col gap-3 rounded-md border border-border bg-background/40 p-3 sm:flex-row sm:items-center"
              >
                <span className="grid size-8 shrink-0 place-items-center rounded-md bg-muted text-brand-teal">
                  {task.status === "Done" ? (
                    <CheckCircle2 className="size-4" />
                  ) : (
                    <Circle className="size-4" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`break-words text-sm font-medium ${task.status === "Done" ? "text-muted-foreground line-through" : ""}`}
                  >
                    {task.title}
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    {task.owner || "Unassigned"} · {task.priority} priority
                    {task.dueDate ? ` · Due ${task.dueDate}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <select
                    aria-label={`${task.title} status`}
                    value={task.status}
                    onChange={(event) => {
                      const status = event.target.value;
                      if (!isTaskStatus(status)) return;
                      onTasksChange((current) =>
                        current.map((item) => (item.id === task.id ? { ...item, status } : item)),
                      );
                    }}
                    className="h-9 rounded-md border border-input bg-background px-2 text-xs"
                  >
                    {taskStatuses.map((status) => (
                      <option key={status}>{status}</option>
                    ))}
                  </select>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={`Delete ${task.title}`}
                    onClick={() =>
                      onTasksChange((current) => current.filter((item) => item.id !== task.id))
                    }
                  >
                    <Trash2 className="size-4 text-muted-foreground" />
                  </Button>
                </div>
              </article>
            ))}
            {visibleTasks.length === 0 && (
              <div className="rounded-md border border-dashed border-border px-4 py-10 text-center">
                <CheckCircle2 className="mx-auto size-5 text-muted-foreground" />
                <p className="mt-2 text-sm font-medium">
                  {filter === "All" ? "No tasks yet" : `No ${filter.toLowerCase()} tasks`}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Add the first action to your growth workspace.
                </p>
              </div>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

type ProposedChatAction = {
  type: "create_task";
  title: string;
  owner: string;
  priority: "Low" | "Medium" | "High";
  status: "Todo";
  dueDate: string;
};
type ChatMessage = {
  role: "assistant" | "user";
  text: string;
  engine?: "gemini" | "openrouter" | "local";
  note?: string;
  proposedActions?: ProposedChatAction[];
};
export function GrowthCopilotPage({
  dataset,
  assumptions,
  tasks,
  experiments,
  channelMix,
  onTasksChange,
}: {
  dataset: GrowthDataset;
  assumptions: PlanningAssumptions;
  tasks: GrowthTask[];
  experiments: GrowthExperiment[];
  channelMix: { name: string; share: number }[];
  onTasksChange: (update: (current: GrowthTask[]) => GrowthTask[]) => void;
}) {
  const [question, setQuestion] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [configuredProvider, setConfiguredProvider] =
    useState<ConfiguredGrowthProvider>("checking");
  const [requestHealth, setRequestHealth] =
    useState<GrowthProviderRequestHealth>("untested");
  useEffect(() => {
    let active = true;
    void fetch("/api/growth-chat/status")
      .then(async (response) => {
        if (!response.ok) throw new Error("Provider status request failed.");
        const payload = (await response.json()) as { provider?: unknown };
        if (payload.provider !== "gemini" && payload.provider !== "local") {
          throw new Error("Provider status response was invalid.");
        }
        if (active) setConfiguredProvider(payload.provider);
      })
      .catch(() => {
        if (active) setConfiguredProvider("unknown");
      });
    return () => {
      active = false;
    };
  }, []);
  const providerStatus = formatProviderStatus(configuredProvider, requestHealth);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: "assistant",
      text: getGrowthCopilotAnswer(dataset, "", assumptions, tasks, experiments),
    },
  ]);
  const prompts = [
    "How is the funnel performing?",
    "Which channel has the lowest CAC?",
    "What does the base target require?",
    "What is the experiment status?",
  ];

  const submitQuestion = async (submittedQuestion: string) => {
    const prompt = submittedQuestion.trim();
    if (!prompt || isLoading) return;
    setMessages((current) => [...current, { role: "user", text: prompt }]);
    setQuestion("");
    setIsLoading(true);
    try {
      const response = await fetch("/api/growth-chat", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: prompt, assumptions, tasks, experiments, channelMix }),
      });
      const payload = (await response.json()) as {
        summary?: string;
        recommendations?: string[];
        proposedActions?: ProposedChatAction[];
        engine?: "gemini" | "openrouter" | "local";
        note?: string;
        error?: string;
        providerStatus?: "gemini-connected" | "fallback-active" | "provider-error";
        campaignDecision?: "SCALE" | "CHANGE" | "STOP";
        campaignDecisionPresentation?: string;
      };
      if (payload.providerStatus === "gemini-connected") {
        setConfiguredProvider("gemini");
        setRequestHealth("connected");
      }
      if (payload.providerStatus === "fallback-active") {
        setConfiguredProvider("local");
        setRequestHealth("untested");
      }
      if (payload.providerStatus === "provider-error") {
        setConfiguredProvider("gemini");
        setRequestHealth("unavailable");
      }
      if (!response.ok) throw new Error(payload.error || "The chatbot request failed.");
      const campaignDecisionPresentation =
        payload.campaignDecisionPresentation ||
        (payload.campaignDecision ? `Decision: ${payload.campaignDecision}` : undefined);
      const assistantMessage: ChatMessage = {
        role: "assistant",
        text: formatGrowthAnalysisMessage(
          payload.summary,
          campaignDecisionPresentation,
          payload.recommendations,
        ),
        ...(payload.engine ? { engine: payload.engine } : {}),
        ...(payload.note ? { note: payload.note } : {}),
        ...(payload.proposedActions ? { proposedActions: payload.proposedActions } : {}),
      };
      setMessages((current) => [...current, assistantMessage]);
    } catch (error) {
      setRequestHealth("unavailable");
      setMessages((current) => [
        ...current,
        {
          role: "assistant",
          text: error instanceof Error ? error.message : "The chatbot request failed.",
          engine: "local",
          note: "Local analytics fallback is available; no live model response was received.",
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };
  const ask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(question);
  };

  return (
    <>
      <PageHeading
        eyebrow="Decision support"
        title="Growth Copilot"
        description={`Ask questions about ${dataset.metadata.displayName} and the current planning workspace. Live provider responses fall back to transparent local analytics.`}
      />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]">
        <section className="flex min-h-[32rem] flex-col overflow-hidden rounded-lg border border-border bg-card">
          <div className="flex items-center gap-3 border-b border-border p-4">
            <div className="grid size-9 place-items-center rounded-md bg-brand-teal/10 text-brand-teal">
              <MessageCircle className="size-4" />
            </div>
            <div>
              <p className="text-sm font-semibold">{dataset.metadata.eventName} analyst</p>
              <p className="text-[11px] text-muted-foreground">
                Uses server context · task writes require confirmation
              </p>
            </div>
            <span className="ml-auto rounded-full border border-border px-2 py-1 text-[10px] text-muted-foreground">
              {isLoading ? "Analyzing..." : providerStatus}
            </span>
          </div>
          <div aria-live="polite" className="flex-1 space-y-3 overflow-y-auto p-4">
            {messages.map((message, index) => (
              <div
                key={`${message.role}-${index}`}
                className={`max-w-[90%] rounded-lg p-3 text-sm leading-relaxed ${message.role === "user" ? "ml-auto bg-brand-teal/15 text-foreground" : "bg-muted/60 text-foreground"}`}
              >
                {message.role === "assistant"
                  ? normalizeCurrencyLabels(message.text)
                  : message.text}
                {message.note && (
                  <p className="mt-2 border-t border-border pt-2 text-[11px] text-muted-foreground">
                    {message.note}
                  </p>
                )}
                {message.proposedActions?.map((action, actionIndex) => (
                  <Button
                    key={`${action.title}-${actionIndex}`}
                    type="button"
                    size="sm"
                    className="mt-3"
                    onClick={async () => {
                      try {
                        const response = await fetch("/api/growth-chat", {
                          method: "POST",
                          headers: { "content-type": "application/json" },
                          body: JSON.stringify({
                            message: "Confirm the proposed task action.",
                            assumptions,
                            tasks,
                            experiments,
                            channelMix,
                            approvedAction: action,
                          }),
                        });
                        const payload = (await response.json()) as {
                          task?: GrowthTask;
                          error?: string;
                          confirmedAction?: string;
                        };
                        if (!response.ok || !payload.task) {
                          throw new Error(payload.error || "The action was not approved.");
                        }
                        onTasksChange((current) => [payload.task as GrowthTask, ...current]);
                        setMessages((current) => [
                          ...current,
                          { role: "assistant", text: `Confirmed: ${payload.confirmedAction}` },
                        ]);
                      } catch (error) {
                        setMessages((current) => [
                          ...current,
                          {
                            role: "assistant",
                            text: error instanceof Error ? error.message : "Task action failed.",
                          },
                        ]);
                      }
                    }}
                  >
                    Confirm create task: {action.title}
                  </Button>
                ))}
              </div>
            ))}
          </div>
          <div className="border-t border-border p-4">
            <form onSubmit={(event) => ask(event)} className="flex gap-2">
              <input
                aria-label="Ask Growth Copilot"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about funnel, channels, targets, tasks..."
                className="h-11 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
              />
              <Button
                type="submit"
                aria-label="Send question"
                disabled={!question.trim() || isLoading}
              >
                <Send className="size-4" />
                <span className="sr-only">Send</span>
              </Button>
            </form>
          </div>
        </section>
        <aside className="space-y-4">
          <Panel title="Suggested questions">
            <div className="space-y-2">
              {prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => submitQuestion(prompt)}
                  className="flex w-full items-center justify-between gap-2 rounded-md border border-border px-3 py-2.5 text-left text-xs hover:bg-muted/60"
                >
                  <span>{prompt}</span>
                  <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground" />
                </button>
              ))}
            </div>
          </Panel>
          <div className="rounded-lg border border-brand-indigo/25 bg-brand-indigo/10 p-4">
            <h2 className="text-xs font-semibold">How answers work</h2>
            <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
              Live answers are generated by a server-side provider when configured. Otherwise, or
              during provider failure, the local engine clearly identifies that no live model was
              called. API keys never enter the browser.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}

function downloadCsv(dataset: GrowthDataset) {
  const columns = [
    "Channel",
    "Identified people",
    "Net spend INR",
    "Registered verified attendees",
    "First-touch CAC INR",
  ];
  const rows = dataset.channels.map((channel) => [
    channel.channel,
    channel.identifiedPeople,
    channel.spend,
    channel.attendees,
    (channel.spend / channel.attendees).toFixed(2),
  ]);
  const csv = [columns, ...rows]
    .map((row) => row.map((field) => `"${String(field).replaceAll('"', '""')}"`).join(","))
    .join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${dataset.id}-channels.csv`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DataSourcesPage({
  dataset,
  assumptions,
}: {
  dataset: GrowthDataset;
  assumptions: PlanningAssumptions;
}) {
  const historicalMetrics = getHistoricalMetrics(dataset);
  const channelTotals = getChannelTotals(dataset);
  const unassignedChannelIdentifiedPeople = getUnassignedChannelIdentifiedPeople(dataset);
  const channelCountDifference = unassignedChannelIdentifiedPeople;
  const channelDifferenceDescription =
    channelCountDifference > 0
      ? `${channelCountDifference.toLocaleString("en-IN")} below`
      : channelCountDifference < 0
        ? `${Math.abs(channelCountDifference).toLocaleString("en-IN")} above`
        : "equal to";
  const sources = [
    [
      "Identified external people",
      historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN"),
      "Unique external people in source funnel",
    ],
    [
      "Channel-level identified people",
      channelTotals.identifiedPeople.toLocaleString("en-IN"),
      `Sum of ${dataset.dataQuality.attributionMethod} channel rows`,
    ],
    [
      "External registrations",
      historicalMetrics.registrations.toLocaleString("en-IN"),
      "Distinct external registrants",
    ],
    [
      "Confirmed registrations",
      historicalMetrics.confirmedRegistrations.toLocaleString("en-IN"),
      "Latest eligible status",
    ],
    [
      "Registered verified attendees",
      historicalMetrics.registeredVerifiedAttendees.toLocaleString("en-IN"),
      "Admitted and verified; excludes walk-ins",
    ],
    [
      "Verified walk-ins",
      historicalMetrics.walkInVerifiedAttendees.toLocaleString("en-IN"),
      "Counted separately from registered acquisition",
    ],
    [
      "Unique verified attendance",
      historicalMetrics.totalVerifiedAttendance.toLocaleString("en-IN"),
      "Registered verified attendees + walk-ins",
    ],
    [
      "Historical net channel spend",
      `₹${historicalMetrics.historicalNetSpend.toLocaleString("en-IN")}`,
      "Historical source total, not a future budget",
    ],
  ];

  return (
    <>
      <PageHeading
        eyebrow="Metric provenance"
        title="Data & Sources"
        description={`Inspect the ${dataset.metadata.displayName} baseline, its metric definitions, planning inputs, and attribution caveats.`}
      />
      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <Stat label="Source" value={dataset.metadata.displayName} note="Calculation layer" />
        <Stat
          label="Snapshot date"
          value={formatReportingDate(dataset)}
          note={`End of day · ${dataset.metadata.reportingPeriod.timezone}`}
        />
        <Stat
          label="Acquisition yield"
          value={`${(historicalMetrics.acquisitionYield * 100).toFixed(2)}%`}
          note={`${historicalMetrics.registeredVerifiedAttendees.toLocaleString("en-IN")} registered attendees ÷ ${historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")} identified people`}
        />
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
        <Panel
          title="Historical source metrics"
          description="These source figures are read-only and are not changed by planning controls."
        >
          <div className="overflow-x-auto rounded-md border border-border">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="bg-muted/50 text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2.5">Metric</th>
                  <th className="px-3 py-2.5 text-right">{dataset.metadata.displayName}</th>
                  <th className="px-3 py-2.5">Definition</th>
                </tr>
              </thead>
              <tbody>
                {sources.map(([label, value, definition]) => (
                  <tr key={label} className="border-t border-border/80">
                    <td className="px-3 py-3 font-medium">{label}</td>
                    <td className="px-3 py-3 text-right tabular-nums">{value}</td>
                    <td className="px-3 py-3 text-xs text-muted-foreground">{definition}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Button
            type="button"
            variant="outline"
            className="mt-4"
            onClick={() => downloadCsv(dataset)}
          >
            <Download className="size-4" />
            Export channel metrics CSV
          </Button>
        </Panel>
        <div className="space-y-4">
          <Panel
            title="Current planning assumptions"
            description="Editable assumptions are saved in this browser and never overwrite source facts."
          >
            <dl className="space-y-3">
              {[
                ["Base attendance target", formatNumber(assumptions.baseTarget)],
                ["Stretch attendance target", formatNumber(assumptions.stretchTarget)],
                ["Acquisition yield", `${assumptions.yieldPercent.toFixed(2)}%`],
                ["Prospect ceiling", formatNumber(assumptions.prospectCeiling)],
                [
                  "Marketing budget ceiling",
                  `₹${formatNumber(assumptions.marketingBudgetCeiling)}`,
                ],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-4 border-b border-border/70 pb-2 text-xs"
                >
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="text-right font-medium tabular-nums">{value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          <Panel title="Metric definitions">
            <ul className="space-y-3 text-xs leading-relaxed text-muted-foreground">
              <li>
                <strong className="text-foreground">Unique verified attendance</strong> = registered
                verified attendees + verified walk-ins.
              </li>
              <li>
                <strong className="text-foreground">Acquisition yield</strong> = registered verified
                attendees ÷ identified external people; walk-ins excluded.
              </li>
              <li>
                <strong className="text-foreground">
                  {dataset.dataQuality.attributionMethod.replace(/^./, (letter) =>
                    letter.toUpperCase(),
                  )}{" "}
                  CAC
                </strong>{" "}
                = source net channel spend ÷ registered verified attendees attributed to that
                channel. It is not incremental CAC.
              </li>
              <li>
                <strong className="text-foreground">Scenario prospects</strong> = required
                incremental acquisition attendees ÷ editable yield, rounded up; recovery remains
                separate.
              </li>
            </ul>
          </Panel>
        </div>
      </div>
      <div className="mt-4 rounded-lg border border-brand-indigo/25 bg-brand-indigo/10 p-4">
        <h2 className="text-sm font-semibold">Source and limitations</h2>
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Channel-level identified people total{" "}
          {channelTotals.identifiedPeople.toLocaleString("en-IN")}, which is{" "}
          {channelDifferenceDescription} the funnel total of{" "}
          {historicalMetrics.identifiedExternalPeople.toLocaleString("en-IN")}. No missing people
          are assigned to a channel. Historical metrics in this application are transcribed in the
          pure data module from {dataset.metadata.sourceName} {dataset.metadata.version}. No raw
          attendee-level dataset or workbook file is included in this repository, so this page does
          not claim to validate or re-import source rows. Channel attribution is{" "}
          {dataset.dataQuality.attributionMethod}; the app has no causal incrementality results.
          Tasks, experiments, and planning controls are stored locally in this browser, not
          synchronized to a server.
        </p>
      </div>
    </>
  );
}
