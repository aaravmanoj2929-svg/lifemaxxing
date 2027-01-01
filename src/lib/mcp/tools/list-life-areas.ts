import { defineTool } from "@lovable.dev/mcp-js";

import { areas, toAreaJson } from "../catalog";

export default defineTool({
  name: "list_life_areas",
  title: "List life areas",
  description:
    "List LifeMaxxing's built-in life areas (such as learning, fitness, sleep and focus) with what each covers.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => {
    const list = areas.map(toAreaJson);
    return {
      content: [
        {
          type: "text",
          text: list
            .map((a) => `${a.id}: ${a.name} — ${a.summary} (${a.activityCount} activities)`)
            .join("\n"),
        },
      ],
      structuredContent: { areas: list },
    };
  },
});
