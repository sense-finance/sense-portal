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

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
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
  isEjectPreview: false;
}

type ApiResponse<Result, Data = any, Error = any> = SWRResponse<Data, Error> & Result;

export function useRedeemLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  shares: BigNumber
): ApiResponse<RedeemLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  const key = `${pool.autoRoller.id}/redeem-liquidity/${shares.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `autoRoller.previewRedeem` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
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
    isEjectPreview: false,
    ...response,
  };
}

interface EjectLiquidityPreviewResult {
  assets?: BigNumber;
  excessPTsOrYTs?: BigNumber;
  isExcessPTs?: boolean;
  isEjectPreview: true;
}

export function useEjectLiquidityPreview(
  pool: Pool & { autoRoller: AutoRoller },
  series: SeriesInitialized,
  shares: BigNumber
): ApiResponse<EjectLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  // Don't attempt to callStatic if AR is on cooldown since eject will revert when not
  // in the active phase.
  const key = isOnCooldown(series) ? null : `${pool.autoRoller.id}/eject-liquidity/${shares.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.isZero())
      return {
        assets: new BigNumber(0),
        excessPTsOrYTs: new BigNumber(0),
        isExcessPTs: false,
        isEjectPreview: true,
      };

    log.debug(
      "Calling `autoRoller.eject` with:",
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(shares, series.decimals).toString(),
        receiver: userAddress,
        owner: userAddress,
      })
    );

    const autoRollerContract = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
    const { assets, excessBal, isExcessPTs } = await autoRollerContract.callStatic.eject(
      bnToEthers(shares, series.decimals),
      userAddress,
      userAddress
    );
    const res = {
      assets: ethersToBn(assets, series.decimals),
      excessPTsOrYTs: ethersToBn(excessBal, series.decimals),
      isExcessPTs: !!isExcessPTs, // Converts to `boolean`.
      isEjectPreview: true,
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
    isEjectPreview: true,
    ...response,
  };
}
