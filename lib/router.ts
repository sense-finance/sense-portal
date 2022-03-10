import { getNetwork } from "@/lib/network";
import { targetToTicker } from "@/lib/utils";

export function getRatesDetailPath(
  targetName: string,
  opts?: { action?: "long" | "short"; maturity?: number }
) {
  const queryParam = new URLSearchParams();
  if (opts) {
    for (const [key, value] of Object.entries(opts)) {
      queryParam.set(key, value.toString());
    }
  }
  const query = queryParam.toString();
  return `/${getNetwork()}/rates/${targetToTicker(targetName)}${query.length > 0 ? "?" : ""}${query}`;
}
