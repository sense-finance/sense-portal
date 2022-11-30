import type { SWRResponse } from "swr";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import { SeriesInitialized, Pool, AutoRoller } from "@/types/models";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import { isOnCooldown } from "@/lib/api/chain";

const log = globalLog.getLogger("hooks/chain/autoroller.ts");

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

export function useDepositLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  assets: BigNumber
) {
  const key = `${pool.autoRoller.id}/deposit-liquidity/${assets.toFixed()}`;
  const response = useSWR(key, async () => {
    if (assets.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `autoRoller.previewDeposit` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        assets: bnToEthers(assets, series.decimals).toString(),
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.address, "AutoRoller", true);
    const shares = await autoRollerContract.previewDeposit(bnToEthers(assets, series.decimals));

    log.debug(
      "`autoRoller.previewDeposit` returned:",
      JSON.stringify({
        shares,
      })
    );

    return ethersToBn(shares, series.decimals);
  });

  if (response.error) log.error(response.error);

  return {
    shares: response.data,
    ...response,
  };
}

interface RedeemLiquidityPreviewResult {
  assets?: BigNumber;
}

type ApiResponse<Result, Data = any, Error = any> = SWRResponse<Data, Error> & Result;

export function useRedeemLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  shares: BigNumber
): ApiResponse<RedeemLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  const key = userAddress ? `${userAddress}${pool.autoRoller.id}/redeem-liquidity/${shares.toFixed()}` : null;
  const response = useSWR(key, async () => {
    if (shares.isZero()) return new BigNumber(0);
    if (!userAddress) throw new Error("Cannot preview redeem without a user address.");

    log.debug(
      "Calling `autoRoller.previewRedeem` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.address, "AutoRoller", true);
    // We don't use `previewRedeem` here because sometimes the preview succeeded, but the actual redeem failed.
    const assets = await autoRollerContract.callStatic.redeem(
      bnToEthers(shares, series.decimals),
      userAddress,
      userAddress
    );

    log.debug(
      "`autoRoller.previewRedeem` returned:",
      JSON.stringify({
        assets,
      })
    );

    return ethersToBn(assets, series.decimals);
  });

  if (response.error) log.error(response.error);

  return {
    assets: response.data,
    ...response,
  };
}

interface EjectLiquidityPreviewResult {
  assets?: BigNumber;
  excessPTsOrYTs?: BigNumber;
  isExcessPTs?: boolean;
}

export function useEjectLiquidityPreview(
  pool: (Pool & { autoRoller: AutoRoller }) | null,
  series: SeriesInitialized,
  shares: BigNumber
): ApiResponse<EjectLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  // Don't attempt to callStatic if AR is on cooldown since eject will revert when not
  // in the active phase or we are not ejecting.
  const key =
    isOnCooldown(series) || pool === null || !userAddress
      ? null
      : `${pool.autoRoller.id}/eject-liquidity/${shares.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.isZero() || pool === null)
      return {
        assets: new BigNumber(0),
        excessPTsOrYTs: new BigNumber(0),
        isExcessPTs: false,
      };
    if (!userAddress) throw new Error("Cannot preview eject without a user address.");

    log.debug(
      "Calling `autoRoller.eject` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
        receiver: userAddress,
        owner: userAddress,
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.address, "AutoRoller", true);
    const { assets, excessBal, isExcessPTs } = await autoRollerContract.callStatic.eject(
      bnToEthers(shares, series.decimals),
      userAddress,
      userAddress
    );
    const res = {
      assets: ethersToBn(assets, series.decimals),
      excessPTsOrYTs: ethersToBn(excessBal, series.decimals),
      isExcessPTs: !!isExcessPTs,
    };

    log.debug(
      "`autoRoller.eject` returned:",
      JSON.stringify({
        assets: res.assets.toString(),
        excessPTsOrYTs: res.excessPTsOrYTs.toString(),
        isExcessPTs,
      })
    );

    return res;
  });

  if (response.error) log.error(response.error);

  return {
    assets: response.data?.assets,
    excessPTsOrYTs: response.data?.excessPTsOrYTs,
    isExcessPTs: response.data?.isExcessPTs,
    ...response,
  };
}
