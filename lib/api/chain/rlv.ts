import BigNumber from "bignumber.js";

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

export function getRLVKind(targetDuration: number): string {
  switch (targetDuration) {
    case 3:
      return "quarterly";
    case 12:
      return "annual";
    default:
      return `${targetDuration} month`;
  }
}
