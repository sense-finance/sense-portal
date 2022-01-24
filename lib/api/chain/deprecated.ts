import BigNumber from "bignumber.js";
import { ethers } from "ethers";

import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { SeriesInitialized, Account } from "@/types/models";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { ethersToBn } from "@/lib/bignumber";

// Temporary dumping grounds for old position logic
// It may be needed in the future if we want to ensure our data is kept up to date

// export async function getAccruedYield(claimAddress: string): Promise<BigNumber> {
//   const claim = await getContractByAddressAndAbi(claimAddress, "Claim", true);
//   const accruedYield = await claim.callStatic.collect();
//
//   return ethersToBn(accruedYield, SENSE_FIXED_PRECISION);
// }

export async function calculatePurchasePriceZeros(
  series: SeriesInitialized,
  account: Account,
  decimals: number
): Promise<BigNumber> {
  const [periphery, spaceFactory, adapter] = await Promise.all([
    getContract("Periphery"),
    getContract("SpaceFactory"),
    getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
  ]);
  const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
  const space = await getContractByAddressAndAbi(spaceAddr, "Space");
  const poolId = await space.getPoolId();
  // ethers seems to encode Swapped.sig incorrectly by right-aligning
  // the topic instead of left-aligning, which means that it fails to find any
  // events. Encoding it manually works, so this is a stop-gap solution
  // until a fix is implemented in ethers.
  const [buys, sells] = await Promise.all([
    periphery.queryFilter(
      periphery.filters.Swapped(
        account.address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapTargetForZeros")]
        )
      )
    ),
    periphery.queryFilter(
      periphery.filters.Swapped(
        account.address,
        poolId,
        null,
        null,
        null,
        null,
        ethers.utils.defaultAbiCoder.encode(
          ["bytes4"],
          [periphery.interface.getSighash("swapZerosForTarget")]
        )
      )
    ),
  ]);

  const amountsIn = buys
    .map((s) => s.args && ethersToBn(s.args.amountIn, decimals))
    .filter((s) => !!s) as BigNumber[];
  const amountsOut = sells
    .map((s) => s.args && ethersToBn(s.args.amountOut, decimals).negated())
    .filter((s) => !!s) as BigNumber[];

  const scales = await Promise.all(
    buys
      .concat(sells)
      .map((s) =>
        adapter.callStatic
          .scale({ blockTag: s.blockNumber })
          .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION))
      )
  );

  return amountsIn
    .concat(amountsOut)
    .reduce((acc, amt, i) => acc.plus(amt.times(scales[i])), new BigNumber(0));
}

