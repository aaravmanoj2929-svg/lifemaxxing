import { defineMcp } from "@lovable.dev/mcp-js";

import getActivity from "./tools/get-activity";
import listLifeAreas from "./tools/list-life-areas";
import searchActivities from "./tools/search-activities";
import suggestDayPlan from "./tools/suggest-day-plan";

// Public, no sign-in: exposes only the built-in catalog that ships with the app.
export default defineMcp({
  name: "lifemaxxing",
  title: "LifeMaxxing",
  version: "0.1.0",
  instructions:
    "Read-only tools for LifeMaxxing's built-in content: life areas, the activity catalog and example day plans. Personal plans and progress live on each person's phone and are not available here.",
  tools: [listLifeAreas, searchActivities, getActivity, suggestDayPlan],
});
