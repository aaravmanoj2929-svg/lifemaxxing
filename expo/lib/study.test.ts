import { describe, expect, it } from "bun:test";

import { computeRemainingMs, daysUntilExam, formatMmSs, isValidDateKey, parseTopicList, suggestNextStudyTopic } from "./study";
import type { Exam } from "./types";

describe("Study room helpers", () => {
  it("computes days remaining and picks first not_yet then shaky on nearest upcoming exam", () => {
    const exams: Exam[] = [
      {
        id: "past",
        subject: "History",
        date: "2026-12-01",
        topics: [{ id: "h1", title: "Ancient", confidence: "not_yet" }],
      },
      {
        id: "near",
        subject: "Biology",
        date: "2026-12-15",
        topics: [
          { id: "b1", title: "Cells", confidence: "confident" },
          { id: "b2", title: "Genetics", confidence: "shaky" },
        ],
      },
      {
        id: "later",
        subject: "Maths",
        date: "2026-12-20",
        topics: [{ id: "m1", title: "Calculus", confidence: "not_yet" }],
      },
    ];
    expect(daysUntilExam("2026-12-15", "2026-12-10")).toBe(5);
    const pick1 = suggestNextStudyTopic(exams, "2026-12-10");
    expect(pick1?.exam.id).toBe("near");
    expect(pick1?.topic.id).toBe("b2");

    const withNotYet: Exam[] = [
      {
        ...exams[1],
        topics: [
          { id: "b1", title: "Cells", confidence: "shaky" },
          { id: "b2", title: "Genetics", confidence: "not_yet" },
        ],
      },
    ];
    expect(suggestNextStudyTopic(withNotYet, "2026-12-10")?.topic.id).toBe("b2");
  });

  it("keeps timer accurate after backgrounding", () => {
    expect(computeRemainingMs({ running: true, startedAt: 1000, remainingMs: 60000 }, 26000)).toBe(35000);
    expect(computeRemainingMs({ running: true, startedAt: 1000, remainingMs: 10000 }, 25000)).toBe(0);
    expect(computeRemainingMs({ running: false, startedAt: null, remainingMs: 42000 }, 999999)).toBe(42000);
    expect(formatMmSs(90500)).toBe("01:31");
  });

  it("validates date keys and parses topic lists", () => {
    expect(isValidDateKey("2026-12-31")).toBe(true);
    expect(isValidDateKey("2026-02-30")).toBe(false);
    expect(parseTopicList("Algebra, Geometry\nTrigonometry, ")).toEqual(["Algebra", "Geometry", "Trigonometry"]);
  });
});
