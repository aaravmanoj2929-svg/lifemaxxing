import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { buildPlan, dayKey } from "@/lib/engine";
import { ctxFor, defaultPrefs, emptyProfile } from "@/lib/samples";

import { activities, areaIds, areas, toActivitySummaryJson } from "../catalog";

export default defineTool({
  name: "suggest_day_plan",
  title: "Suggest a day plan",
  description:
    "Build a small example day plan from LifeMaxxing's built-in activities that fits a time budget and chosen life areas. It is a fresh suggestion, not anyone's saved plan.",
  inputSchema: {
    minutes: z.number().int().min(5).max(180).describe("Total minutes available today."),
    areas: z
      .array(z.string())
      .max(15)
      .optional()
      .describe("Life area ids from list_life_areas to focus on. Omit for all areas."),
    lifeStage: z
      .enum(["school", "university", "working", "exploring"])
      .optional()
      .describe("Life stage, used to leave out activities that do not fit students."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ minutes, areas: wanted, lifeStage }) => {
    const bad = (wanted ?? []).filter((id) => !areaIds.has(id));
    if (bad.length)
      throw new ToolError(
        `Unknown life area(s): ${bad.join(", ")}. Call list_life_areas for valid ids.`,
      );
    const chosen = wanted?.length ? wanted : areas.map((a) => a.id);
    const prefs = {
      ...defaultPrefs(),
      domains: chosen,
      primary: wanted?.[0] ?? "",
      dailyMinutes: minutes,
      weekendMinutes: minutes,
      lifeStage: lifeStage ?? ("" as const),
    };
    const ids = buildPlan(activities, ctxFor(emptyProfile("mcp", prefs), dayKey(new Date())));
    const plan = ids
      .flatMap((id) => activities.filter((a) => a.id === id))
      .map(toActivitySummaryJson);
    const total = plan.reduce((s, a) => s + a.minutes, 0);
    return {
      content: [
        {
          type: "text",
          text: plan.length
            ? `${total} of ${minutes} minutes:\n${plan.map((a) => `- ${a.title} (${a.minutes} min, ${a.area}) [${a.id}]`).join("\n")}`
            : "Nothing fits that time and those areas.",
        },
      ],
      structuredContent: { totalMinutes: total, plan },
    };
  },
});
