import BigNumber from "bignumber.js";
import { RLVKind, SeriesInitialized } from "@/types/models";
import {
  UNSET_MATURITY_IN_SECONDS,
  RLV_TARGET_DURATION_SLOT_NUMBER,
  RLV_MATURITY_SLOT_NUMBER,
  RLV_LAST_SETTLE_SLOT_NUMBER,
} from "@/lib/constants";
import { getNetwork, getProvider } from "@/lib/network";
import dayjs from "dayjs";

interface RlvApyProps {
  lpShareTotalSupply: BigNumber;
  rlvLPBalance: BigNumber;
  rlvYTBalance: BigNumber;
  scale: BigNumber;
  poolTargetBalance: BigNumber;
  poolPTBalance: BigNumber;
  targetPerPT: BigNumber;
  targetApy: number;
  poolApy: BigNumber;
}

export function calculateRlvApy({
  lpShareTotalSupply,
  rlvLPBalance,
  rlvYTBalance,
  poolApy,
  scale,
  poolTargetBalance,
  poolPTBalance,
  targetPerPT,
  targetApy,
}: RlvApyProps): BigNumber {
  const underlyingPerPT = targetPerPT.times(scale);
  const underlyingPerYT = new BigNumber(1).minus(underlyingPerPT);
  const shareOfPool = rlvLPBalance.div(lpShareTotalSupply);
  // How much underlying does the RLV have a right to.
  const rlvLPPosition = poolTargetBalance
    .times(shareOfPool)
    .plus(poolPTBalance.times(shareOfPool).times(targetPerPT))
    .times(scale);
  const ytBalanceInUnderlying = rlvYTBalance.times(underlyingPerYT);
  const totalUnderlyingInRlv = rlvLPPosition.plus(ytBalanceInUnderlying);
  const rlvPoolApy = rlvLPPosition.times(poolApy).div(totalUnderlyingInRlv);
  const ytApy = ytBalanceInUnderlying.times(targetApy).div(totalUnderlyingInRlv);

  return rlvPoolApy.plus(ytApy);
}

export async function getRLVTargetDuration(rlvAddress: string): Promise<BigNumber> {
  const provider = getProvider(getNetwork());
  const targetDuration = await provider.getStorageAt(rlvAddress, RLV_TARGET_DURATION_SLOT_NUMBER);
  return new BigNumber(targetDuration);
}

// TODO: We should handle this properly in our subgraph. Since we don't have a
// Settled event, we need to explore using the SeriesSettled event of the divider instead.
export async function getRLVMaturity(rlvAddress: string): Promise<dayjs.Dayjs> {
  const provider = getProvider(getNetwork());
  const maturity = await provider.getStorageAt(rlvAddress, RLV_MATURITY_SLOT_NUMBER);
  return dayjs.unix(Number(maturity)).utc();
}

// TODO: We should handle this properly in our subgraph. Since we don't have a
// Settled event, we need to explore using the SeriesSettled event of the divider instead.
export async function getRLVLastSettle(rlvAddress: string): Promise<dayjs.Dayjs> {
  const provider = getProvider(getNetwork());
  const lastSettle = await provider.getStorageAt(rlvAddress, RLV_LAST_SETTLE_SLOT_NUMBER);
  return dayjs.unix(Number(lastSettle)).utc();
}

// If `maturity` is type(uint32).max that means this is an auto-roller and we
// are in its cooldown phase.
export function isOnCooldown(maturity: dayjs.Dayjs | null | undefined): boolean {
  return !!maturity && maturity.isSame(UNSET_MATURITY_IN_SECONDS);
}

export function getRLVKind(targetDuration: BigNumber): RLVKind | null {
  const numberOfMonths = targetDuration?.toString();

  switch (numberOfMonths) {
    case "3":
      return "quarterly";
    case "12":
      return "annual";
    default:
      return null;
  }
}