// async function calculatePurchasePriceClaims(
//   series: SeriesInitialized,
//   account: Account,
//   decimals: number
// ): Promise<BigNumber> {
//   const [periphery, spaceFactory, vault, adapter] = await Promise.all([
//     getContract("Periphery"),
//     getContract("SpaceFactory"),
//     getContract("Vault"),
//     getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
//   ]);
//   const spaceAddr = await spaceFactory.pools(series.adapter, series.maturity.unix());
//   const space = await getContractByAddressAndAbi(spaceAddr, "Space");
//   const poolId = await space.getPoolId();
//   const _buys = periphery.queryFilter(
//     periphery.filters.Swapped(
//       account.address,
//       poolId,
//       null,
//       null,
//       null,
//       null,
//       ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapTargetForClaims")])
//     )
//   );
//
//   const _sells = periphery.queryFilter(
//     periphery.filters.Swapped(
//       account.address,
//       poolId,
//       null,
//       null,
//       null,
//       null,
//       ethers.utils.defaultAbiCoder.encode(["bytes4"], [periphery.interface.getSighash("swapClaimsForTarget")])
//     )
//   );
//   const _sellsDuringAddLiquidityFromTarget = periphery.queryFilter(
//     periphery.filters.Swapped(
//       account.address,
//       poolId,
//       null,
//       null,
//       null,
//       null,
//       ethers.utils.defaultAbiCoder.encode(
//         ["bytes4"],
//         [periphery.interface.getSighash("addLiquidityFromTarget")]
//       )
//     )
//   );
//   const _sellsDuringAddLiquidityFromUnderlying = periphery.queryFilter(
//     periphery.filters.Swapped(
//       account.address,
//       poolId,
//       null,
//       null,
//       null,
//       null,
//       ethers.utils.defaultAbiCoder.encode(
//         ["bytes4"],
//         [periphery.interface.getSighash("addLiquidityFromUnderlying")]
//       )
//     )
//   );
//
//   const _positivePoolBalanceChanges = filterEventsBySender(
//     vault.queryFilter(vault.filters.PoolBalanceChanged(poolId, periphery.address, null, null, null)),
//     account.address
//   ).then((evts) => evts.filter((e) => e.args && e.args.deltas[0].gt(0)));
//
//   const [
//     buys,
//     sells,
//     sellsDuringAddLiquidityFromTarget,
//     sellsDuringAddLiquidityFromUnderlying,
//     positivePoolBalanceChanges,
//   ] = await Promise.all([
//     _buys,
//     _sells,
//     _sellsDuringAddLiquidityFromTarget,
//     _sellsDuringAddLiquidityFromUnderlying,
//     _positivePoolBalanceChanges,
//   ]);
//
//   const claimsPurchasedFromPeriphery = await Promise.all(
//     buys.map(async (buy) => {
//       if (!buy.args) return new BigNumber(0);
//       const scale = await adapter.callStatic.scale({ blockTag: buy.blockNumber });
//       const targetOutInUnderlying = ethersToBn(buy.args.amountOut, decimals).times(
//         ethersToBn(scale, SENSE_FIXED_PRECISION)
//       );
//       return ethersToBn(buy.args.amountIn, decimals).minus(targetOutInUnderlying);
//     })
//   );
//
//   const _claimsPurchasedDuringAddLiquidity = Promise.all(
//     positivePoolBalanceChanges.map(async (change) => {
//       if (!change.args) return new BigNumber(0);
//       const zeroIndex = change.args.tokens.findIndex((t: string) => t === series.zero);
//       const claimsAmt = change.args.deltas[zeroIndex];
//       const [scale, targetPerClaim] = await Promise.all([
//         adapter.callStatic.scale({ blockTag: change.blockNumber }),
//         getTargetPerClaim(series, { blockTag: change.blockNumber }),
//       ]);
//       return ethersToBn(claimsAmt, decimals)
//         .times(targetPerClaim)
//         .times(ethersToBn(scale, SENSE_FIXED_PRECISION));
//     })
//   );
//
//   const _claimsSoldFromPeriphery = Promise.all(
//     sells.map(async (sell) => {
//       if (!sell.args) return new BigNumber(0);
//       const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
//       const zerosOut = ethersToBn(sell.args.amountOut, decimals); // then joined to claims to produce zerosOut underlying
//       const targetIn = ethersToBn(sell.args.amountIn, decimals); // also the amount of target repaid at the end
//       return zerosOut.minus(targetIn.times(scale));
//     })
//   );
//
//   const _claimsSoldDuringAddLiquidity = Promise.all(
//     sellsDuringAddLiquidityFromTarget.concat(sellsDuringAddLiquidityFromUnderlying).map(async (sell) => {
//       if (!sell.args) return new BigNumber(0);
//       const scale = await adapter.callStatic.scale({ blockTag: sell.blockNumber });
//       const targetOutInUnderlying = ethersToBn(sell.args.amountOut, decimals).times(scale);
//       return ethersToBn(sell.args.amountIn, decimals).minus(targetOutInUnderlying);
//     })
//   );
//
//   const [claimsPurchasedDuringAddLiquidity, claimsSoldFromPeriphery, claimsSoldDuringAddLiquidity] =
//     await Promise.all([
//       _claimsPurchasedDuringAddLiquidity,
//       _claimsSoldFromPeriphery,
//       _claimsSoldDuringAddLiquidity,
//     ]);
//
//   const underlyingGainedFromSellingClaims = sum(claimsSoldFromPeriphery.concat(claimsSoldDuringAddLiquidity));
//
//   const underlyingSpentToPurchaseClaims = sum(
//     claimsPurchasedFromPeriphery.concat(claimsPurchasedDuringAddLiquidity)
//   );
//
//   return underlyingSpentToPurchaseClaims.minus(underlyingGainedFromSellingClaims);
// }
//
// async function getZero(
//   account: Account,
//   series: SeriesInitialized,
//   targetName: string
// ): Promise<Zero | undefined> {
//   const [balance, decimals] = await getBalance(series.zero, account.address);
//   if (balance.lte(0)) return undefined;
//   const [divider, zero, adapter] = await Promise.all([
//     getContract("Divider"),
//     getContractByAddressAndAbi(series.zero, "Token"),
//     getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
//   ]);
//   const [underlying, _scale, rateResponse, _redeemEvents] = await Promise.all([
//     adapter.underlying(),
//     adapter.callStatic.scale(),
//     fetch(`/api/v0.1/rates/${targetName}/latest`),
//     divider.queryFilter(divider.filters.ZeroRedeemed(series.adapter, series.maturity.unix(), null)),
//   ]);
//   const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
//   const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
//   const [underlyingName, rate, targetPerToken, totalPricePurchasedInUnderlying, _amountRedeemedUnderlying] =
//     await Promise.all([
//       underlyingContract.name(),
//       rateResponse.json(),
//       getTargetPerZero(series),
//       calculatePurchasePriceZeros(series, account, decimals.toNumber()),
//       Promise.all(
//         _redeemEvents.map(async (evt) => {
//           if (!evt.args) return new BigNumber(0);
//           const scale = await adapter.callStatic.scale({ blockTag: evt.blockNumber });
//           return ethersToBn(evt.args.redeemed, decimals.toNumber()).times(
//             ethersToBn(scale, SENSE_FIXED_PRECISION)
//           );
//         })
//       ),
//     ]);
//   const amountRedeemedUnderlying = sum(_amountRedeemedUnderlying);
//   const apy = rate.earn;
//   const totalSellPriceInUnderlying = targetPerToken.times(balance).times(scale);
//   const costBasis = totalPricePurchasedInUnderlying.minus(amountRedeemedUnderlying);
//   // const breakEvenPrice = costBasis.div(balance);
//   // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
//   const profitAndLoss = totalSellPriceInUnderlying
//     .minus(totalPricePurchasedInUnderlying)
//     .div(totalPricePurchasedInUnderlying)
//     .times(100);
//
//   return {
//     kind: "zero",
//     position: totalSellPriceInUnderlying,
//     futurePosition: balance,
//     costBasis,
//     profitAndLoss,
//     // This may be used again in the future.
//     // breakEvenApy,
//     apy,
//     target: targetName,
//     underlying: underlyingName,
//     maturity: series.maturity,
//     series,
//     balance,
//     address: zero.address,
//   };
// }
//
// async function getClaim(
//   account: Account,
//   series: SeriesInitialized,
//   targetName: string
// ): Promise<Claim | undefined> {
//   const [balance, decimals] = await getBalance(series.claim, account.address);
//   if (balance.lte(0)) return undefined;
//
//   const [adapter, divider] = await Promise.all([
//     getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
//     getContract("Divider"),
//   ]);
//   const [underlying, _scale, rateResponse, collectEvents] = await Promise.all([
//     adapter.underlying(),
//     adapter.callStatic.scale(),
//     fetch(`/api/v0.1/rates/${targetName}/latest`),
//     filterEventsBySender(
//       divider.queryFilter(divider.filters.Collected(series.adapter, series.maturity.unix(), null)),
//       account.address
//     ),
//   ]);
//   const scale = ethersToBn(_scale, SENSE_FIXED_PRECISION);
//   const underlyingContract = await getContractByAddressAndAbi(underlying, "Token");
//   const [
//     underlyingName,
//     rate,
//     targetPerClaim,
//     totalPricePurchasedInUnderlying,
//     accruedYield,
//     pastYieldCollected,
//   ] = await Promise.all([
//     underlyingContract.name(),
//     rateResponse.json(),
//     getTargetPerClaim(series),
//     calculatePurchasePriceClaims(series, account, decimals.toNumber()),
//     getAccruedYield(series.claim).catch(() => undefined),
//     Promise.all(
//       collectEvents.map(async (e) => {
//         if (!e.args) return new BigNumber(0);
//         const collected = ethersToBn(e.args?.collected, decimals.toNumber());
//         const scale = await adapter.callStatic.scale({ blockTag: e.blockNumber });
//         return collected.times(ethersToBn(scale, SENSE_FIXED_PRECISION));
//       })
//     ),
//   ]);
//   const apy = rate.earn;
//   const totalPastYieldCollected = sum(pastYieldCollected);
//   const costBasis = totalPricePurchasedInUnderlying.minus(totalPastYieldCollected);
//   const totalSellPriceInUnderlying = targetPerClaim.times(balance).times(scale);
//   const position = targetPerClaim
//     .times(balance)
//     .plus(accruedYield ?? new BigNumber(0))
//     .times(scale);
//   const _t = series.maturity.diff(dayjs(), "s") / ONE_YEAR_SECONDS;
//   const _y = (1 + apy / 100) ** _t;
//   const futurePosition = position.times(_y);
//   // const breakEvenPrice = new BigNumber(1).minus(totalPricePurchasedInUnderlying.div(balance));
//   // const breakEvenApy = getImpreciseImpliedRate(breakEvenPrice, new BigNumber(1), series.maturity);
//   const profitAndLoss = totalSellPriceInUnderlying
//     .minus(totalPricePurchasedInUnderlying)
//     .div(totalPricePurchasedInUnderlying)
//     .times(100);
//
//   return {
//     kind: "claim",
//     position,
//     futurePosition,
//     costBasis,
//     profitAndLoss,
//     // This may be used again in the future.
//     // breakEvenApy,
//     accruedPastYield: totalPastYieldCollected,
//     target: targetName,
//     underlying: underlyingName,
//     maturity: series.maturity,
//     series,
//     apy,
//     accruedYieldInTarget: accruedYield,
//     accruedYieldInUnderlying: accruedYield && accruedYield.times(scale),
//     balance,
//     address: series.claim,
//   };
// }

