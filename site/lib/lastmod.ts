/**
 * Real last-modified dates for the sitemap (docs/seo-geo.md). Google uses
 * <lastmod> only when it is consistently accurate, so a date is better left
 * out than made up: posts carry their own `updated` date, and the static
 * pages ask git for the last commit that touched their files. When git is
 * missing or the clone is shallow (the boundary commit would be wrong), the
 * page goes into the sitemap without a date.
 */
import { execFileSync } from "node:child_process";

function git(args: string[]): string | null {
  try {
    return execFileSync("git", args, { cwd: process.cwd(), encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
  } catch {
    return null;
  }
}

let shallow: boolean | null = null;

function isShallow(): boolean {
  if (shallow === null) shallow = git(["rev-parse", "--is-shallow-repository"]) !== "false";
  return shallow;
}

/** ISO date of the last commit touching any of `paths` (relative to the site folder), or null. */
export function gitLastModified(paths: string[]): string | null {
  if (isShallow()) return null;
  const out = git(["log", "-1", "--format=%cI", "--", ...paths]);
  return out ? out.slice(0, 10) : null;
}
