import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesInitialized, Pool } from "@/types/models";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("pool.ts");

export async function getPool(series: SeriesInitialized): Promise<Pool> {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const pool = await spaceFactory
    .pools(series.adapter, series.maturity.unix())
    .then((addr: string) => getContractByAddressAndAbi(addr, "IBasePool"));
  const [id, adapter] = await Promise.all([
    pool.getPoolId(),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const tokenBalances = await vault.getPoolTokens(id);
  const zIndex = tokenBalances.tokens.findIndex((t: string) => t.toLowerCase() === series.zero.toLowerCase());
  invariant(zIndex !== -1, "Could not find token that matches zero in pool");

  const tIndex = 1 - zIndex;
  const [target, zero, underlyingAddress] = await Promise.all([
    getContractByAddressAndAbi(series.target, "Token"),
    getContractByAddressAndAbi(series.zero, "Token"),
    adapter.underlying(),
  ]);
  const [underlyingContract, targetName, targetDecimals, zeroDecimals] = await Promise.all([
    getContractByAddressAndAbi(underlyingAddress, "Token"),
    target.name(),
    target.decimals(),
    zero.decimals(),
  ]);

  const [underlyingName, price] = await Promise.all([
    underlyingContract.name(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  const targetBalance = ethersToBn(tokenBalances.balances[tIndex], targetDecimals);
  const zeroBalance = ethersToBn(tokenBalances.balances[zIndex], zeroDecimals);
  let tvl: BigNumber | undefined = undefined;
  if (price.ok) {
    const body = await price.json();
    // FIXME: not correct, because we still need to multiply zeroBalance
    // by the spot price.
    tvl = zeroBalance.plus(targetBalance).times(body.price);
  }
  return {
    id,
    address: pool.address,
    target: {
      name: targetName,
      address: target.address,
      balance: targetBalance,
    },
    zero: {
      address: series.zero,
      balance: zeroBalance,
    },
    underlying: {
      name: underlyingName,
      address: underlyingAddress,
    },
    series,
    tvl,
  };
}

export async function getPools(series: SeriesInitialized[]): Promise<Pool[]> {
  return Promise.all(series.map(getPool));
}

export async function getIssuanceFee(pool: Pool): Promise<BigNumber> {
  const [adapter, target] = await Promise.all([
    getContractByAddressAndAbi(pool.series.adapter, "BaseAdapter"),
    getContractByAddressAndAbi(pool.target.address, "Token"),
  ]);
  const [issuanceFee, targetDecimals] = await Promise.all([adapter.ifee(), target.decimals()]);

  return ethersToBn(issuanceFee, targetDecimals);
}

type AddLiquidityParams = {
  pool: Pool;
  token: {
    idx: number;
    balance: BigNumber | undefined;
    amount: BigNumber;
    decimals: BigNumber | undefined;
  };
  claimDecimals: BigNumber | undefined;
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
  pool,
  token,
  mode,
  claimDecimals,
  lpShareDecimals,
}: AddLiquidityParams): Promise<PreviewAddLiquidityResult> {
  const [peripheryContract, adapterContract] = await Promise.all([
    getContract("Periphery", true),
    getContractByAddressAndAbi(pool.series.adapter, "BaseAdapter"),
  ]);

  const addLiquidity =
    token.idx === 0
      ? peripheryContract.callStatic.addLiquidityFromTarget
      : peripheryContract.callStatic.addLiquidityFromUnderlying;

  log.debug(
    "Calling `Periphery.addLiquidity*` with:",
    JSON.stringify({
      adapter: pool.series.adapter,
      maturity: pool.series.maturity.unix(),
      amount: bnToEthers(token.amount, token.decimals).toString(),
      mode: mode ? "sell claims" : "hodl claims",
    })
  );

  const [targetAmount, issuedClaimsAmount, lpShareAmount] = await addLiquidity(
    pool.series.adapter,
    pool.series.maturity.unix(),
    bnToEthers(token.amount, token.decimals),
    mode
  );

  const bnTargetAmount = token.balance?.minus(ethersToBn(targetAmount, token.decimals?.toNumber()));
  const bnIssuedClaimsAmount = ethersToBn(issuedClaimsAmount, claimDecimals?.toNumber());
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
  pool: Pool;
  lpShare: {
    amount: BigNumber;
    decimals: BigNumber | undefined;
  };
  targetDecimals: BigNumber | undefined;
  underlyingDecimals: BigNumber | undefined;
  liquidityToTarget: boolean;
};

type RemoveLiquidityResult = {
  underlyingAmount: BigNumber | undefined;
  targetAmount: BigNumber | undefined;
};

export async function previewRemoveLiquidity({
  pool,
  lpShare,
  targetDecimals,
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
      adapter: pool.series.adapter,
      maturity: pool.series.maturity.unix(),
      amount: bnToEthers(lpShare.amount, lpShare.decimals).toString(),
      minAmountsOut: [0, 0],
      minAccepted: 0,
    })
  );

  const targetOrUnderlyingFromSpace = await removeLiquidity(
    pool.series.adapter,
    pool.series.maturity.unix(),
    bnToEthers(lpShare.amount, lpShare.decimals).toString(),
    // Since we are using this to know the amount we're getting, this can be dummy values.
    // More info here:
    // https://github.com/balancer-labs/docs-developers/blob/main/resources/joins-and-exits/pool-exits.md#minamountsout
    [0, 0],
    0
  );

  const targetAmount = ethersToBn(
    liquidityToTarget ? targetOrUnderlyingFromSpace : 0,
    targetDecimals?.toNumber()
  );
  const underlyingAmount = ethersToBn(
    liquidityToTarget ? 0 : targetOrUnderlyingFromSpace,
    underlyingDecimals?.toNumber()
  );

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
