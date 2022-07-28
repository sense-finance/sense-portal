/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState, ReactElement, useMemo, ReactNode } from "react";
import { useSWRConfig } from "swr";
import { Box, Flex, Spinner, ThemeUIStyleObject, Text, Link } from "theme-ui";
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
  usePositions,
  useBalance,
  useTokenPrices,
  useSwapToPTorYTPreview,
  useValidTokenTender,
  useImpliedRateChange,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { getContract } from "@/lib/contracts";
import { bnToEthers, percentageDiff } from "@/lib/bignumber";
import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import * as Select from "@/components/Select";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
import SlippageOptions from "@/components/SlippageOptions";
import { SettingsMenu } from "@/components/SettingsMenu";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  DEFAULT_SLIPPAGE,
  DEPRECATED_ADAPTERS,
  MATURITY_FORMAT,
  PRICE_IMPACT_LIMIT_PC,
  WETH_ADDR,
} from "@/lib/constants";
import { SeriesWithPool } from "@/types/models";
import { formatExtremeNumber } from "@/lib/utils";
import { Alert } from "@/components/Alert";
import { getImpreciseImpliedRate } from "@/lib/api/chain";
import { chainApi } from "@/lib/api";

const log = globalLog.getLogger("TradeForm.tsx");

export type TradeType = "long" | "short";
type DisplayPreviewData = PreviewTx.PreviewData & PreviewTx.PreviewRowProps & { key: string };

export function isValidTradeType(action: string): boolean {
  return ["long", "short"].includes(action);
}

