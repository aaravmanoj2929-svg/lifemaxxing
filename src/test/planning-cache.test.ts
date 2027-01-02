import { describe, expect, it } from "vitest";

import { getPlanning } from "@/lib/planning-cache";
import { makeSamples } from "@/lib/samples";

describe("planning cache", () => {
  it("shares results for unchanged planning inputs and invalidates on changes", () => {
    const profile = makeSamples("2027-01-03")["scholar"];
    if (!profile) throw new Error("Missing sample profile");
    const first = getPlanning(profile, "2027-01-03");
    expect(getPlanning({ ...profile }, "2027-01-03")).toBe(first);
    expect(
      getPlanning({ ...profile, dismissed: [...profile.dismissed, "new-id"] }, "2027-01-03"),
    ).not.toBe(first);
    expect(getPlanning(profile, "2027-01-04")).not.toBe(first);
  });
});
