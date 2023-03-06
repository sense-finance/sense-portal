/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState, ReactElement } from "react";
import { useSWRConfig } from "swr";
import { Box, Flex, Spinner, ThemeUIStyleObject, Text } from "theme-ui";
import * as RadioGroup from "@radix-ui/react-radio-group";
import Skeleton from "react-loading-skeleton";
import BigNumber from "bignumber.js";

import TokenSelector from "@/components/TokenSelector";
import Icon from "@/components/Icon";
import InfoBox from "@/components/InfoBox";
import Button from "@/components/Button";
import Input from "@/components/Input";
import TabHeader from "@/components/TabHeader";
import useAccountsStore from "@/stores/accounts";
import {
  useAllowance,
  useActiveSeries,
  useBigNumberInput,
  useScale,
  useBalance,
  useTokenPrices,
  useSwapToPTorYTPreview,
  useValidTokenTender,
  useImpliedRateChange,
  useRate,
  useProjectedRewards,
  usePortfolio,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { getContract } from "@/lib/contracts";
import { bnToEthers } from "@/lib/bignumber";
import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import * as Select from "@/components/Select";
import WithTooltip from "@/components/WithTooltip";
import Tooltip from "@/components/Tooltip";
import IssuanceCap from "@/components/IssuanceCap";
import SlippageOptions from "@/components/SlippageOptions";
import { SettingsMenu } from "@/components/SettingsMenu";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  DEFAULT_SLIPPAGE,
  DEPRECATED_ADAPTERS,
  DEPRECATED_SERIES,
  MATURITY_FORMAT,
  MIN_YT_BUY_INPUT_AMOUNT,
  PRICE_IMPACT_LIMIT_PC,
  WETH_ADDR,
} from "@/lib/constants";
import { Position, SeriesWithPool } from "@/types/models";
import { formatExtremeNumber, formatTargetSymbol, getSeriesId, targetToTicker } from "@/lib/utils";
import { Alert } from "@/components/Alert";
import * as Accordion from "@/components/Accordion";
import { calculateYieldUntilMaturity, getImpreciseImpliedRate } from "@/lib/api/chain";
import { chainApi } from "@/lib/api";
import { PTsFaq, YTsFaq } from "@/components/Faqs";
import { ApyBreakdown } from "@/components/ApyBreakdown";
import TokenIcon from "@/components/TokenIcon";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import { AdapterAndMaturityInfo } from "./Shared";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { getQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { generatePermit } from "@/lib/permit2";

const log = globalLog.getLogger("TradeForm.tsx");

export type TradeType = "long" | "short";

export function isValidTradeType(action: string): boolean {
  return ["long", "short"].includes(action);
}

const getFormCopy = (
  type: TradeType,
  impliedRate?: BigNumber | null,
  series?: SeriesWithPool
): ReactElement => {
  const underlying = series?.underlyingName ? series.underlyingName : <Skeleton width={30} height={14} />;
  const formattedImpliedRate = formatExtremeNumber(impliedRate ?? new BigNumber(0));
  const impliedRateElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {impliedRate ? `${formattedImpliedRate}%` : <Skeleton width={30} height={14} />}
    </span>
  );

  switch (type) {
    case "long":
      return (
        <InfoBox sx={{ mt: 3 }}>
          <p>
            <Text sx={{ fontWeight: "bold" }}>
              Buy YTs at a fixed APY up front, and earn a variable APY until maturity.
            </Text>
          </p>
          <p>
            When YTs are <Text sx={{ fontWeight: "bold" }}>held until maturity</Text>, you will{" "}
            <Text sx={{ fontWeight: "bold" }}>profit</Text> if the avg. variable APY is greater than the fixed
            APY, {impliedRateElement}.
          </p>
          <p>
            Subject to liquidity, you can <Text sx={{ fontWeight: "bold" }}>sell YTs before maturity</Text>.
          </p>
          <p>
            <Text sx={{ fontWeight: "bold" }}>At any point</Text>, you can collect variable past yield from
            YTs.
          </p>
        </InfoBox>
      );
    case "short":
      return (
        <>
          <InfoBox sx={{ mt: 3 }}>
            <p>
              <Text sx={{ fontWeight: "bold" }}>Buy PTs to short the future fixed rate.</Text> Exit after the
              market falls to earn a profit.
            </p>

            <p>
              <Text sx={{ fontStyle: "italic" }}>Optional:</Text> Buy PTs and{" "}
              <Text sx={{ fontWeight: "bold" }}>hold them until maturity</Text> to earn a fixed APY of{" "}
              {impliedRateElement} in {underlying ? underlying : <Skeleton width={30} height={14} />}.{" "}
              <Text sx={{ fontWeight: "bold" }}>At or after maturity</Text>, redeem PTs to realize the fixed
              APY.
            </p>
          </InfoBox>
        </>
      );
  }
};

