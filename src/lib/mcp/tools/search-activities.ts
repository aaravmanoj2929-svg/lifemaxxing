import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { activities, areaIds, toActivitySummaryJson } from "../catalog";

export default defineTool({
  name: "search_activities",
  title: "Search activities",
  description:
    "Search LifeMaxxing's built-in activity catalog by text, life area and maximum length. Returns short summaries; use get_activity for the steps.",
  inputSchema: {
    query: z.string().max(100).optional().describe("Words to look for in the title or benefit."),
    area: z.string().optional().describe('Life area id from list_life_areas, for example "focus".'),
    maxMinutes: z
      .number()
      .int()
      .min(1)
      .max(180)
      .optional()
      .describe("Only activities that take at most this many minutes."),
    limit: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe("How many results to return (default 20)."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ query, area, maxMinutes, limit }) => {
    if (area !== undefined && !areaIds.has(area))
      throw new ToolError(`Unknown life area "${area}". Call list_life_areas for valid ids.`);
    const q = query?.trim().toLowerCase() ?? "";
    const found = activities.filter(
      (a) =>
        (area === undefined || a.domain === area) &&
        (maxMinutes === undefined || a.minutes <= maxMinutes) &&
        (!q || `${a.title} ${a.benefit}`.toLowerCase().includes(q)),
    );
    const list = found.slice(0, limit ?? 20).map(toActivitySummaryJson);
    return {
      content: [
        {
          type: "text",
          text: list.length
            ? list.map((a) => `${a.id}: ${a.title} (${a.minutes} min, ${a.area})`).join("\n")
            : "No activities matched.",
        },
      ],
      structuredContent: { total: found.length, activities: list },
    };
  },
});