const getFormCopy = (
  type: TradeType,
  impliedRate?: BigNumber | null,
  series?: SeriesWithPool
): ReactElement => {
  const maturity = series?.maturity ? series.maturity.format("MMM Do") : <Skeleton width={30} height={14} />;
  const target = series?.targetName ? series.targetName : <Skeleton width={30} height={14} />;
  const underlying = series?.underlyingName ? series.underlyingName : <Skeleton width={30} height={14} />;

  const formattedImpliedRate = formatExtremeNumber(impliedRate ?? new BigNumber(0));

  const date = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {maturity}
    </span>
  );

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
          <Text sx={{ fontWeight: "bold" }}>
            Purchase {target} Yield Tokens to go long the future implied interest rate.
          </Text>
          <br />
          You will profit if {target} delivers at least an avg of {impliedRateElement} until {date}.
          <Text sx={{ fontWeight: "bold", mt: 3, display: "block" }}>This Zap will:</Text>
          <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
            <li> Flash borrow {target} from Sense at 0% fees</li>
            <li>Deposit {target} into Sense and issue PTs and YTs</li>
            <li>Sell PTs for {target} on Sense Space</li>
            <li>Pay back the {target} Flash loan to Sense</li>
            <li>Return YTs and any leftover {target}</li>
          </ol>
          <Link
            href="https://docs.sense.finance/docs/use-cases/#trading-future-yields"
            target="_blank"
            rel="noreferrer"
            sx={{ fontSize: 1, pl: 1, variant: "links.nostyle", color: "primary", display: "inline-block" }}
          >
            Concrete Example of YT risk/return
          </Link>
        </InfoBox>
      );
    case "short":
      return (
        <>
          <InfoBox sx={{ mt: 3 }}>
            <Text sx={{ fontWeight: "bold" }}>Buy {target} Principal Tokens to earn a fixed rate.</Text>
            <br />
            Hold Principal Tokens until {date} to earn a fixed rate of {impliedRateElement} in{" "}
            {underlying ? underlying : <Skeleton width={30} height={14} />}.
          </InfoBox>
          <InfoBox sx={{ mt: 3 }}>
            <Text sx={{ fontWeight: "bold" }}>
              Buy {target} Principal Tokens to short the future implied rate.
            </Text>
            <br />
            Sell Principal Tokens before {date} to profit if the future implied interest rate drops below{" "}
            {impliedRateElement} before {date}.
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
  targetRefunded: BigNumber | undefined;
  amount: BigNumber;
  effectiveImpliedRate?: BigNumber | null;
  impliedRateBefore?: BigNumber | null;
  impliedRateAfter?: BigNumber | null;
  selectedToken: { name: string };
  hidePreview: boolean;
  setHidePreview: (hidePreview: boolean) => void;
}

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
  hidePreview,
  setHidePreview,
}: ReviewTransactionSectionProps): JSX.Element {
  const userAddress = useAccountsStore(accountStoreSelector);

  const { balance: ptBalance, isValidating: ptBalanceIsValidating } = useBalance(series?.pt, userAddress);
  const { balance: ytBalance, isValidating: ytBalanceIsValidating } = useBalance(series?.yt, userAddress);
  const { balance: targetBalance, isValidating: targetBalanceIsValidating } = useBalance(
    series?.target,
    userAddress
  );
  const { positions, isValidating: positionsIsValidating } = usePositions(userAddress, series?.targetName);
  const { scale } = useScale(series);
  useEffect(() => {
    const pendingValidations = [
      ptBalanceIsValidating,
      ytBalanceIsValidating,
      targetBalanceIsValidating,
      positionsIsValidating,
    ];
    if (pendingValidations.includes(true)) setHidePreview(false);
  }, [
    positionsIsValidating,
    ptBalanceIsValidating,
    setHidePreview,
    targetBalanceIsValidating,
    ytBalanceIsValidating,
  ]);

  const previews = useMemo(() => {
    const relevantPosition = positions?.find(
      (p) => p.kind === (wantsYTs ? "yt" : "pt") && p.series.maturity.isSame(series?.maturity)
    );
    const tokenBalance = series ? (wantsYTs ? ytBalance : ptBalance) : undefined;
    const oldTBalance = !hidePreview ? tokenBalance : undefined;
    const costBasis = !hidePreview ? relevantPosition?.costBasis ?? new BigNumber(0) : undefined;
    const newTBalance = gainedAmount ? oldTBalance?.plus(gainedAmount) : undefined;
    const underlyingRefunded = scale && targetRefunded?.times(scale);
    const isSwappingTarget = !series || selectedToken.name === series.targetName;
    const underlyingAmount = isSwappingTarget ? scale && amount.times(scale) : amount;
    const underlyingSpent = underlyingRefunded && underlyingAmount?.minus(underlyingRefunded);
    const newCostBasis = (underlyingSpent && costBasis?.plus(underlyingSpent)) ?? new BigNumber(0);

    const shared = [
      {
        key: "Balance",
        title: `${wantsYTs ? "YT" : "PT"} Balance`,
        unit: `${wantsYTs ? "sY" : "sP"}-${series.targetName}`,
        oldValue: oldTBalance,
        newValue: newTBalance,
        hideFullValue: false,
      },
    ];

    let ptRows: DisplayPreviewData[] = [];
    let ytRows: DisplayPreviewData[] = [];
    if (wantsYTs) {
      // const targetApy = relevantPosition?.apy ?? 0;
      // const yieldUntilMaturity = calculateYieldUntilMaturity(targetApy, series.maturity);
      // const oldFuturePosition =
      //   targetPerYT && scale && ytBalance
      //     ? ytBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
      //     : undefined;
      // const newFuturePosition =
      //   targetPerYT && newTBalance && scale
      //     ? newTBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
      //     : undefined;

      // const oldYield = costBasis && oldFuturePosition?.minus(costBasis);
      // const newYield = newCostBasis && newFuturePosition?.minus(newCostBasis);

      // const oldProfit =
      //   oldYield &&
      //   costBasis &&
      //   (costBasis.isZero() ? new BigNumber(0) : oldYield?.div(costBasis).times(100));
      // const newProfit =
      //   newYield &&
      //   newCostBasis &&
      //   (newCostBasis.isZero() ? new BigNumber(0) : newYield?.div(newCostBasis).times(100));

      const oldTarget = targetBalance;
      const targetAmount = (scale && underlyingAmount?.div(scale)) ?? new BigNumber(0);
      const newTarget =
        targetRefunded &&
        (isSwappingTarget
          ? targetBalance?.minus(targetAmount).plus(targetRefunded)
          : targetBalance?.plus(targetRefunded));

      ytRows = [
        {
          key: "Target Balance",
          title: `${series.targetName} Balance`,
          prefix: !newTarget?.eq(oldTarget ?? new BigNumber(0)) ? "at least " : "",
          unit: series.targetName,
          oldValue: oldTarget,
          newValue: newTarget,
          ignoreValueColor: true,
        },
        // {
        //  key: "Estimated Profit",
        //   title: (
        //     <WithTooltip
        //       content={`The estimated profit from holding all your Yield Tokens until maturity, assuming the Yield Token's target APY stays the same. The profit is denominated in % and is in terms of the Yield Tokens's underyling. E.g. for cDAI YTs, the underlying is DAI.`}
        //     >
        //       Estimated Profit
        //     </WithTooltip>
        //   ),
        //   unit: "%",
        //   oldValue: oldProfit,
        //   newValue: newProfit,
        // },
      ];
    } else {
      const oldYield = costBasis ? ptBalance?.minus(costBasis) : undefined;
      const newYield = newCostBasis ? newTBalance?.minus(newCostBasis) : undefined;

      const oldProfit =
        ptBalance && costBasis
          ? costBasis.isZero()
            ? new BigNumber(0)
            : oldYield?.div(costBasis).times(100)
          : undefined;
      const newProfit =
        newTBalance && newCostBasis
          ? newCostBasis.isZero()
            ? new BigNumber(0)
            : newYield?.div(newCostBasis).times(100)
          : undefined;

      ptRows = [
        {
          key: "Avg Profit",
          title: (
            <WithTooltip
              content={`The average profit from holding all your Principal Tokens until maturity. The profit is denominated in % and is in terms of the Principal Token's underyling. E.g. for cDAI PTs, the underlying is DAI.`}
            >
              Avg Profit
            </WithTooltip>
          ),
          unit: "%",
          oldValue: oldProfit,
          newValue: newProfit,
          obfuscate: relevantPosition?.hasTransfers,
          obfuscateReason:
            "We do not currently support profit calculations for positions where PTs have been sourced externally or transferred out",
        },
        {
          key: "Yield",
          title: (
            <WithTooltip
              content={`The amount of yield to earn if your Principal Tokens are held until maturity. (${series?.maturity.format(
                MATURITY_FORMAT
              )})`}
            >
              Yield
            </WithTooltip>
          ),
          unit: series?.underlyingName,
          oldValue: oldYield,
          newValue: newYield,
          obfuscate: relevantPosition?.hasTransfers,
          obfuscateReason:
            "We do not currently support yield calculations for positions where PTs have been sourced externally or transferred out",
        },
        {
          key: "Position At Maturity",
          title: (
            <WithTooltip
              content={`The amount of value returned from redeeming ${
                series?.targetName
              } Principal Tokens on or after its maturity. (${series?.maturity.format(MATURITY_FORMAT)})`}
            >
              Position At Maturity
            </WithTooltip>
          ),
          unit: series?.underlyingName,
          oldValue: oldTBalance,
          newValue: newTBalance,
        },
      ];
    }

    return [
      ...shared,
      ...ptRows,
      ...ytRows,
      {
        key: "Implied Rate",
        title: "Implied Rate",
        unit: "%",
        oldValue: impliedRateBefore?.dp(3),
        newValue: gainedAmount && impliedRateAfter?.dp(3),
        hideFullValue: true,
      },
    ];
  }, [
    amount,
    gainedAmount,
    hidePreview,
    impliedRateBefore,
    impliedRateAfter,
    positions,
    ptBalance,
    scale,
    selectedToken.name,
    series,
    targetBalance,
    targetRefunded,
    wantsYTs,
    ytBalance,
  ]);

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
        {previews.map(({ key, ...row }) => (
          <PreviewTx.Row key={key} {...row} />
        ))}
        <PreviewTx.InfoRow
          title={
            <WithTooltip content="This is the pre-trade effective implied rate. Trades that acquire YTs are subject to issuance fees, so the effective implied rate could be higher than the implied rate, post trade.">
              Effective Implied Rate
            </WithTooltip>
          }
          value={
            effectiveImpliedRate === null ? (
              "---"
            ) : effectiveImpliedRate === undefined ? (
              <Skeleton width={40} />
            ) : (
              `${formatExtremeNumber(effectiveImpliedRate)}%`
            )
          }
        />
        <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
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

  const { scale } = useScale(selectedSeries);
  const wantsYTs = tradeType === "long";
  const { tokenOut: gainedAmount, targetOut: targetRefunded } = useSwapToPTorYTPreview(
    selectedSeries?.pool,
    selectedSeries,
    amount,
    selectedToken,
    wantsYTs
  );

  const [hidePreview, setHidePreview] = useState(false);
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
  const targetDelta = !gainedAmount ? new BigNumber(0) : wantsYTs ? targetRefunded?.negated() : targetAmount;
  const ptDelta = wantsYTs ? gainedAmount : gainedAmount?.negated();
  const {
    impliedRateBefore,
    impliedRateAfter,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    selectedSeries,
    selectedSeries?.pool,
    targetDelta ?? new BigNumber(0),
    ptDelta || new BigNumber(0),
    new BigNumber(0)
  );

  const tokenPerPT =
    scale && targetPerPT ? (isSwappingTarget ? targetPerPT : targetPerPT.times(scale)) : undefined;
  const ptPriceWhenBuyingYTs =
    scale && targetRefunded && gainedAmount && !gainedAmount.isZero()
      ? new BigNumber(1).minus(
          (isSwappingTarget ? amount : amount.times(scale)).minus(targetRefunded).div(gainedAmount)
        )
      : tokenPerPT;

  const amountRefunded =
    targetRefunded && scale && (isSwappingTarget ? targetRefunded : targetRefunded.times(scale));
  const ptPriceWhenBuyingPTs =
    gainedAmount &&
    (gainedAmount.isZero() || amount.isZero()
      ? tokenPerPT
      : wantsYTs
      ? amount.minus(amountRefunded ?? new BigNumber(0)).div(gainedAmount)
      : amount.div(gainedAmount));

  const effectiveTokenPerPT = wantsYTs ? ptPriceWhenBuyingYTs : ptPriceWhenBuyingPTs;
  const effectiveImpreciseRate =
    scale &&
    effectiveTokenPerPT &&
    selectedSeries &&
    selectedSeries.maturity &&
    getImpreciseImpliedRate(
      isSwappingTarget ? effectiveTokenPerPT.times(scale) : effectiveTokenPerPT,
      new BigNumber(1),
      selectedSeries.maturity
    );
  const priceImpact =
    impliedRateBefore && impliedRateAfter && percentageDiff(impliedRateBefore, impliedRateAfter);
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC);

  const handleDateChange = setSelectedSeriesIndex;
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
    toggleIsPurchasePending();

    const periphery = await getContract("Periphery", true);
    const swapPTs = isSwappingTarget ? periphery.swapTargetForPTs : periphery.swapUnderlyingForPTs;
    // FIXME: use user input for slippage
    const _slippage = selectedToken.address === WETH_ADDR ? 10 : slippage;
    const minAccepted = bnToEthers(gainedAmount.times(1 - _slippage / 100), selectedSeries.decimals);
    const _amount = bnToEthers(amount, selectedToken.decimals);

    log.debug(
      `Calling \`Periphery.swap${isSwappingTarget ? "Target" : "Underlying"}ForPTs\` with:`,
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        amount: _amount.toString(),
        minAccepted: minAccepted.toString(),
      })
    );

    track(
      () => swapPTs(selectedSeries.adapter, selectedSeries.maturity.unix(), _amount, minAccepted),
      `Swap ${amount} ${selectedToken.name} for Principal Tokens.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for Principal Tokens.`,
      {
        mined: () => {
          setHidePreview(true);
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
    toggleIsPurchasePending();

    const periphery = await getContract("Periphery", true);
    const swapYTs = isSwappingTarget ? periphery.swapTargetForYTs : periphery.swapUnderlyingForYTs;
    const amountIn = bnToEthers(amount, selectedToken.decimals);
    const targetIn = isSwappingTarget ? amount : amount.div(scale as BigNumber);
    // FIXME: use user input for slippage
    const _slippage = selectedToken.address === WETH_ADDR ? 10 : slippage;
    const minOut = bnToEthers(targetRefunded.times(1 - _slippage / 100), selectedSeries.decimals);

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
      `Calling \`Periphery.swap${isSwappingTarget ? "Target" : "Underlying"}ForYTs\` with:`,
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        targetIn: targetIn.toString(),
        targetToBorrow: targetToBorrow.toString(),
        minOut: minOut.toString(),
      })
    );

    track(
      () => swapYTs(selectedSeries.adapter, selectedSeries.maturity.unix(), amountIn, targetToBorrow, minOut),
      `Swap ${amount} ${selectedToken.name} for Yield Tokens.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for Yield Tokens.`,
      {
        mined: () => {
          setHidePreview(true);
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

  const defaultBuyButtonText = `Buy ${wantsYTs ? "Yield Tokens" : "Principal Tokens"} with ${
    selectedToken.name
  }`;

  const balanceAwareBuyButtonText = !enoughBalance
    ? `Not enough ${selectedToken.name} balance`
    : defaultBuyButtonText;

  const ptAmountButtonText = amount.isZero()
    ? `Select a ${selectedToken.name} amount`
    : balanceAwareBuyButtonText;

  const enoughLiquidity = gainedAmount !== null;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(selectedSeries?.adapter.toLowerCase() ?? "");

  let canBuy =
    isWalletConnected &&
    !showApprovalButton &&
    enoughLiquidity &&
    enoughBalance &&
    !isPurchasePending &&
    !isDeprecatedAdapter &&
    !!scale;

  let buyButtonText = !isWalletConnected
    ? `Connect your wallet to buy ${wantsYTs ? "Yield Tokens" : "Principal Tokens"}`
    : enoughLiquidityButtonText;

  if (wantsYTs && canBuy) {
    // Ensure the issuance cap won't be exceeded
    // Target balance of the divider + the target needed to issue the gained YTs <= cap
    const withinCap = selectedSeries?.targetBalance
      ?.plus(gainedAmount?.div(scale as BigNumber) ?? 0)
      .lte(selectedSeries?.cap ?? Infinity); // If cap is undefined, then there is no cap

    // Ensure there is enough Target liquidity in the adapter to cover the flashlaon
    const enoughTargetToBorrow = selectedSeries?.targetBalance?.gte(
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

  const buyButtonDisabled = !canBuy;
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
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          justifyContent: "space-between",
          my: 5,
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            flex: "none",
            fontSize: 0,
            py: 2,
            px: 3,
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2, fontSize: 1 }}>Select Term</span>
        </Flex>
        <Select.Root
          defaultValue={selectedSeries?.maturity.unix().toString()}
          value={selectedSeries?.maturity.unix().toString()}
          onValueChange={(newMaturity: string) =>
            handleDateChange(series?.findIndex((s) => s.maturity.unix().toString() === newMaturity) ?? 0)
          }
          trigger={
            <Select.Trigger
              disabled={series === undefined}
              sx={{
                variant: "forms.select.filter",
                pr: 2,
                bg: "transparent",
                "&:hover": { bg: "transparent" },
              }}
            >
              {series === undefined ? (
                <Skeleton width={80} />
              ) : (
                selectedSeries?.maturity.format(MATURITY_FORMAT) ?? "---"
              )}
            </Select.Trigger>
          }
        >
          <Select.Content>
            <Select.Viewport>
              {series ? (
                series.map((s: SeriesWithPool, idx: number) => (
                  <Select.Item value={s.maturity.unix().toString()} key={`${s.maturity.unix()}-${idx}`}>
                    {s.maturity.format(MATURITY_FORMAT)}
                  </Select.Item>
                ))
              ) : (
                <Skeleton width={80} />
              )}
            </Select.Viewport>
          </Select.Content>
        </Select.Root>
      </Flex>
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
              {target} {wantsYTs ? "YTs" : "PTs"}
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
            {wantsYTs ? "sY" : "sP"}-{target}:
            {formattedMaturity ? formattedMaturity : <Skeleton width={60} />}
          </>
        }
      />
      {wantsYTs && <IssuanceCap series={selectedSeries} token={selectedToken} sx={{ mt: 4 }} />}

      {userAddress && selectedSeries && enoughLiquidity && targetRefunded && (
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
              hidePreview={hidePreview}
              setHidePreview={setHidePreview}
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
            disabled={isApprovalPending}
            loading={isApprovalPending}
            onClick={handleApprove}
            sx={{ mt: 3 }}
          >
            {approveButtonText}
          </Button>
        )}
      </div>
    </Box>
  );
}
