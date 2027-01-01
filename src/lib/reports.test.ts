import { describe, expect, it } from "vitest";
import { placeOf, ReportBody } from "./reports";
import { reportButton } from "./report-ui";

const ok = (x: object) => ReportBody.safeParse({ page: "/subjects/dp-biology/cells", ref: "", text: "The answer is wrong", ...x }).success;

describe("reports", () => {
  it("takes a page, a question or a flashcard", () => {
    expect(ok({})).toBe(true);
    expect(ok({ ref: undefined })).toBe(true);
    expect(ok({ ref: "q:abc123" })).toBe(true);
    expect(ok({ ref: "c:abc123" })).toBe(true);
    expect(ok({ page: "/" })).toBe(true);
  });
  it("refuses other addresses, queries, unknown ids and empty or endless text", () => {
    for (const page of ["https://x.com", "//x.com", "/reset?token=1", "/a b", ""]) expect(ok({ page })).toBe(false);
    for (const ref of ["u:1", "q:", "q:a b", "x"]) expect(ok({ ref })).toBe(false);
    for (const text of ["", "    ", "abcd", "x".repeat(1001)]) expect(ok({ text })).toBe(false);
  });
  it("finds the topic of a page", () => {
    expect(placeOf("/subjects/dp-biology/cells/quiz")).toEqual({ subject: "dp-biology", topic: "cells" });
    expect(placeOf("/subjects/dp-biology")).toBeNull();
    expect(placeOf("/practice/run")).toBeNull();
  });
  it("keeps markup out of the button", () => {
    expect(reportButton('q:1"><img>')).toContain('data-report="q:1img"');
  });
});
