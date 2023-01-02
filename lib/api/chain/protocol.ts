import { getContract } from "@/lib/contracts";

export async function getPermissionlessMode(): Promise<boolean> {
  const divider = await getContract("Divider");
  return divider.permissionless();
}
