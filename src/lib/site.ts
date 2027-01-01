// Who runs the site. Filled in once in site.json and shown on the contact and legal pages of both versions.
import details from "../../site.json";

export const SITE: { operator: string; email: string; address: string } = details;

/** What still has to be filled in before the site may go online. */
export function missingDetails(s = SITE) {
  const out: string[] = [];
  if (!s.operator.trim()) out.push('"operator" (who runs the site)');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email)) out.push('"email" (a contact address people can write to)');
  return out;
}
