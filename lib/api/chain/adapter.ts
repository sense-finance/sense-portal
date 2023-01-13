import { graphApi } from "@/lib/api";
import { getNetwork } from "@/lib/network";
import { AdapterMeta } from "@/types/models";

export async function getAllAdapters(): Promise<AdapterMeta[]> {
  return await graphApi.getAdapters(getNetwork());
}
