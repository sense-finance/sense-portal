/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState, ReactElement, useMemo, PropsWithChildren } from "react";
import useSWR, { useSWRConfig } from "swr";
import { Box, Flex, Spinner, ThemeUIStyleObject, Text, Link } from "theme-ui";
import * as RadioGroup from "@radix-ui/react-radio-group";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";
import BigNumber from "bignumber.js";

import TokenSelector from "@/components/TokenSelector";
import Icon from "@/components/Icon";
import InfoBox from "@/components/InfoBox";
import Button, { ButtonProps } from "@/components/Button";
import Input from "@/components/Input";
import TabHeader from "@/components/TabHeader";
import useAccountsStore from "@/stores/accounts";
import { getImpreciseImpliedRate, getYTsIssuedPerTarget, calculateYieldUntilMaturity } from "@/lib/api/chain";
import {
  useAllowance,
  useActiveSeries,
  useBigNumberInput,
  useWalletBalances,
  useScale,
  usePositions,
  useBalance,
  usePoolLiquidity,
  useTokenPrices,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers } from "@/lib/bignumber";
import { clamp } from "@/lib/bignumber";
import globalLog from "@/lib/logger";
import PreviewTx, { Preview } from "@/components/PreviewTx";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
import { TxSettings } from "@/components/TxSettings";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";

const log = globalLog.getLogger("TradeForm.tsx");

export type TradeType = "long" | "short";

export function isValidTradeType(action: string): boolean {
  return ["long", "short"].includes(action);
}

const CLAMP_LOWER_BOUND = new BigNumber(-1e6);
const CLAMP_UPPER_BOUND = new BigNumber(1e6);

function formatImpreciseNumber(value: BigNumber): string {
  const clampedValue = clamp(value, CLAMP_LOWER_BOUND, CLAMP_UPPER_BOUND);
  const prefix = clampedValue.isEqualTo(CLAMP_LOWER_BOUND)
    ? "< "
    : clampedValue.isEqualTo(CLAMP_UPPER_BOUND)
    ? "> "
    : "";

  return `${prefix}${clampedValue.toFormat(3)}`;
}

const getFormCopy = (
  type: TradeType,
  target: string,
  impliedRate?: BigNumber | null,
  maturity?: string
): ReactElement => {
  const date = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {maturity ? maturity : <Skeleton width={30} />}
    </span>
  );

  const formattedImpliedRate = formatImpreciseNumber(impliedRate ?? new BigNumber(0));
  const impliedRateElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {impliedRate ? `${formattedImpliedRate}%` : <Skeleton width={30} />}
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
            <li>Deposit {target} into Sense and issue Principal & Yield Tokens</li>
            <li>Sell Principal Tokens for {target} on Sense Space</li>
            <li>Return Yield Tokens and any leftover {target}.</li>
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
            Hold Principal Tokens until {date} to earn a fixed rate of {impliedRateElement} in DAI.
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

interface DateButtonProps extends ButtonProps {
  selected: boolean;
}

function DateButton({
  selected,
  disabled,
  children,
  ...props
}: PropsWithChildren<DateButtonProps>): JSX.Element {
  return (
    <Button
      sx={{
        color: "text",
        flex: "1",
        py: 1,
        px: 3,
        border: "0",
        borderRadius: 0,
        fontSize: 0,
        ...(selected
          ? {
              backgroundColor: "highlightPrimary",
              "&:hover": {
                backgroundColor: "highlightPrimary",
              },
            }
          : {
              backgroundColor: "transparent",
              "&:disabled": {
                border: 0,
              },
              "&:hover": disabled
                ? {
                    bg: "unset",
                    color: "primary",
                  }
                : {
                    cursor: "default",
                  },
            }),
      }}
      {...props}
    >
      {children}
    </Button>
  );
}

