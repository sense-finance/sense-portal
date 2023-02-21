import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { AdapterMeta } from "@/types/models";

export async function getAllRLVAdapters(): Promise<AdapterMeta[]> {
  const adapters = await graphApi.getAdapters(getNetwork());
  return adapters.filter((m) => !m.deprecated && m.rlvs.length > 0);
}
