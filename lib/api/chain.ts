import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import invariant from "tiny-invariant";

import { dayjs } from "@/lib/dayjs";
import { getContract, getContractByAddressAndAbi, findAddress } from "@/lib/contracts";
import { SeriesInitialized, Position, Account, Pool, Claim } from "@/types/models";
import { getNetwork } from "@/lib/network";
import { FALLBACK_DECIMALS, ONE_YEAR_SECONDS } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";

export async function getPools(series: SeriesInitialized[]): Promise<Pool[]> {
  const [vault, spaceFactory] = await Promise.all([getContract("Vault"), getContract("SpaceFactory")]);
  const poolContracts = await Promise.all(
    series.map((s) =>
      spaceFactory
        .pools(s.adapter, s.maturity.unix())
        .then((addr: string) => getContractByAddressAndAbi(addr, "IBasePool"))
    )
  );

  const pools = await Promise.all(
    poolContracts.map(async (pool, i) => {
      const s = series[i];

      const [id, adapter] = await Promise.all([
        pool.getPoolId(),
        getContractByAddressAndAbi(s.adapter, "BaseAdapter"),
      ]);

      const tokenBalances = await vault.getPoolTokens(id);
      const zIndex = tokenBalances.tokens.findIndex((t: string) => t.toLowerCase() === s.zero.toLowerCase());
      invariant(zIndex !== -1, "Could not find token that matches zero in pool");

      const tIndex = 1 - zIndex;
      const [target, zero, underlyingAddress] = await Promise.all([
        getContractByAddressAndAbi(s.target, "Token"),
        getContractByAddressAndAbi(s.zero, "Token"),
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
        series: s,
        tvl,
      };
    })
  );

  return pools;
}

export async function getSenseSupportedTargets(): Promise<Set<string>> {
  const series = await getSeries({ onlyActive: true });
  const names = await Promise.all(
    series.map((s) => getContractByAddressAndAbi(s.target, "Token").then((t) => t.name()))
  );
  return new Set(names);
}

export async function getWalletBalance(
  tokens: string[],
  user?: string
): Promise<{ [token: string]: BigNumber }> {
  if (!user) return {};

  const network = getNetwork();
  const balances = await Promise.all(
    tokens.map((t) => findAddress(t, network).then((a) => getBalance(a, user)))
  );
  return balances.reduce((acc, [balance, _decimals], i) => {
    const symbol = tokens[i];
    acc[symbol] = balance;
    return acc;
  }, {});
}

export async function getTotalSupply(tokenAddress: string): Promise<BigNumber> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [decimals, totalSupply] = await Promise.all([contract.decimals(), contract.totalSupply()]);

  const bnTotalSupply = ethersToBn(totalSupply);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return bnTotalSupply.div(new BigNumber(10).pow(bnDec));
}