function ReviewTransactionSection({
  series,
  wantsYTs,
  yieldTokenAmount,
  amount,
  selectedToken,
}): JSX.Element {
  const { targetPerYT } = useTokenPrices(series);
  const userAccount = useAccountsStore((state) => state.currentAccount);

  const { balance: ptBalance, isValidating: ptBalanceIsValidating } = useBalance(series?.pt, userAccount);

  const { balance: ytBalance, isValidating: ytBalanceIsValidating } = useBalance(series?.yt, userAccount);
  const { positions, isValidating: positionsIsValidating } = usePositions(userAccount, series?.targetName);

  const { scale } = useScale(series);

  const previews = useMemo(() => {
    if (!series) return [];

    const relevantPosition = positions?.find(
      (p) => p.kind === (wantsYTs ? "yt" : "pt") && p.series.maturity.isSame(series?.maturity)
    );
    const costBasis = !positionsIsValidating ? relevantPosition?.costBasis ?? new BigNumber(0) : undefined;

    const yieldTokenBalance =
      series && !ptBalanceIsValidating && !ytBalanceIsValidating
        ? wantsYTs
          ? ytBalance
          : ptBalance
        : undefined;
    const _ytBalance = !positionsIsValidating ? yieldTokenBalance : undefined;
    const targetApy = relevantPosition?.apy ?? 0;

    const newYtBalance = yieldTokenAmount && _ytBalance?.plus(yieldTokenAmount);
    const spentAmount =
      scale && (selectedToken.name === series.underlyingName ? amount : amount.times(scale));
    const newCostBasis = costBasis?.plus(spentAmount ?? new BigNumber(0));

    const shared = [
      {
        title: `${wantsYTs ? "Yield Token" : "Principal Token"} Balance`,
        unit: `${wantsYTs ? "sY" : "sP"}-${series.targetName}`,
        oldValue: ytBalance,
        newValue: newYtBalance,
      },
    ];
    let ptRows: Preview[] = [];
    let ytRows: Preview[] = [];
    if (wantsYTs) {
      const yieldUntilMaturity = calculateYieldUntilMaturity(targetApy, series.maturity);
      const oldUnderlying =
        targetPerYT && scale && ytBalance
          ? ytBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
          : undefined;
      const newUnderlying =
        targetPerYT && newYtBalance && scale
          ? newYtBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
          : undefined;

      const oldProfit =
        oldUnderlying && costBasis
          ? costBasis.isZero()
            ? new BigNumber(0)
            : oldUnderlying.div(costBasis).minus(1).times(100)
          : undefined;
      const newProfit =
        newUnderlying && newCostBasis
          ? newCostBasis.isZero()
            ? new BigNumber(0)
            : newUnderlying.div(newCostBasis).minus(1).times(100)
          : undefined;

      ytRows = [
        {
          title: (
            <WithTooltip
              content={`The estimated profit from holding all your Yield Tokens until maturity, assuming the Yield Token's target APY stays the same. The profit is denominated in % and is in terms of the Yield Tokens's underyling. E.g. for cDAI YTs, the underlying is DAI.`}
            >
              Estimated Profit
            </WithTooltip>
          ),
          unit: "%",
          oldValue: oldProfit,
          newValue: newProfit,
        },
      ];
    } else {
      const oldProfit =
        ytBalance && costBasis
          ? costBasis.isZero()
            ? new BigNumber(0)
            : ytBalance.div(costBasis).minus(1).times(100)
          : undefined;
      const newProfit =
        newYtBalance && newCostBasis
          ? newCostBasis.isZero()
            ? new BigNumber(0)
            : newYtBalance.div(newCostBasis).minus(1).times(100)
          : undefined;

      const oldYield = costBasis ? ytBalance?.minus(costBasis) : undefined;
      const newYield = newCostBasis ? newYtBalance?.minus(newCostBasis) : undefined;

      ptRows = [
        {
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
        },
        {
          title: (
            <WithTooltip
              content={`The amount of yield to earn if your Principal Tokens are held until maturity. (${series?.maturity.format(
                "MMM Do, YYYY"
              )})`}
            >
              Yield
            </WithTooltip>
          ),
          unit: series?.underlyingName,
          oldValue: oldYield,
          newValue: newYield,
        },
        {
          title: (
            <WithTooltip
              content={`The amount of value returned from redeeming ${
                series?.targetName
              } Principal Tokens on or after its maturity. (${series?.maturity.format("MMM Do, YYYY")})`}
            >
              Position At Maturity
            </WithTooltip>
          ),
          unit: series?.underlyingName,
          oldValue: ytBalance,
          newValue: newYtBalance,
        },
      ];
    }

    return [...shared, ...ptRows, ...ytRows];
  }, [
    series,
    positions,
    positionsIsValidating,
    ptBalanceIsValidating,
    ytBalanceIsValidating,
    wantsYTs,
    ytBalance,
    ptBalance,
    yieldTokenAmount,
    scale,
    selectedToken.name,
    amount,
    targetPerYT,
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
      <PreviewTx sx={{ mt: 3 }} previews={previews} />
    </div>
  );
}

type TradeFormProps = {
  target: string;
  type: TradeType;
  maturity?: number;
  sx?: ThemeUIStyleObject;
};

export default function TradeForm({ target, maturity, type, ...props }: TradeFormProps): JSX.Element {
  const [isPurchasePending, toggleIsPurchasePending] = useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = useReducer((prevPending) => !prevPending, false);
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { series } = useActiveSeries(target);
  const [selectedSeriesIndex, setSelectedSeriesIndex] = useState(0);
  const [hidePreview, setHidePreview] = useState(false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const selectedSeries = series && series[selectedSeriesIndex];

  const [tradeType, setTradeType] = useState<TradeType>(type);
  const { balances, mutate: mutateBalances } = useWalletBalances(
    selectedSeries ? [selectedSeries.targetName, selectedSeries.underlyingName] : [],
    userAccount?.address
  );

  const { balance: ptBalance, isValidating: ptBalanceIsValidating } = useBalance(
    selectedSeries?.pt,
    userAccount
  );

  const { balance: ytBalance, isValidating: ytBalanceIsValidating } = useBalance(
    selectedSeries?.yt,
    userAccount
  );

  const { positions, isValidating: positionsIsValidating } = usePositions(
    userAccount,
    selectedSeries?.targetName
  );

  useEffect(() => {
    if (!positionsIsValidating && !ptBalanceIsValidating && !ytBalanceIsValidating) setHidePreview(false);
  }, [positionsIsValidating, ptBalanceIsValidating, ytBalanceIsValidating]);

  const tokens = selectedSeries
    ? [
        {
          name: selectedSeries.targetName,
          value: selectedSeries.targetName,
          address: selectedSeries.target,
          balance: balances?.[selectedSeries.targetName].balance,
          decimals: balances?.[selectedSeries.targetName].decimals,
        },
        {
          name: selectedSeries.underlyingName,
          value: selectedSeries.underlyingName,
          address: selectedSeries.underlying,
          balance: balances?.[selectedSeries.underlyingName].balance,
          decimals: balances?.[selectedSeries.underlyingName].decimals,
        },
      ]
    : [];

  const [selectedTokenIdx, setSelectedTokenIdx] = useState(1);

  const selectedToken = tokens[selectedTokenIdx] || {};
  const isSwappingTarget = !selectedSeries || selectedToken.name === selectedSeries.targetName;
  const { allowance, mutate: mutateAllowance } = useAllowance(selectedToken?.address, userAccount);

  useEffect(() => {
    if (!series || !maturity) return;
    const seriesIndex = series.findIndex((s) => s.maturity.unix() === maturity);
    if (seriesIndex !== -1) setSelectedSeriesIndex(seriesIndex);

    // TODO: show some kind of notification if the selected maturity is invalid
  }, [series, maturity]);

  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));
  const formattedMaturity = selectedSeries && selectedSeries.maturity.format("MMM Do");

  const { ptPerTarget, targetPerPT, ytPerTarget, targetPerYT } = useTokenPrices(selectedSeries);

  const { targetBalance: poolTargetBalance, ptBalance: poolPTBalance } = usePoolLiquidity(selectedSeries);

  const { data: ytsIssuedPerTarget } = useSWR<BigNumber>(
    selectedSeries
      ? `/series/${selectedSeries?.adapter}/${selectedSeries?.maturity}/ytsIssuedPerTarget`
      : null,
    () => {
      if (!selectedSeries) return new BigNumber(0);
      return getYTsIssuedPerTarget(selectedSeries);
    }
  );

  const { scale } = useScale(selectedSeries);
  const wantsYTs = tradeType === "long";
  const tPerTarget = wantsYTs ? ytPerTarget : ptPerTarget;
  const tPerTargetOrUnderlying = isSwappingTarget ? tPerTarget : scale && tPerTarget?.div(scale);
  const tokenBalance = selectedSeries ? (wantsYTs ? ytBalance : ptBalance) : undefined;
  const targetAmount = isSwappingTarget ? amount : scale && amount.div(scale);
  const gainedAmount =
    targetAmount && (wantsYTs ? ytsIssuedPerTarget?.times(targetAmount) : tPerTarget?.times(targetAmount));
  const formattedGainedAmount = gainedAmount && !gainedAmount.isZero() ? gainedAmount.toString() : "0.0";
  const targetRefunded = wantsYTs ? gainedAmount && targetPerPT?.times(gainedAmount) : new BigNumber(0);

  const handleDateChange = setSelectedSeriesIndex;
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleMaxClick = () => setAmount(selectedToken.balance);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();
    const token = await getContractByAddressAndAbi(selectedToken.address, "Token", true);
    const peripheryContract = await getContract("Periphery", true);

    track(
      () => token.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${selectedToken.name}.`,
      `Unable to authorize Sense to spend ${selectedToken.name}.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsApprovalPending,
      }
    );
  };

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
    const minAccepted = bnToEthers(gainedAmount.times(1 - slippage / 100), selectedSeries.decimals);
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
          mutateBalances();
          mutate(`${userAccount?.address}/balance/${selectedSeries?.pt}`);
          mutate(`${userAccount?.address}/history/swaps`);
          mutate(`${userAccount?.address}/positions/${selectedSeries.targetName}`);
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
      return log.error("Cannot buy Principal Tokens: no target refund amount");
    }
    toggleIsPurchasePending();

    const periphery = await getContract("Periphery", true);
    const swapYTs = isSwappingTarget ? periphery.swapTargetForYTs : periphery.swapUnderlyingForYTs;
    const _amount = bnToEthers(amount, selectedToken.decimals);
    const minAccepted = bnToEthers(targetRefunded, selectedSeries.decimals);

    log.debug(
      `Calling \`Periphery.swap${isSwappingTarget ? "Target" : "Underlying"}ForYTs\` with:`,
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        amount: _amount.toString(),
        minAccepted: minAccepted.toString(),
      })
    );

    track(
      () => swapYTs(selectedSeries.adapter, selectedSeries.maturity.unix(), _amount, minAccepted),
      `Swap ${amount} ${selectedToken.name} for Yield Tokens.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for Yield Tokens.`,
      {
        mined: () => {
          setHidePreview(true);
          mutateBalances();
          mutate(`${userAccount?.address}/balance/${selectedSeries?.yt}`);
          mutate(`${userAccount?.address}/positions/${selectedSeries.targetName}`);
          mutate(`${userAccount?.address}/history/swaps`);
        },
        error: (error) => log.error(`Error on buy Yield Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPurchasePending,
      }
    );
  };

  function handleTokenChange(val: string) {
    const idx = tokens.findIndex((t) => t.name === val);
    if (idx >= 0) setSelectedTokenIdx(idx);
  }

  const impliedRate =
    scale &&
    targetPerPT &&
    selectedSeries &&
    selectedSeries.maturity &&
    getImpreciseImpliedRate(targetPerPT.times(scale), new BigNumber(1), selectedSeries.maturity);

  const formCopy = getFormCopy(tradeType, target, impliedRate, formattedMaturity);
  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    selectedToken.balance && !amount.isZero() && selectedToken.balance.isGreaterThanOrEqualTo(amount);
  const canBuy = isWalletConnected && !showApprovalButton && enoughBalance && !isPurchasePending;

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve Sense to spend your ${selectedToken.name}`;

  const buyButtonDisabled = !canBuy;
  const buyButtonHandler = wantsYTs ? handleBuyingYTs : handleBuyingPTs;

  const defaultBuyButtonText = `Buy ${wantsYTs ? "Yield Tokens" : "Principal Tokens"} with ${
    selectedToken.name
  }`;
  const balanceAwareBuyButtonText = !enoughBalance
    ? `Not enough ${selectedToken.name} balance`
    : defaultBuyButtonText;

  const ptAmountButtonText = amount.isZero()
    ? `Select a ${selectedToken.name} amount`
    : balanceAwareBuyButtonText;

  const enoughLiquidity =
    gainedAmount &&
    targetRefunded &&
    (wantsYTs ? poolTargetBalance?.gt(targetRefunded) : poolPTBalance?.gt(gainedAmount));
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const buyButtonText = !isWalletConnected
    ? `Connect your wallet to buy ${wantsYTs ? "Yield Tokens" : "Principal Tokens"}`
    : enoughLiquidityButtonText;

  const relevantPosition = positions?.find(
    (p) => p.kind === (wantsYTs ? "yt" : "pt") && p.series.maturity.isSame(selectedSeries?.maturity)
  );
  const costBasis = !hidePreview ? relevantPosition?.costBasis ?? new BigNumber(0) : undefined;
  const _tBalance = !hidePreview ? tokenBalance : undefined;
  const targetApy = relevantPosition?.apy ?? 0;
  const previews = useMemo(() => {
    if (!selectedSeries) return [];
    if (!userAccount) return [];
    const newTBalance = gainedAmount && _tBalance?.plus(gainedAmount);
    const underlyingAmount = isSwappingTarget ? scale && amount.times(scale) : amount;
    const underlyingRefunded = scale && targetRefunded?.times(scale);
    const underlyingSpent = underlyingRefunded && underlyingAmount?.minus(underlyingRefunded);
    const newCostBasis = (underlyingSpent && costBasis?.plus(underlyingSpent)) ?? new BigNumber(0);

    const shared = [
      {
        title: `${wantsYTs ? "Yield Token" : "Principal Token"} Balance`,
        unit: `${wantsYTs ? "sY" : "sP"}-${selectedSeries.targetName}`,
        oldValue: _tBalance,
        newValue: newTBalance,
      },
    ];
    let ptRows: Preview[] = [];
    let ytRows: Preview[] = [];
    if (wantsYTs) {
      const yieldUntilMaturity = calculateYieldUntilMaturity(targetApy, selectedSeries.maturity);
      const oldFuturePosition =
        targetPerYT && scale && ytBalance
          ? ytBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
          : undefined;
      const newFuturePosition =
        targetPerYT && newTBalance && scale
          ? newTBalance.times(targetPerYT).times(scale).times(yieldUntilMaturity)
          : undefined;

      const oldYield = costBasis && oldFuturePosition?.minus(costBasis);
      const newYield = newCostBasis && newFuturePosition?.minus(newCostBasis);

      const oldProfit =
        oldYield &&
        costBasis &&
        (costBasis.isZero() ? new BigNumber(0) : oldYield?.div(costBasis).times(100));
      const newProfit =
        newYield &&
        newCostBasis &&
        (newCostBasis.isZero() ? new BigNumber(0) : newYield?.div(newCostBasis).times(100));

      ytRows = [
        {
          title: (
            <WithTooltip
              content={`The estimated profit from holding all your Yield Tokens until maturity, assuming the Yield Token's target APY stays the same. The profit is denominated in % and is in terms of the Yield Tokens's underyling. E.g. for cDAI YTs, the underlying is DAI.`}
            >
              Estimated Profit
            </WithTooltip>
          ),
          unit: "%",
          oldValue: oldProfit,
          newValue: newProfit,
        },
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
        },
        {
          title: (
            <WithTooltip
              content={`The amount of yield to earn if your Principal Tokens are held until maturity. (${selectedSeries?.maturity.format(
                "MMM Do, YYYY"
              )})`}
            >
              Yield
            </WithTooltip>
          ),
          unit: selectedSeries?.underlyingName,
          oldValue: oldYield,
          newValue: newYield,
        },
        {
          title: (
            <WithTooltip
              content={`The amount of value returned from redeeming ${
                selectedSeries?.targetName
              } Principal Tokens on or after its maturity. (${selectedSeries?.maturity.format(
                "MMM Do, YYYY"
              )})`}
            >
              Position At Maturity
            </WithTooltip>
          ),
          unit: selectedSeries?.underlyingName,
          oldValue: _tBalance,
          newValue: newTBalance,
        },
      ];
    }

    return [...shared, ...ptRows, ...ytRows];
  }, [
    wantsYTs,
    targetPerYT,
    targetApy,
    ytBalance,
    amount,
    costBasis,
    gainedAmount,
    scale,
    selectedToken.name,
    amount,
    wantsYTs,
    ytBalance,
    targetPerYT,
  ]);

  return (
    <Box sx={{ width: "100%" }} {...props}>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="Trade Type"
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
          <span sx={{ pl: 2, fontSize: 1 }}>Maturity</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const currSeries = series && series[i];
          const date = currSeries?.maturity.format("MMM Do") ?? "-";

          return (
            <DateButton
              onClick={() => handleDateChange(i)}
              selected={selectedSeriesIndex === i}
              disabled={!currSeries}
              key={i}
            >
              {series ? <Text sx={{ width: "100%", fontSize: 1 }}>{date}</Text> : <Skeleton width={60} />}
            </DateButton>
          );
        })}
      </Flex>
      {formCopy}
      <Input
        sx={{ mt: 3, pr: "9rem", pb: 5, backgroundColor: "transparent" }}
        variant="large"
        placeholder="0.0"
        labelRight={
          selectedSeries ? (
            <TokenSelector value={selectedToken.value} tokens={tokens} onChange={handleTokenChange} />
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
          {tPerTargetOrUnderlying ? (
            `1 ${selectedToken.name} = ${tPerTargetOrUnderlying.toFormat(6)} ${target} ${
              wantsYTs ? "YTs" : "PTs"
            }`
          ) : (
            <Skeleton width={60} />
          )}
        </span>
      </Flex>
      <Input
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
      {wantsYTs && (
        <Box sx={{ my: 1, textAlign: "right" }}>
          <Text sx={{ fontSize: 1, color: "neutral" }}>
            and ~{targetRefunded ? targetRefunded.toFormat(4) : <Skeleton width={60} />} {target}
          </Text>
        </Box>
      )}

      {wantsYTs && <IssuanceCap series={selectedSeries} sx={{ mt: 2 }} />}

      {userAccount && (
        <div>
          <ReviewTransactionSection
            series={selectedSeries}
            wantsYTs={wantsYTs}
            yieldTokenAmount={gainedAmount}
            amount={amount}
            selectedToken={selectedToken}
          />
          <TxSettings slippage={slippage} onSlippageChange={setSlippage} sx={{ mt: 4 }} />
        </div>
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
            sx={{
              mt: 3,
            }}
          >
            {approveButtonText}
          </Button>
        )}
      </div>
    </Box>
  );
}
