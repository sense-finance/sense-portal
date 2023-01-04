import type { SWRResponse } from "swr";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import { SeriesInitialized, Pool, AutoRoller } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import { isOnCooldown } from "@/lib/api/chain";

const log = globalLog.getLogger("hooks/chain/autoroller.ts");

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

    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    // We don't use `previewRedeem` here because sometimes the preview succeeded, but the actual redeem failed.
    const assets = await rollerPeripheryContract.callStatic.redeem(
      pool.autoRoller.address,
      bnToEthers(shares, series.decimals),
      userAddress,
      0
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
    pool && pool.autoRoller.maturity && !isOnCooldown(pool.autoRoller.maturity) && userAddress
      ? `${pool.autoRoller.id}/eject-liquidity/${shares.toFixed()}`
      : null;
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

    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const { assets, excessBal, isExcessPTs } = await rollerPeripheryContract.callStatic.eject(
      pool.autoRoller.address,
      bnToEthers(shares, series.decimals),
      userAddress,
      0,
      0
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
