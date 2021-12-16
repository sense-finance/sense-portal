import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesInitialized, Pool } from "@/types/models";
import { ethersToBn } from "@/lib/bignumber";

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
