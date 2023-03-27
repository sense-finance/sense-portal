/** @jsxImportSource theme-ui */
import { Flex, Text } from "theme-ui";
import BigNumber from "bignumber.js";

import useAccountsStore from "@/stores/accounts";
import { useScale, useBalance, useRate, useProjectedRewards, usePortfolio } from "@/lib/hooks";
import * as PreviewTx from "@/components/PreviewTx";
import WithTooltip from "@/components/WithTooltip";
import Tooltip from "@/components/Tooltip";
import IssuanceCap from "@/components/IssuanceCap";
import { MATURITY_FORMAT } from "@/lib/constants";
import { Position, SeriesWithPool } from "@/types/models";
import { formatExtremeNumber, formatTargetSymbol, targetToTicker } from "@/lib/utils";
import { calculateYieldUntilMaturity } from "@/lib/api/chain";
import { ApyBreakdown } from "@/components/ApyBreakdown";
import TokenIcon from "@/components/TokenIcon";
import { FullValueTooltip } from "@/components/portfolio/Shared";

function accountStoreSelector(state) {
  return state.currentAccount?.address;
}

interface ReviewTransactionSectionProps {
  series: SeriesWithPool;
  wantsYTs: boolean;
  gainedAmount: BigNumber | undefined;
  targetRefunded: BigNumber | null | undefined;
  amount: BigNumber;
  effectiveImpliedRate?: BigNumber | null;
  impliedRateBefore?: BigNumber | null;
  impliedRateAfter?: BigNumber | null;
  selectedToken: { name: string };
}

const DEFAULT_POSITION = {
  balance: new BigNumber(0),
  position: new BigNumber(0),
  costBasis: new BigNumber(0),
  hasTransfers: false,
};

