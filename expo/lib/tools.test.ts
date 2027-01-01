import { describe, expect, it } from "bun:test";

import { domains } from "./domains";
import { splitToolsForProfile, toolIdForArea, TOOLS, type ToolDef } from "./tools";

const allReady: ToolDef[] = TOOLS.map((t) => ({ ...t, ready: true }));

describe("area to tool mapping", () => {
  it("maps every built-in domain to the tool specified in section 3", () => {
    const expected: Record<string, string> = {
      fitness: "run",
      academics: "study",
      focus: "study",
      sleep: "wind-down",
      finance: "money",
      wellbeing: "reset",
      nutrition: "project",
      social: "project",
      creativity: "project",
      career: "project",
      lifeskills: "project",
      digital: "project",
      community: "project",
      hobbies: "project",
      growth: "project",
    };

    for (const d of domains) {
      expect(toolIdForArea(d.id)).toBe(expected[d.id] as never);
    }
  });

  it("maps custom areas to project desk", () => {
    expect(toolIdForArea("custom-abc123")).toBe("project");
    expect(toolIdForArea("my-music-band")).toBe("project");
  });
});

describe("Tools home filtering and ordering", () => {
  it("lists all six finished tools partitioned into For you and All tools", () => {
    const res = splitToolsForProfile(
      {
        prefs: {
          primary: "fitness",
          secondary: ["academics"],
          domains: ["fitness", "academics", "sleep", "finance"],
        } as never,
      },
      TOOLS,
    );
    expect(res.forYou.map((t) => t.id)).toEqual(["run", "study", "wind-down", "money"]);
    expect(res.all.map((t) => t.id)).toEqual(["reset", "project"]);
  });

  it("puts main focus tool first in For you, deduplicates shared tools, and puts the rest in All tools", () => {
    const res = splitToolsForProfile(
      {
        prefs: {
          primary: "sleep",
          secondary: ["academics", "focus"],
          domains: ["sleep", "academics", "focus", "custom-craft"],
        } as never,
      },
      allReady,
    );
    expect(res.forYou.map((t) => t.id)).toEqual(["wind-down", "study", "project"]);
    expect(res.all.map((t) => t.id)).toEqual(["run", "money", "reset"]);
  });

  it("shows all ready tools under All tools when no areas are chosen", () => {
    const res = splitToolsForProfile(
      {
        prefs: {
          primary: "",
          secondary: [],
          domains: [],
        } as never,
      },
      allReady,
    );
    expect(res.forYou).toEqual([]);
    expect(res.all.map((t) => t.id)).toEqual(["run", "study", "wind-down", "money", "reset", "project"]);
  });
});
