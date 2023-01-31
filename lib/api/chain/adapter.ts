import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { AdapterMeta } from "@/types/models";

export async function getAllAdapters(): Promise<AdapterMeta[]> {
  return await (await graphApi.getAdapters(getNetwork())).filter((m) => !m.deprecated);
}