type TradeRadioItemProps = {
  tradeType: TradeType;
  selected: boolean;
};

function TradeRadioItem({
  tradeType,
  selected,
  children,
}: React.PropsWithChildren<TradeRadioItemProps>): JSX.Element {
  return (
    <RadioGroup.Item
      value={tradeType}
      sx={{
        border: "none",
        p: 0,
        borderRadius: "0",
        backgroundColor: "transparent",
        "&:not(:first-of-type)": { pl: 2 },
      }}
    >
      <TabHeader selected={selected}>{children}</TabHeader>
    </RadioGroup.Item>
  );
}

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

function ReviewTransactionSection({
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

const DEFAULT_SELECTED_TOKEN = {
  name: "token",
  value: "target",
  address: "0x0000000000000000000000000000000000000000",
  balance: new BigNumber(0),
  decimals: 18,
};

type TradeFormProps = {
  target: string;
  defaultTradeType?: TradeType;
  defaultMaturity?: number;
  sx?: ThemeUIStyleObject;
};

export default function TradeForm({
  target,
  defaultTradeType,
  defaultMaturity,
  ...props
}: TradeFormProps): JSX.Element {
  const { series } = useActiveSeries(target);
  const [selectedSeriesIndex, setSelectedSeriesIndex] = useState(0);
  const selectedSeries = series && series[selectedSeriesIndex];
  const [tradeType, setTradeType] = useState(defaultTradeType || "short");
  useEffect(() => {
    if (defaultMaturity && series) {
      setSelectedSeriesIndex(series.findIndex((s) => s.maturity.unix() === defaultMaturity));
    }
  }, [defaultMaturity, series]);

  const [isPurchasePending, toggleIsPurchasePending] = useReducer((prevPending) => !prevPending, false);
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: adapterTargetBalance } = useBalance(selectedSeries?.target, selectedSeries?.adapter);

  const { tokens, mutate: mutateTokenBalances } = useValidTokenTender(selectedSeries, userAddress);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(1);
  const selectedToken = tokens[selectedTokenIdx] || DEFAULT_SELECTED_TOKEN;
  function handleTokenChange(val: string) {
    const idx = tokens.findIndex((t) => t.name === val);
    if (idx >= 0) setSelectedTokenIdx(idx);
  }

  const isSwappingTarget = !selectedSeries || selectedToken.name === selectedSeries.targetName;

  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress);

  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));

  const formattedMaturity = selectedSeries && selectedSeries.maturity.format("MMM Do, YY");
  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    !!selectedSeries?.adapterMeta.verified
  );
  const { scale } = useScale(selectedSeries);
  const wantsYTs = tradeType === "long";
  const { tokenOut: gainedAmount, targetOut: targetRefunded } = useSwapToPTorYTPreview(
    selectedSeries?.pool,
    selectedSeries,
    amount,
    selectedToken,
    wantsYTs
  );

  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const targetAmount = scale && (isSwappingTarget ? amount : amount.div(scale));
  const { ptPerTarget, targetPerPT, ytPerTarget } = useTokenPrices(selectedSeries);
  const _ptPerTarget =
    !targetAmount || targetAmount.isZero()
      ? ptPerTarget
      : targetAmount && gainedAmount !== null
      ? gainedAmount?.div(targetAmount)
      : undefined;
  const _ytPerTarget =
    !targetAmount || targetAmount.isZero()
      ? ytPerTarget
      : targetAmount && targetRefunded && gainedAmount && gainedAmount !== null
      ? gainedAmount.div(targetAmount.minus(targetRefunded))
      : undefined;

  const tPerTarget = wantsYTs ? _ytPerTarget : _ptPerTarget;
  const tPerTargetOrUnderlying = isSwappingTarget ? tPerTarget : scale && tPerTarget?.div(scale);
  const formattedGainedAmount = gainedAmount && !gainedAmount.isZero() ? gainedAmount.toFormat(4) : "";
  const targetDelta = wantsYTs ? targetRefunded?.negated() : targetAmount;
  const ptDelta = wantsYTs ? gainedAmount : gainedAmount?.negated();
  const {
    impliedRateBefore,
    impliedRateAfter,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    selectedSeries,
    selectedSeries?.pool,
    targetDelta,
    ptDelta ?? new BigNumber(0),
    new BigNumber(0)
  );

  const underlyingAmount = scale && isSwappingTarget ? amount.times(scale) : amount;
  const underlyingRefunded = scale && targetRefunded?.times(scale);
  const spotUnderlyingPerPT = scale && targetPerPT?.times(scale);
  const ptPriceWhenBuyingPTs =
    gainedAmount && gainedAmount.gt(0) ? underlyingAmount.div(gainedAmount) : spotUnderlyingPerPT;
  const ptPriceWhenBuyingYTs =
    gainedAmount && gainedAmount.gt(0)
      ? new BigNumber(1).minus(
          underlyingAmount.minus(underlyingRefunded ?? new BigNumber(0)).div(gainedAmount)
        )
      : spotUnderlyingPerPT;

  const underlyingPerPT = wantsYTs ? ptPriceWhenBuyingYTs : ptPriceWhenBuyingPTs;

  const effectiveImpreciseRate =
    scale && underlyingPerPT && selectedSeries
      ? getImpreciseImpliedRate(underlyingPerPT, new BigNumber(1), selectedSeries.maturity)
      : undefined;
  const priceImpact =
    impliedRateBefore && impliedRateAfter && impliedRateAfter.minus(impliedRateBefore).abs();
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC);

  const handleDateChange = (newId: string) =>
    setSelectedSeriesIndex(series?.findIndex((s) => getSeriesId(s) === newId) ?? 0);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleMaxClick = () => setAmount(selectedToken.balance);

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleBuyingPTs = async () => {
    if (!selectedSeries) {
      return log.error("Cannot buy Principal Tokens: no selected series");
    } else if (!gainedAmount) {
      return log.error("Cannot buy Principal Tokens: no amount");
    }

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't buy PTs because the user is not connected.");
    toggleIsPurchasePending();

    // FIXME: use user input for slippage
    const _slippage = selectedToken.address === WETH_ADDR ? 10 : slippage;
    const minAccepted = bnToEthers(gainedAmount.times(1 - _slippage / 100), selectedSeries.decimals);
    const amountIn = bnToEthers(amount, selectedToken.decimals);

    const quoteEither = await getQuote({
      seriesTokens: [selectedSeries.underlying, selectedSeries.target],
      sellToken: selectedToken.address,
      buyToken: selectedSeries.underlying,
      sellAmount: amountIn.toString(),
      slippagePercentage: _slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPurchasePending();
      return log.error(`Cannot buy Principal Tokens: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      token: selectedToken.address,
      amount: amountIn,
      spender: peripheryContract.address,
      signer,
    });

    log.debug(
      "Calling periphery.swapForPTs with:",
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        amount: amountIn.toString(),
        minAccepted: minAccepted.toString(),
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        peripheryContract.swapForPTs(
          selectedSeries.adapter,
          selectedSeries.maturity.unix(),
          amountIn,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap ${amount} ${selectedToken.name} for PTs.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for PTs.`,
      {
        mined: () => {
          mutateTokenBalances();
          mutate(`${userAddress}/balance/${selectedSeries?.pt}`);
          mutate(`${userAddress}/history/swaps`);
          mutate(`${userAddress}/positions/${selectedSeries.targetName}`);
          mutateImpliedRate();
        },
        error: (error) => log.error(`Error on buy Principal Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const handleBuyingYTs = async () => {
    if (!selectedSeries) {
      return log.error("Cannot buy Yield Tokens: no selected series");
    } else if (!targetRefunded) {
      return log.error("Cannot buy Yield Tokens: no target refund amount");
    }

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't buy YTs because the user is not connected.");
    toggleIsPurchasePending();

    // FIXME: use user input for slippage
    const _slippage = selectedToken.address === WETH_ADDR ? 10 : slippage;
    const minAccepted = bnToEthers(targetRefunded.times(1 - _slippage / 100), selectedSeries.decimals);
    const amountIn = bnToEthers(amount, selectedToken.decimals);

    const quoteEither = await getQuote({
      seriesTokens: [selectedSeries.underlying, selectedSeries.target],
      sellToken: selectedToken.address,
      buyToken: selectedSeries.underlying,
      sellAmount: amountIn.toString(),
      slippagePercentage: _slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPurchasePending();
      return log.error(`Cannot buy Yield Tokens: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      token: selectedToken.address,
      amount: amountIn,
      spender: peripheryContract.address,
      signer,
    });

    const targetIn = isSwappingTarget ? amount : amount.div(scale as BigNumber);
    const optimizedTargetToBorrow = await chainApi.getBuyYTTargetToBorrow(
      targetIn.toString(),
      selectedSeries
    );
    if (optimizedTargetToBorrow === null) {
      toggleIsPurchasePending();
      return log.error("Cannot buy Yield Tokens: unable to compute target to borrow");
    }
    const targetToBorrow = bnToEthers(optimizedTargetToBorrow, selectedSeries.decimals);

    log.debug(
      "Calling periphery.swapForYTs with:",
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        targetIn: targetIn.toString(),
        targetToBorrow: targetToBorrow.toString(),
        minAccepted: minAccepted.toString(),
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        peripheryContract.swapForYTs(
          selectedSeries.adapter,
          selectedSeries.maturity.unix(),
          amountIn,
          targetToBorrow,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap ${amount} ${selectedToken.name} for YTs.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for YTs.`,
      {
        mined: () => {
          mutateTokenBalances();
          mutate(`${userAddress}/balance/${selectedSeries?.yt}`);
          mutate(`${userAddress}/positions/${selectedSeries.targetName}`);
          mutate(`${userAddress}/history/swaps`);
          mutateImpliedRate();
        },
        error: (error) => log.error(`Error on buy Yield Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const formCopy = getFormCopy(tradeType, effectiveImpreciseRate, selectedSeries);

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    selectedToken.balance && !amount.isZero() && selectedToken.balance.isGreaterThanOrEqualTo(amount);

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve Sense to spend your ${selectedToken.name}`;

  const defaultBuyButtonText = `Buy ${wantsYTs ? "YTs" : "PTs"} with ${selectedToken.name}`;

  const balanceAwareBuyButtonText = !enoughBalance
    ? `Not enough ${selectedToken.name} balance`
    : defaultBuyButtonText;

  const ptAmountButtonText = amount.isZero()
    ? `Select a ${selectedToken.name} amount`
    : balanceAwareBuyButtonText;

  const enoughLiquidity = gainedAmount !== null;
  const enoughAmountIn = targetAmount?.eq(0) || targetAmount?.gte(MIN_YT_BUY_INPUT_AMOUNT);
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(selectedSeries?.adapter.toLowerCase() ?? "");
  const isDeprecatedSeries = DEPRECATED_SERIES.includes(selectedSeries ? getSeriesId(selectedSeries) : "");
  const isDeprecated = isDeprecatedAdapter || isDeprecatedSeries;

  let canBuy =
    isWalletConnected &&
    !showApprovalButton &&
    enoughLiquidity &&
    enoughBalance &&
    !isPurchasePending &&
    !isDeprecated &&
    !!scale;

  let buyButtonText = !isWalletConnected
    ? `Connect your wallet to buy ${wantsYTs ? "YTs" : "PTs"}`
    : wantsYTs && !enoughAmountIn
    ? `Input amount too small`
    : enoughLiquidityButtonText;

  if (wantsYTs && canBuy) {
    // Ensure the issuance cap won't be exceeded
    // Target balance of the adapter + the target needed to issue the gained YTs <= cap
    const withinCap = adapterTargetBalance
      ?.plus(gainedAmount?.div(scale as BigNumber) ?? 0)
      .lte(selectedSeries?.cap ?? Infinity); // If cap is undefined, then there is no cap

    // Ensure there is enough Target liquidity in the adapter to cover the flashlaon
    const enoughTargetToBorrow = adapterTargetBalance?.gte(
      gainedAmount?.div(scale as BigNumber)?.minus(amount) ?? 0
    );

    canBuy = (withinCap || !selectedSeries?.guarded) && enoughTargetToBorrow;

    if (!enoughTargetToBorrow) {
      buyButtonText = "Not enough available Target to flashborrow";
    }

    if (!withinCap && selectedSeries?.guarded) {
      buyButtonText = "Will exceed issuance cap";
    }
  }

  const buyButtonDisabled = !canBuy || disableActions;
  const buyButtonHandler = wantsYTs ? handleBuyingYTs : handleBuyingPTs;

  return (
    <Box sx={{ width: "100%" }} {...props}>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="trade type"
        sx={{
          variant: "tab.group",
        }}
      >
        <TradeRadioItem tradeType="long" selected={tradeType === "long"}>
          Long
        </TradeRadioItem>
        <TradeRadioItem tradeType="short" selected={tradeType === "short"}>
          Short / Fix Rate
        </TradeRadioItem>
      </RadioGroup.Root>

      <Flex
        sx={{
          alignItems: "center",
          fontFamily: "body",
          flex: "none",
          fontSize: 0,
          py: 2,
          mt: 3,
        }}
      >
        <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
        <span sx={{ pl: 2, fontSize: 1 }}>Select Term</span>
      </Flex>
      <Select.Root
        defaultValue={selectedSeries ? getSeriesId(selectedSeries) : undefined}
        value={selectedSeries ? getSeriesId(selectedSeries) : undefined}
        onValueChange={handleDateChange}
        trigger={
          <Select.Trigger
            disabled={series === undefined}
            sx={{
              variant: "forms.large",
              display: "flex",
              alignItems: "center",
              width: "100%",
              mt: 2,
              bg: "transparent",
              "&:hover": { bg: "transparent" },
            }}
          >
            <AdapterAndMaturityInfo series={selectedSeries} />
          </Select.Trigger>
        }
      >
        <Select.Content>
          {series ? (
            series.map((s: SeriesWithPool) => (
              <Select.Item value={getSeriesId(s)} key={getSeriesId(s)} sx={{ pl: 2 }}>
                <AdapterAndMaturityInfo series={s} sx={{ pl: 3 }} />
              </Select.Item>
            ))
          ) : (
            <Skeleton width={80} />
          )}
        </Select.Content>
      </Select.Root>
      {formCopy}
      <Input
        aria-label="amount token in"
        sx={{ mt: 3, pr: "9rem", pb: 5, backgroundColor: "transparent" }}
        variant="large"
        placeholder="0.0"
        labelRight={
          selectedSeries ? (
            <TokenSelector
              value={selectedToken.value}
              tokens={tokens}
              disabled={isPurchasePending}
              onChange={handleTokenChange}
            />
          ) : (
            <Skeleton width={30} />
          )
        }
        after={
          isWalletConnected ? (
            <div>
              Balance: {selectedToken.balance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
              <Button variant="link" disabled={!selectedToken.balance} onClick={handleMaxClick}>
                MAX
              </Button>
            </div>
          ) : (
            "Connect your wallet"
          )
        }
        value={amountStr}
        onChange={onAmountChange}
      />
      <Flex
        sx={{
          justifyContent: "center",
        }}
      >
        <span
          sx={{
            display: "inline-flex",
            alignItems: "center",
            color: "neutral",
            py: 2,
            fontFamily: "body",
            fontSize: 1,
          }}
        >
          {enoughLiquidity && !wantsYTs && (
            <>
              1 {selectedToken.name} ={" "}
              {tPerTargetOrUnderlying ? (
                tPerTargetOrUnderlying.toFormat(6)
              ) : (
                <Skeleton width={30} sx={{ mx: 1 }} />
              )}{" "}
              {formatTargetSymbol(target)} {wantsYTs ? "YTs" : "PTs"}
            </>
          )}
        </span>
      </Flex>
      <Input
        aria-label="amount token out"
        id="token-input"
        variant="large"
        value={formattedGainedAmount}
        readOnly
        sx={{
          pr: "16rem",
          backgroundColor: "transparent",
        }}
        labelRight={
          <>
            {wantsYTs ? "sY" : "sP"}-{formatTargetSymbol(target)}:
            {formattedMaturity ? formattedMaturity : <Skeleton width={60} />}
          </>
        }
      />

      {userAddress && selectedSeries && enoughLiquidity && (
        <div>
          <ErrorBoundary>
            <ReviewTransactionSection
              series={selectedSeries}
              wantsYTs={wantsYTs}
              gainedAmount={gainedAmount}
              targetRefunded={targetRefunded}
              amount={amount}
              selectedToken={selectedToken}
              impliedRateBefore={impliedRateBefore}
              impliedRateAfter={impliedRateAfter}
              effectiveImpliedRate={effectiveImpreciseRate}
            />
            <Flex sx={{ mt: 4, alignItems: "center", justifyContent: "space-between" }}>
              <Text sx={{ fontSize: 1, fontWeight: "bold" }}>Transaction Settings</Text>
              <SettingsMenu
                content={<SlippageOptions slippage={slippage} onSlippageChange={setSlippage} />}
              />
            </Flex>
          </ErrorBoundary>
        </div>
      )}

      {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

      {showImpactWarning && (
        <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
          Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider trading with
          a smaller amount.
        </Alert>
      )}
      <div>
        <Button variant="primaryLarge" onClick={buyButtonHandler} disabled={buyButtonDisabled} sx={{ mt: 4 }}>
          {isPurchasePending ? (
            <div>
              Pending... <Spinner size={16} />
            </div>
          ) : (
            buyButtonText
          )}
        </Button>
        {showApprovalButton && (
          <Button
            variant="primaryLarge"
            disabled={isApprovalPending || disableActions}
            loading={isApprovalPending}
            onClick={handleApprove}
            sx={{ mt: 3 }}
          >
            {approveButtonText}
          </Button>
        )}
      </div>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            {wantsYTs ? <YTsFaq /> : <PTsFaq />}
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Box>
  );
}
