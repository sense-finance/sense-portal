import { getContract } from "@/lib/contracts";
import { dayjs, Duration } from "@/lib/dayjs";

let cachedPermissionless: boolean | undefined;
export async function getPermissionlessMode(): Promise<boolean> {
  if (cachedPermissionless !== undefined) return cachedPermissionless;

  const divider = await getContract("Divider");
  const permisionless = await divider.permissionless();
  cachedPermissionless = permisionless;
  return permisionless;
}

let cachedSettlementWindow: Duration | undefined;
export async function getSettlementWindow(): Promise<Duration> {
  if (cachedSettlementWindow !== undefined) return cachedSettlementWindow;
  const divider = await getContract("Divider");
  const _window = await divider.SETTLEMENT_WINDOW();
  const settlementWindow = dayjs.duration(_window.toNumber() * 1000);
  cachedSettlementWindow = settlementWindow;
  return settlementWindow;
}
