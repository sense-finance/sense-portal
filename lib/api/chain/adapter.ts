import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { AdapterMeta } from "@/types/models";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";

export async function getAllAdapters(): Promise<AdapterMeta[]> {
  const adapters = await graphApi.getAdapters(getNetwork());
  return adapters.map((a) => ({ ...a, deprecated: DEPRECATED_ADAPTERS.includes(a.id) }));
}