// Returns all positions owned by `account` on `series`.
// @param account - the account to fetch positions for
// @param series - the event emitted when the series was initalized
//
// @returns Promise<Position[]> - the positions
// export async function getPositions(account: Account, series: SeriesInitialized): Promise<Position[]> {
//   const target = await getContractByAddressAndAbi(series.target, "Token");
//   const targetName = await target.name();
//
//   const positions = await Promise.all([
//     getClaim(account, series, targetName),
//     getZero(account, series, targetName),
//     getPoolPosition(account, series),
//   ]);
//
//   return positions.filter((p) => !!p) as Position[];
// }
//
// export async function getPoolPosition(
//   account: Account,
//   series: SeriesInitialized
// ): Promise<LPShare | undefined> {
//   const [lpBalance, lpDecimals] = await getContract("PoolManager").then((pm) =>
//     pm
//       .sPools(series.adapter, series.maturity.unix())
//       .then((poolAddr: string) => getBalance(poolAddr, account.address))
//   );
//   if (lpBalance.lte(0)) return undefined;
//
//   const [periphery, vault, target, adapter, pool, zeroSpotPrice] = await Promise.all([
//     getContract("Periphery"),
//     getContract("Vault"),
//     getContractByAddressAndAbi(series.target, "Token"),
//     getContractByAddressAndAbi(series.adapter, "BaseAdapter"),
//     getPool(series),
//     getTargetPerZero(series),
//   ]);
//
//   const [lpTotalSupply, totalSellPriceInUnderlying, tDecimals, issuanceFee, currScale] = await Promise.all([
//     getTotalSupply(pool.address),
//     periphery.callStatic
//       .removeLiquidityToUnderlying(
//         series.adapter,
//         series.maturity.unix(),
//         bnToEthers(lpBalance, lpDecimals),
//         [0, 0],
//         0
//       )
//       .then((sellPrice) => ethersToBn(sellPrice, lpDecimals.toNumber()))
//       .catch(() => undefined), // occurs when we don't have approval
//     target.decimals(),
//     adapter.ifee().then((f: ethers.BigNumber) => ethersToBn(f, SENSE_FIXED_PRECISION)),
//     adapter.callStatic.scale().then((s) => ethersToBn(s, SENSE_FIXED_PRECISION)),
//   ]);
//
//   const targetsPurchasedInUnderlying = await filterEventsBySender(
//     vault.queryFilter(vault.filters.PoolBalanceChanged(pool.id, periphery.address, null, null, null)),
//     account.address
//   ).then((changes) =>
//     Promise.all(
//       changes.map(async (c) => {
//         if (!c.args) return new BigNumber(0);
//
//         const scale = await adapter.callStatic
//           .scale({ blockTag: c.blockNumber })
//           .then((s) => ethersToBn(s, SENSE_FIXED_PRECISION));
//         const targetIndex = c.args.tokens.findIndex((t: string) => t === series.target);
//         const targetDelta = ethersToBn(c.args.deltas[targetIndex], tDecimals);
//         const zeroDelta = ethersToBn(c.args.deltas[1 - targetIndex], tDecimals);
//         // We can calculate the number of target t used to issue zeros z, as follows:
//         // z = (t - (fee * t)) * scale
//         // z / scale = (1 - fee) * t
//         // t = z / scale * (1 / (1 - fee))
//         const zerosToTarget = zeroDelta
//           .div(scale)
//           .times(new BigNumber(1).div(new BigNumber(1).minus(issuanceFee)));
//
//         return targetDelta.plus(zerosToTarget).times(scale);
//       })
//     )
//   );
//
//   const totalPricePurchasedInUnderlying = sum(targetsPurchasedInUnderlying);
//   const share = lpBalance.div(lpTotalSupply).times(100);
//   const position = pool.target.balance
//     .plus(pool.zero.balance.times(zeroSpotPrice))
//     .div(lpTotalSupply)
//     .times(lpBalance)
//     .times(currScale);
//   const costBasis = totalPricePurchasedInUnderlying;
//   const profitAndLoss =
//     totalSellPriceInUnderlying &&
//     totalSellPriceInUnderlying
//       .minus(totalPricePurchasedInUnderlying)
//       .div(totalPricePurchasedInUnderlying)
//       .times(100);
//
//   return {
//     kind: "lpshare",
//     share,
//     maturity: series.maturity,
//     series: series,
//     address: pool.address,
//     underlying: pool.underlying.name,
//     target: pool.target.name,
//     costBasis,
//     profitAndLoss,
//     position,
//     balance: lpBalance,
//     pool,
//   };
// }
