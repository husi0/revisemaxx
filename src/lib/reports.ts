import { z } from "zod";
import { REPORT_MAX, REPORT_MIN } from "./report-ui";

/** The privacy page promises that reports are gone after this. */
export const REPORT_DAYS = 365;

// Only the path of the page is taken. What comes after a ? could hold something private.
export const ReportBody = z.object({
  page: z.string().max(300).regex(/^\/(?!\/)[\w\-./%]*$/),
  ref: z.string().max(60).regex(/^([qc]:[\w-]+)?$/).default(""),
  text: z.string().trim().min(REPORT_MIN).max(REPORT_MAX),
});

/** The subject and topic of a page such as /subjects/dp-biology/cells/quiz. */
export function placeOf(page: string) {
  const m = /^\/subjects\/([\w-]+)\/([\w-]+)/.exec(page);
  return m && { subject: m[1], topic: m[2] };
}
