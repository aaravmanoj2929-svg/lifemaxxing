import type { Run } from "./run-math";
import type { Completion, HealthLog } from "./types";

export type ExportOptions = {
  includeRoutes?: boolean;
  runs?: Run[];
};

export function activityExportRows(
  completions: Completion[],
  healthLogs: HealthLog[],
  options: ExportOptions = {},
) {
  const includeRoutes = Boolean(options.includeRoutes);
  const runs = options.runs ?? [];
  return {
    completions: completions.map((x) => ({
      id: x.id,
      activityId: x.activityId,
      title: x.title,
      domain: x.domain,
      minutes: x.minutes,
      xp: x.xp,
      date: x.date,
      reflection: x.reflection ?? "",
    })),
    healthLogs: healthLogs.map((x) => ({
      id: x.id,
      kind: x.kind,
      minutes: x.minutes ?? "",
      value: x.value ?? "",
      date: x.date,
      note: x.note ?? "",
    })),
    runs: runs.map((r) => ({
      id: r.id,
      startedAt: r.startedAt,
      endedAt: r.endedAt ?? null,
      activeMs: r.activeMs,
      metres: Math.round(r.metres),
      note: r.note ?? "",
      ...(includeRoutes ? { segments: r.segments } : {}),
    })),
  };
}

export function formatActivityJson(
  completions: Completion[],
  healthLogs: HealthLog[],
  options: ExportOptions = {},
): string {
  return JSON.stringify(activityExportRows(completions, healthLogs, options), null, 2);
}

export function formatActivityCsv(
  completions: Completion[],
  healthLogs: HealthLog[],
  options: ExportOptions = {},
): string {
  const includeRoutes = Boolean(options.includeRoutes);
  const runs = options.runs ?? [];
  const header = ["type", "id", "activity", "title", "domain_or_kind", "minutes", "xp_or_value", "date", "note"];
  if (includeRoutes) header.push("route_json");
  const rows = [header];

  for (const x of completions) {
    const r = ["completion", x.id, x.activityId, x.title, x.domain, String(x.minutes), String(x.xp), x.date, x.reflection ?? ""];
    if (includeRoutes) r.push("");
    rows.push(r);
  }
  for (const x of healthLogs) {
    const r = ["health", x.id, "", "", x.kind, String(x.minutes ?? ""), String(x.value ?? ""), x.date, x.note ?? ""];
    if (includeRoutes) r.push("");
    rows.push(r);
  }
  for (const run of runs) {
    const dateStr = new Date(run.startedAt).toISOString().slice(0, 10);
    const mins = String(Math.max(1, Math.round(run.activeMs / 60000)));
    const r = ["run", run.id, "tool-run", `Run ${Math.round(run.metres)} m`, "fitness", mins, String(Math.round(run.metres)), dateStr, run.note ?? ""];
    if (includeRoutes) r.push(JSON.stringify(run.segments));
    rows.push(r);
  }

  return rows.map((row) => row.map((cell) => `"${String(cell).replaceAll(`"`, `""`)}"`).join(",")).join("\n");
}
