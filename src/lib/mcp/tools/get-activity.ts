import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";

import { activities, toActivityJson } from "../catalog";

export default defineTool({
  name: "get_activity",
  title: "Get activity details",
  description:
    "Get one built-in LifeMaxxing activity in full: its steps, length, benefit, how to know it is done and its source.",
  inputSchema: {
    id: z.string().min(1).describe("Activity id from search_activities or suggest_day_plan."),
  },
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: ({ id }) => {
    const found = activities.find((a) => a.id === id);
    if (!found)
      throw new ToolError(`No activity with id "${id}". Use search_activities to find one.`);
    const a = toActivityJson(found);
    return {
      content: [
        {
          type: "text",
          text: `${a.title} (${a.minutes} min)\n${a.benefit}\n${a.steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\nDone when: ${a.doneWhen}`,
        },
      ],
      structuredContent: { activity: a },
    };
  },
});