export function ReviewTransactionSection({
  series,
  wantsYTs,
  gainedAmount,
  targetRefunded,
  amount,
  effectiveImpliedRate,
  impliedRateBefore,
  impliedRateAfter,
  selectedToken,
}: ReviewTransactionSectionProps): JSX.Element {
  const userAddress = useAccountsStore(accountStoreSelector);

  const { rate: latestRate, error: rateError } = useRate(targetToTicker(series.targetName));
  const { balance: pTBalance } = useBalance(series?.pt, userAddress);
  const { balance: ytBalance } = useBalance(series?.yt, userAddress);
  const { balance: targetBalance } = useBalance(series?.target, userAddress);
  const { balance: underlyingBalance } = useBalance(series?.underlying, userAddress);
  const { portfolio } = usePortfolio(userAddress, series?.targetName);
  const { scale } = useScale(series);
  const { projectedRewards, error: projectedRewardsError } = useProjectedRewards(
    ytBalance ? ytBalance.plus(gainedAmount ?? new BigNumber(0)) : null,
    series
  );

  const tokenBalance = wantsYTs ? ytBalance : pTBalance;
  const isSwappingTarget = selectedToken.name === series.targetName;
  const underlyingRefunded = scale && targetRefunded?.times(scale);
  const underlyingAmount = isSwappingTarget ? scale && amount.times(scale) : amount;
  const underlyingSpent = underlyingRefunded && underlyingAmount?.minus(underlyingRefunded);
  const positions: Position[] = portfolio?.[wantsYTs ? "yt" : "pt"] ?? [];
  const relevantPosition =
    positions.find((p) => p.series.maturity.isSame(series?.maturity)) ?? DEFAULT_POSITION;

  const yieldUntilMaturity =
    (latestRate && latestRate.apyBase && calculateYieldUntilMaturity(latestRate.apyBase, series.maturity)) ??
    1;
  const oldYTYieldAtMaturity = relevantPosition.position.times(yieldUntilMaturity);
  const newYTYieldAtMaturity = gainedAmount
    ?.times(yieldUntilMaturity)
    .minus(gainedAmount)
    .plus(oldYTYieldAtMaturity);

  const oldPTYieldAtMaturity = relevantPosition.balance.minus(relevantPosition.costBasis);
  const newPTYieldAtMaturity =
    gainedAmount &&
    underlyingSpent &&
    (relevantPosition?.balance).minus(relevantPosition?.costBasis).plus(gainedAmount).minus(underlyingSpent);

  const apy = latestRate
    ? latestRate.apyDetails
      ? latestRate.apyDetails.apyBase + latestRate.apyDetails.apyReward
      : latestRate.apyBase ?? latestRate.apy
    : undefined;

  return (
    <div
      sx={{
        borderTop: "thin solid",
        borderBottom: "thin solid",
        borderColor: "border",
        pt: 3,
        pb: 4,
        mt: 4,
      }}
    >
      <Text as="h3" sx={{ variant: "styles.h3", color: "mutedNeutral" }}>
        Review Transaction
      </Text>
      <PreviewTx.Root sx={{ mt: 3 }}>
        {wantsYTs ? <IssuanceCap series={series} /> : undefined}
        <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
        {!isSwappingTarget && (
          <PreviewTx.Row
            title={`${series.underlyingName} Balance`}
            oldValue={underlyingBalance}
            newValue={underlyingBalance?.minus(amount)}
            unit={series.underlyingName}
          />
        )}
        {(isSwappingTarget || wantsYTs) && (
          <PreviewTx.Row
            title={
              wantsYTs ? (
                <WithTooltip
                  content={`You may recieve some leftover ${series.targetName} from flashloaning you into a larger YT position`}
                >
                  {formatTargetSymbol(series.targetName)} Balance
                </WithTooltip>
              ) : (
                `${formatTargetSymbol(series.targetName)} Balance`
              )
            }
            prefix={wantsYTs ? "at least " : ""}
            oldValue={targetBalance}
            newValue={
              targetBalance &&
              targetRefunded &&
              targetBalance.plus(targetRefunded).minus(isSwappingTarget ? amount : new BigNumber(0))
            }
            unit={formatTargetSymbol(series.targetName)}
          />
        )}
        <PreviewTx.Row
          title={`${wantsYTs ? "YT" : "PT"} Balance`}
          unit={`${wantsYTs ? "sY" : "sP"}-${formatTargetSymbol(series.targetName)}`}
          oldValue={tokenBalance}
          newValue={gainedAmount && tokenBalance?.plus(gainedAmount)}
        />

        <PreviewTx.InfoRow
          title={
            <WithTooltip
              content={
                wantsYTs
                  ? "The cost of your YTs in interest rate terms. Earning a higher variable APY will lead to a profitable YT position."
                  : `Earned on your principal investment in ${series.underlyingName} if your PTs are held until maturity`
              }
            >
              Fixed APY{wantsYTs ? " Paid" : ""}
            </WithTooltip>
          }
          value={
            effectiveImpliedRate === null
              ? "---"
              : effectiveImpliedRate
              ? formatExtremeNumber(effectiveImpliedRate)
              : undefined
          }
          unit="%"
        />

        <PreviewTx.Row
          title={
            <WithTooltip content="The impact your trade has on the market APY of this Space pool">
              Market APY
            </WithTooltip>
          }
          unit="%"
          oldValue={impliedRateBefore}
          newValue={impliedRateAfter}
          ignoreValueColor
        />

        <PreviewTx.InfoRow
          title={
            <WithTooltip content="Current APY of the YT’s yield-bearing asset. Includes the reward APY from token incentives, which is sourced from the DeFiLlama API (24 hr).">
              {formatTargetSymbol(series.targetName)} APY
            </WithTooltip>
          }
          value={
            latestRate ? (
              wantsYTs && latestRate.apyDetails ? (
                <ApyBreakdown
                  apyDetails={latestRate.apyDetails}
                  rewardTokens={latestRate.rewardTokens}
                  token={series.targetName}
                />
              ) : (
                apy?.toPrecision(3)
              )
            ) : rateError ? (
              "---"
            ) : undefined
          }
          unit={wantsYTs && latestRate?.apyDetails ? undefined : "%"}
        />

        {wantsYTs ? (
          <>
            <PreviewTx.Row
              title={
                <WithTooltip
                  content={`Your estimated yield if your YTs are held until maturity. Assumes the ${series.targetName} APY and any token emissions and price are held constant. Token reward data sourced from DeFi Llama API (24 hr).`}
                >
                  Est. Yield at Maturity
                </WithTooltip>
              }
              unit={series.underlyingName}
              oldValue={oldYTYieldAtMaturity}
              newValue={newYTYieldAtMaturity}
            />

            {projectedRewards && projectedRewards.length > 0 && !projectedRewardsError ? (
              <PreviewTx.InfoRow
                title=""
                value={projectedRewards.map((reward) => (
                  <Flex key={reward.token} sx={{ pt: 1, alignItems: "center" }}>
                    <Tooltip
                      side="bottom"
                      content={`The annualized projected ${reward.symbol} rewards for this position.`}
                      sx={{ p: "0.6rem" }}
                    >
                      <TokenIcon token={reward.symbol} scale={1.2} sx={{ mr: 1 }} />
                    </Tooltip>
                    <FullValueTooltip value={reward.amount}>
                      {reward.amount.toFormat(3)} {reward.symbol}
                    </FullValueTooltip>
                  </Flex>
                ))}
              />
            ) : null}
            <PreviewTx.NumberRow
              title={
                <WithTooltip
                  content={`Your estimated PnL if your YTs are held until maturity. Assumes the ${series.targetName} APY and any token emissions and price are held constant. Token reward data sourced from DeFi Llama API (24 hr).`}
                >
                  Est. PnL at Maturity
                </WithTooltip>
              }
              value={
                underlyingSpent?.eq(0)
                  ? new BigNumber(0)
                  : oldYTYieldAtMaturity && newYTYieldAtMaturity && underlyingSpent?.gt(0)
                  ? newYTYieldAtMaturity.minus(oldYTYieldAtMaturity).div(underlyingSpent).minus(1).times(100)
                  : undefined
              }
              unit="%"
              obfuscate={relevantPosition.hasTransfers}
            />

            <PreviewTx.NumberRow
              title={
                <WithTooltip
                  content={`Your estimated PnL if all of your YTs are held until maturity. Assumes the ${series.targetName} APY and any token emissions + price are held constant. Token reward data sourced from DeFi Llama API (24 hr).`}
                >
                  Est. Total PnL at Maturity
                </WithTooltip>
              }
              value={
                underlyingSpent?.eq(0) && relevantPosition.costBasis.eq(0)
                  ? new BigNumber(0)
                  : underlyingSpent && newYTYieldAtMaturity
                  ? newYTYieldAtMaturity
                      .div(underlyingSpent.plus(relevantPosition.costBasis))
                      .minus(1)
                      .times(100)
                  : undefined
              }
              unit="%"
              obfuscate={relevantPosition.hasTransfers}
            />
          </>
        ) : (
          <>
            <PreviewTx.Row
              title={
                <WithTooltip
                  content={`The amount of ${series.underlyingName} returned from redeeming your ${
                    series.targetName
                  } PTs on or after its maturity. (${series.maturity.format(MATURITY_FORMAT)})`}
                >
                  Position at Maturity
                </WithTooltip>
              }
              oldValue={relevantPosition.balance}
              newValue={gainedAmount && relevantPosition.balance.plus(gainedAmount)}
              unit={series.underlyingName}
            />

            <PreviewTx.Row
              title={
                <WithTooltip
                  content={`The amount of yield to earn if all your PTs are held until maturity. (${series.maturity.format(
                    MATURITY_FORMAT
                  )})`}
                >
                  Yield at Maturity
                </WithTooltip>
              }
              oldValue={oldPTYieldAtMaturity}
              newValue={newPTYieldAtMaturity}
              unit={series.underlyingName}
              obfuscate={relevantPosition.hasTransfers}
            />

            <PreviewTx.Row
              title={
                <WithTooltip
                  content={`Your total PnL if all your PTs are held until maturity. (${series.maturity.format(
                    MATURITY_FORMAT
                  )})`}
                >
                  Total PnL at Maturity
                </WithTooltip>
              }
              unit="%"
              oldValue={
                relevantPosition.costBasis.eq(0)
                  ? new BigNumber(0)
                  : relevantPosition.balance.div(relevantPosition.costBasis).minus(1).times(100)
              }
              newValue={
                underlyingSpent &&
                (relevantPosition.costBasis.plus(underlyingSpent).eq(0)
                  ? new BigNumber(0)
                  : gainedAmount &&
                    relevantPosition.balance
                      .plus(gainedAmount)
                      .div(relevantPosition.costBasis.plus(underlyingSpent))
                      .minus(1)
                      .times(100))
              }
              obfuscate={relevantPosition.hasTransfers}
            />
          </>
        )}
      </PreviewTx.Root>
    </div>
  );
}
