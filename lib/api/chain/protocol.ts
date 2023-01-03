import { getContract } from "@/lib/contracts";

let cachedPermissionless: boolean | undefined;
export async function getPermissionlessMode(): Promise<boolean> {
  if (cachedPermissionless !== undefined) return cachedPermissionless;

  const divider = await getContract("Divider");
  return divider.permissionless();
}
