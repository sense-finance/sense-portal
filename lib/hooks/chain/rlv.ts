import type { SWRResponse } from "swr";
import useSWR from "swr";
import BigNumber from "bignumber.js";

import { SeriesInitialized, Pool, RLV } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import useAccountsStore from "@/stores/accounts";
import globalLog from "@/lib/logger";
import { getBuyQuote } from "../../api/quotes";
import { generatePermit } from "../../permit2";

const log = globalLog.getLogger("hooks/chain/rlv.ts");

interface DepsoitLiquidityPreviewResult {
  shares?: BigNumber;
}

export function useDepositLiquidityPreview(
  pool: Pool & { rlv: RLV },
  series: SeriesInitialized,
  assets?: BigNumber
): ApiResponse<DepsoitLiquidityPreviewResult> {
  const key = assets ? `${pool.rlv.id}/deposit-liquidity/${assets.toFixed()}` : null;
  const response = useSWR(key, async () => {
    if (!assets || assets.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `rlv.previewDeposit` with:",
      JSON.stringify({
        rlv: pool.rlv.id,
        assets: bnToEthers(assets, series.decimals).toString(),
      })
    );

    const rlvContract = await getContractByAddressAndAbi(pool.rlv.address, "AutoRoller", true);
    const shares = await rlvContract.previewDeposit(bnToEthers(assets, series.decimals));

    log.debug(
      "`rlv.previewDeposit` returned:",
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
  pool: Pool & { rlv: RLV },
  series: SeriesInitialized,
  shares: { amount: BigNumber; decimals?: BigNumber }
): ApiResponse<RedeemLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { signer } = useAccountsStore.getState();

  const key =
    userAddress && shares.decimals
      ? `${userAddress}${pool.rlv.id}/redeem-liquidity/${shares.amount.toFixed()}`
      : null;
  const response = useSWR(key, async () => {
    if (shares.amount.isZero()) return new BigNumber(0);
    if (!userAddress || !signer) throw new Error("Cannot preview redeem without a user address.");

    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const amountIn = bnToEthers(shares.amount, shares.decimals);

    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: series.target,
      sellAmount: amountIn.toString(),
      excludeSellAmount: true,
    });

    const permit = await generatePermit({
      tokens: [pool.rlv.address],
      amount: amountIn,
      spender: rollerPeripheryContract.address,
      signer,
    });

    log.debug(
      "Calling `rlv.callStatic.redeem` with:",
      JSON.stringify({
        rlv: pool.rlv.id,
        shares: bnToEthers(shares.amount, shares.decimals).toString(),
        userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    // We don't use `previewRedeem` here because sometimes the preview succeeded, but the actual redeem failed.
    const assets = await rollerPeripheryContract.callStatic.redeem(
      pool.rlv.address,
      amountIn,
      userAddress,
      0,
      permit,
      quoteEither.right
    );

    log.debug(
      "`rlv.previewRedeem` returned:",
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
  pool: (Pool & { rlv: RLV }) | null,
  series: SeriesInitialized,
  shares: { amount: BigNumber; decimals?: BigNumber }
): ApiResponse<EjectLiquidityPreviewResult> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  // Don't attempt to callStatic if AR is on cooldown since eject will revert when not
  // in the active phase or we are not ejecting.
  const key =
    pool === null || !userAddress || pool.rlv.isOnCooldown || !shares.decimals
      ? null
      : `${pool.rlv.id}/eject-liquidity/${shares.amount.toFixed()}`;
  const response = useSWR(key, async () => {
    if (shares.amount.isZero() || pool === null)
      return {
        assets: new BigNumber(0),
        excessPTsOrYTs: new BigNumber(0),
        isExcessPTs: false,
      };
    if (!userAddress) throw new Error("Cannot preview eject without a user address.");

    log.debug(
      "Calling `rlv.eject` with:",
      JSON.stringify({
        rlv: pool.rlv.id,
        shares: bnToEthers(shares.amount, shares.decimals).toString(),
        receiver: userAddress,
        owner: userAddress,
      })
    );

    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const { assets, excessBal, isExcessPTs } = await rollerPeripheryContract.callStatic.eject(
      pool.rlv.address,
      bnToEthers(shares.amount, shares.decimals),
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
      "`rlv.eject` returned:",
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
