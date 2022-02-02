import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, getContractBuilder } from "@/lib/contracts";
import { Pool, SeriesInitialized } from "@/types/models";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { graphApi, backendApi, chainApi } from "@/lib/api";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("pool.ts");

export async function getPools(): Promise<(Pool & { series: SeriesInitialized; tvl?: BigNumber })[]> {
  const now = dayjs().unix();
  const [pools, vault, spaceBuilder] = await Promise.all([
    graphApi.getPools(),
    getContract("Vault"),
    getContractBuilder("Space"),
  ]);
  const _prices = backendApi.getLatestRates(pools.map((p) => p.series.targetName));
  const _pools = Promise.all(
    // TODO(andrea): filter by active series on the backend
    pools
      .filter((p) => p.series.maturity > now)
      .map(async (pool) => {
        const tokenBalances = await vault.getPoolTokens(pool.poolId);
        const zIndex = tokenBalances.tokens.findIndex(
          (t: string) => t.toLowerCase() === pool.series.zero.toLowerCase()
        );
        invariant(zIndex !== -1, "Could not find token that matches zero in pool");
        const targetBalance = ethersToBn(tokenBalances.balances[1 - zIndex], pool.series.decimals);
        const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], pool.series.decimals);
        const targetPerZero = await chainApi.getZeroPrice(
          spaceBuilder(pool.address),
          pool.poolId,
          pool.series.zero,
          pool.series.target,
          tokenBalances.balances[zIndex],
          tokenBalances.balances[1 - zIndex]
        );
        const issuanceFee = new BigNumber(pool.series.issuanceFee);
        return {
          poolId: pool.poolId,
          address: pool.address,
          decimals: pool.decimals,
          targetPerZero,
          targetBalance,
          zeroBalance,
          series: { ...pool.series, maturity: dayjs.unix(pool.series.maturity), issuanceFee },
        };
      })
  );
  const [poolsWithData, prices] = await Promise.all([_pools, _prices]);
  return poolsWithData.map((p) => ({
    ...p,
    tvl:
      prices[p.series.targetName] &&
      p.zeroBalance.times(p.targetPerZero).plus(p.targetBalance).times(prices[p.series.targetName].price),
  }));
}

type AddLiquidityParams = {
  series: SeriesInitialized;
  token: {
    idx: number;
    balance: BigNumber | undefined;
    amount: BigNumber;
    decimals: BigNumber | undefined;
  };
  lpShareDecimals: BigNumber | undefined;
  mode: number;
};

type PreviewAddLiquidityResult = {
  underlyingAmount: BigNumber | undefined;
  targetAmount: BigNumber | undefined;
  issuedClaimsAmount: BigNumber;
  lpShareAmount: BigNumber;
};

export async function previewAddLiquidity({
  series,
  token,
  mode,
  lpShareDecimals,
}: AddLiquidityParams): Promise<PreviewAddLiquidityResult> {
  const [peripheryContract, adapterContract] = await Promise.all([
    getContract("Periphery", true),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);

  const addLiquidity =
    token.idx === 0
      ? peripheryContract.callStatic.addLiquidityFromTarget
      : peripheryContract.callStatic.addLiquidityFromUnderlying;

  log.debug(
    "Calling `Periphery.addLiquidity*` with:",
    JSON.stringify({
      adapter: series.adapter,
      maturity: series.maturity.unix(),
      amount: bnToEthers(token.amount, token.decimals).toString(),
      mode: mode ? "sell claims" : "hodl claims",
    })
  );

  const [targetAmount, issuedClaimsAmount, lpShareAmount] = await addLiquidity(
    series.adapter,
    series.maturity.unix(),
    bnToEthers(token.amount, token.decimals),
    mode
  );

  const bnTargetAmount = token.balance?.minus(ethersToBn(targetAmount, token.decimals?.toNumber()));
  const bnIssuedClaimsAmount = ethersToBn(issuedClaimsAmount, series.decimals);
  const bnLPSharesAmount = ethersToBn(lpShareAmount, lpShareDecimals?.toNumber());

  const scale = await adapterContract.callStatic.scale();
  const underlyingAmount = token.balance?.minus(ethersToBn(targetAmount).times(ethersToBn(scale)));

  log.debug(
    "`Periphery.addLiquidity*` returned:",
    JSON.stringify({
      underlyingAmount: underlyingAmount?.toString(),
      targetAmount: bnTargetAmount?.toString(),
      issuedClaimsAmount: bnIssuedClaimsAmount.toString(),
      lpShareAmount: bnLPSharesAmount.toString(),
      balance: token.balance?.toString(),
    })
  );

  return {
    underlyingAmount,
    targetAmount: bnTargetAmount,
    issuedClaimsAmount: bnIssuedClaimsAmount,
    lpShareAmount: bnLPSharesAmount,
  };
}

type RemoveLiquidityParams = {
  series: SeriesInitialized;
  lpShare: {
    amount: BigNumber;
    decimals: BigNumber | undefined;
  };
  underlyingDecimals: BigNumber | undefined;
  liquidityToTarget: boolean;
};

type RemoveLiquidityResult = {
  underlyingAmount: BigNumber | undefined;
  targetAmount: BigNumber | undefined;
};

export async function previewRemoveLiquidity({
  series,
  lpShare,
  underlyingDecimals,
  liquidityToTarget,
}: RemoveLiquidityParams): Promise<RemoveLiquidityResult> {
  const peripheryContract = await getContract("Periphery", true);
  const removeLiquidity = liquidityToTarget
    ? peripheryContract.callStatic.removeLiquidityToTarget
    : peripheryContract.callStatic.removeLiquidityToUnderlying;

  log.debug(
    "Calling `Periphery.removeLiquidity*` with:",
    JSON.stringify({
      adapter: series.adapter,
      maturity: series.maturity.unix(),
      amount: bnToEthers(lpShare.amount, lpShare.decimals).toString(),
      minAmountsOut: [0, 0],
      minAccepted: 0,
    })
  );

  // TODO: handle `removeLiquidity` when it return a `zBal` (Zero balance) as well,
  // which occurs when the Series is past maturity and the Periphery is unable to redeem the Zeros it removes frmo the pool.
  // This is an edge case and will only happen when zero redemption is "restricted".
  const { uBal, tBal } = await removeLiquidity(
    series.adapter,
    series.maturity.unix(),
    bnToEthers(lpShare.amount, lpShare.decimals).toString(),
    // Since we are using this to know the amount we're getting, this can be dummy values.
    // More info here:
    // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
    [0, 0],
    0
  );

  const targetAmount = ethersToBn(liquidityToTarget ? tBal : 0, series.decimals);
  const underlyingAmount = ethersToBn(liquidityToTarget ? 0 : uBal, underlyingDecimals?.toNumber());

  log.debug(
    "`Periphery.removeLiquidity*` returned:",
    JSON.stringify({
      underlyingAmount: underlyingAmount.toString(),
      targetAmount: targetAmount.toString(),
    })
  );

  return {
    underlyingAmount,
    targetAmount,
  };
}