export async function getBalance(tokenAddress: string, user?: string): Promise<[BigNumber, BigNumber]> {
  const contract = await getContractByAddressAndAbi(tokenAddress, "Token");
  const [balance, decimals] = await Promise.all([contract.balanceOf(user), contract.decimals()]);
  const bnBalance = ethersToBn(balance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnBalance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function getAllowance(
  accountAddress: string,
  tokenAddress: string
): Promise<[BigNumber, BigNumber]> {
  const [periphery, contract] = await Promise.all([
    getContract("Periphery"),
    getContractByAddressAndAbi(tokenAddress, "Token"),
  ]);
  const [allowance, decimals] = await Promise.all([
    contract.allowance(accountAddress, periphery.address),
    contract.decimals(),
  ]);

  const bnAllowance = ethersToBn(allowance);
  const bnDec = ethersToBn(decimals ?? FALLBACK_DECIMALS);

  return [bnAllowance.div(new BigNumber(10).pow(bnDec)), bnDec];
}

export async function approveAllowance(tokenAddress: string): Promise<any> {
  const periphery = await getContract("Periphery");
  const token = await getContractByAddressAndAbi(tokenAddress, "Token", true);

  return token.approve(periphery.address, ethers.constants.MaxUint256);
}

export async function getClaimPriceInTarget(series: SeriesInitialized): Promise<BigNumber> {
  const [claimsIssuedPerTarget, targetPerZero] = await Promise.all([
    getClaimsPerTarget(series),
    getZeroPriceInTarget(series),
  ]);
  // let c := (1 - fee) * scale = claimsIssuedPerTarget
  // 1 target = c claims + c zeros
  // 1 / c target = 1 claims + 1 zeros
  // 1 zero sells for targetPerZero targets, so: 1 / c target = 1 claims + targetPerZero target
  // 1 / c - targetPerZero target = (1 - c * targetPerZero) / c target = 1 claims
  // 1 target = (c / (1 - c * targetPerZero)) claims
  const claimPerTarget = claimsIssuedPerTarget.div(
    new BigNumber(1).minus(claimsIssuedPerTarget.times(targetPerZero))
  );
  return claimPerTarget;
}

export async function getTargetPriceInClaims(series: SeriesInitialized): Promise<BigNumber> {
  const claimInTarget = await getClaimPriceInTarget(series);
  return new BigNumber(1).div(claimInTarget);
}

export async function getTargetPriceInZeros(series: SeriesInitialized): Promise<BigNumber> {
  const zeroInTarget = await getZeroPriceInTarget(series);
  return new BigNumber(1).div(zeroInTarget);
}

export async function getZeroPriceInTarget(series: SeriesInitialized): Promise<BigNumber> {
  const [spaceFactory, vault] = await Promise.all([getContract("SpaceFactory"), getContract("Vault")]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  const { balances, tokens } = await vault.getPoolTokens(poolId);
  const zeroIndex = tokens.findIndex((t: string) => t === series.zero);
  const amountIn = ethers.utils.parseEther("0.001");
  const request = {
    kind: 0, // 0 corresponds to the `GIVEN_IN` swap type
    tokenIn: series.zero,
    tokenOut: series.target,
    amount: amountIn,
    poolId,
    // Space doesn't directly use any of the following data from `SwapRequest`,
    // so the values don't matter as much, but we need to fill them so that
    // ethers can encode the params correctly
    lastChangeBlock: 0,
    from: ethers.constants.AddressZero,
    to: ethers.constants.AddressZero,
    userData: "0x",
  };

  const _reservesTokenIn = balances[zeroIndex];
  const _reservesTokenOut = balances[1 - zeroIndex];
  const amountOut = await space.callStatic.onSwap(request, _reservesTokenIn, _reservesTokenOut);

  return ethersToBn(amountOut).div(ethersToBn(amountIn));
}

// Returns the amount of claims issued per target, after fees
export async function getClaimsPerTarget(series: SeriesInitialized): Promise<BigNumber> {
  const divider = await getContract("Divider");
  const targetIn = ethers.utils.parseEther("1");
  const claimsOut = await divider.callStatic.issue(series.adapter, series.maturity.unix(), targetIn);
  return ethersToBn(claimsOut).div(ethersToBn(targetIn));
}

// Function to get the initialized series from the `Divider` contract.
// @param onlyActive - whether or not to only fetch series that have not yet matured.
// @param target -  the name of the target token, or leave empty for all series
//
// @returns Promise<SeriesInitialized[]> - the initialized series
export async function getSeries({
  onlyActive,
  target,
}: {
  onlyActive: boolean;
  target?: string;
}): Promise<SeriesInitialized[]> {
  const divider = await getContract("Divider");
  const address = target ? await findAddress(target, getNetwork()) : null;
  const eventFilter = divider.filters.SeriesInitialized(null, null, null, null, null, address);
  const series = await divider.queryFilter(eventFilter);
  return series.reduce<SeriesInitialized[]>((acc, s) => {
    const d = s.decode?.(s.data, s.topics);
    const maturity = dayjs.unix(d.maturity.toNumber());
    const now = dayjs();
    if (onlyActive && maturity.isBefore(now)) {
      return acc;
    } else {
      const series = { ...d, maturity };
      acc.push(series);
      return acc;
    }
  }, []);
}

function getAnnualDiscountRate(fv: number, pv: number, t: number): number {
  return (fv / pv) ** (1 / t) - 1;
}

export function getImpreciseImpliedRate(priceInUnderlying: BigNumber, maturity: dayjs.Dayjs): BigNumber {
  return new BigNumber(
    getAnnualDiscountRate(
      1,
      priceInUnderlying.toNumber(),
      (maturity.unix() - dayjs().unix()) / ONE_YEAR_SECONDS
    )
  ).times(100);
}

export async function getAccruedYield(claim: Claim): Promise<[BigNumber, BigNumber]> {
  const [claimContract, adapter] = await Promise.all([
    getContractByAddressAndAbi(claim.address, "Claim", true),
    getContractByAddressAndAbi(claim.series.adapter, "BaseAdapter"),
  ]);

  const [accruedYield, targetToUnderlying] = await Promise.all([
    claimContract.callStatic.collect(),
    adapter.callStatic.scale(),
  ]);

  const bnAccruedYield = ethersToBn(accruedYield);
  // TODO: We may have to adjust the precision of the accrued yield. i.e. divide by the precision of "target".
  return [bnAccruedYield, bnAccruedYield.times(ethersToBn(targetToUnderlying))];
}

async function getPosition(
  kind: "zero" | "claim",
  account: Account,
  series: SeriesInitialized,
  targetName: string
): Promise<Position> {
  const [position, adapter, price] = await Promise.all([
    getContractByAddressAndAbi(series[kind], "Token"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
    getZeroPriceInTarget(series),
  ]);
  const [cDecimals, cBalance, underlying, scale, rateResponse] = await Promise.all([
    position.decimals(),
    position.balanceOf(account.address),
    adapter.underlying(),
    adapter.callStatic.scale(),
    fetch(`/api/v0.1/rates/${targetName}/latest`),
  ]);

  const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
  const [underlyingName, rate] = await Promise.all([underlyingContract.name(), rateResponse.json()]);
  const balance = ethersToBn(cBalance, cDecimals);
  const apy = rate.earn;
  const impreciseImpliedRate = getImpreciseImpliedRate(price.times(scale), series.maturity);

  return {
    kind,
    target: targetName,
    maturity: series.maturity,
    balance,
    apy,
    impreciseImpliedRate,
    series,
    address: position.address,
    underlying: underlyingName,
  };
}

// Returns all positions owned by `account` on `series`.
// @param account - the account to fetch positions for
// @param series - the event emitted when the series was initalized
//
// @returns Promise<Position[]> - the positions
export async function getPositions(account: Account, series: SeriesInitialized): Promise<Position[]> {
  const target = await getContractByAddressAndAbi(series.target, "Token");
  const targetName = await target.name();

  const [claim, zero] = await Promise.all([
    getPosition("claim", account, series, targetName),
    getPosition("zero", account, series, targetName),
  ]);
  const positions: Position[] = [];
  if (claim.balance.gt(0)) {
    positions.push(claim);
  }
  if (zero.balance.gt(0)) {
    positions.push(zero);
  }

  return positions;
}
