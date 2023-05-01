/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState, ReactElement } from "react";
import { useSWRConfig } from "swr";
import { Box, Flex, Spinner, ThemeUIStyleObject, Text } from "theme-ui";
import * as RadioGroup from "@radix-ui/react-radio-group";
import Skeleton from "react-loading-skeleton";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";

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
} from "@/lib/hooks";
import type { ActiveSeriesResponse } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { getContract } from "@/lib/contracts";
import { bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import globalLog from "@/lib/logger";
import * as Select from "@/components/Select";
import SlippageOptions from "@/components/SlippageOptions";
import { SettingsMenu } from "@/components/SettingsMenu";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import {
  DEFAULT_SLIPPAGE,
  DEPRECATED_ADAPTERS,
  DEPRECATED_SERIES,
  MIN_YT_BUY_INPUT_AMOUNT,
  PRICE_IMPACT_LIMIT_PC,
  WETH_ADDR,
} from "@/lib/constants";
import { SeriesWithPool, Token } from "@/types/models";
import { formatExtremeNumber, formatTargetSymbol, getSeriesId, isTokenFromSeries } from "@/lib/utils";
import { Alert } from "@/components/Alert";
import * as Accordion from "@/components/Accordion";
import { getImpreciseImpliedRate } from "@/lib/api/chain";
import { chainApi } from "@/lib/api";
import { PTsFaq, YTsFaq } from "@/components/Faqs";
import { AdapterAndMaturityInfo } from "./Shared";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { getSellQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { generatePermit } from "@/lib/permit2";
import { ReviewTransactionSection } from "./ReviewTransactionSection";
import { CurrencySelector } from "../CurrencySelector";
import { getAddress } from "ethers/lib/utils";
import { useQuote } from "@/lib/hooks/chain/quotes";
import { generateCloseDeadline } from "../../lib/chain/utils";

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

interface TradeFormWrapperProps {
  target: string;
  defaultTradeType?: TradeType;
  defaultMaturity?: number;
  sx?: ThemeUIStyleObject;
}

export default function TradeFormWrapper({ target, ...props }: TradeFormWrapperProps): JSX.Element | null {
  const { series } = useActiveSeries(target);

  return series ? <TradeForm series={series} {...props} /> : null;
}

type TradeFormProps = {
  series: ActiveSeriesResponse;
  defaultTradeType?: TradeType;
  defaultMaturity?: number;
  sx?: ThemeUIStyleObject;
};

function TradeForm({ series, defaultTradeType, defaultMaturity, ...props }: TradeFormProps): JSX.Element {
  const [selectedSeriesIndex, setSelectedSeriesIndex] = useState(0);
  const selectedSeries = series[selectedSeriesIndex];
  const [tradeType, setTradeType] = useState(defaultTradeType || "short");
  useEffect(() => {
    if (defaultMaturity && series) {
      setSelectedSeriesIndex(series.findIndex((s) => s.maturity.unix() === defaultMaturity));
    }
  }, [defaultMaturity, series]);

  const [isPurchasePending, toggleIsPurchasePending] = useReducer((prevPending) => !prevPending, false);
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: adapterTargetBalance } = useBalance(selectedSeries?.target, selectedSeries?.adapter);

  const { tokens } = useValidTokenTender(selectedSeries, userAddress);
  const [selectedToken, setSelectedToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(selectedSeries.underlying),
    name: selectedSeries.underlyingName,
    symbol: selectedSeries.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setSelectedToken(token);
  };
  const {
    balance: selectedTokenBalance,
    decimals: selectedTokenDecimals,
    mutate: mutateSelectedTokenBalance,
  } = useBalance(selectedToken.address, userAddress);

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
  const isSeriesToken = isTokenFromSeries(selectedToken.address, selectedSeries);
  const buyToken = isSeriesToken ? ethers.constants.AddressZero : selectedSeries.underlying;
  const { quote } = useQuote(
    selectedToken.address,
    buyToken,
    amountStr ? bnWithDecimals(amountStr, selectedTokenDecimals) : undefined
  );
  const amountToSwap =
    quote && quote.guaranteedPrice ? new BigNumber(quote.guaranteedPrice).times(amount) : amount;
  const { tokenOut: gainedAmount, targetOut: targetRefunded } = useSwapToPTorYTPreview(
    selectedSeries?.pool,
    selectedSeries,
    amountToSwap,
    selectedToken.address.toLowerCase() === selectedSeries?.target.toLowerCase()
      ? { address: selectedSeries?.target }
      : { address: selectedSeries?.underlying },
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
  const handleMaxClick = () => setAmount(selectedTokenBalance);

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
    const amountIn = bnToEthers(amount, selectedTokenDecimals);

    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: selectedSeries.underlying, target: selectedSeries.target },
      sellToken: selectedToken.address,
      sellAmount: amountIn.toString(),
      slippagePercentage: _slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPurchasePending();
      return log.error(`Cannot buy Principal Tokens: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [selectedToken.address],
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
        receiver: userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    const deadline = generateCloseDeadline();
    track(
      () =>
        peripheryContract.swapForPTs(
          selectedSeries.adapter,
          selectedSeries.maturity.unix(),
          amountIn,
          deadline,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap ${amount} ${selectedToken.name} for PTs.`,
      `Sense was unable to swap ${amount} ${selectedToken.name} for PTs.`,
      {
        mined: () => {
          mutateSelectedTokenBalance();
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
    const amountIn = bnToEthers(amount, selectedTokenDecimals);

    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: selectedSeries.underlying, target: selectedSeries.target },
      sellToken: selectedToken.address,
      sellAmount: amountIn.toString(),
      slippagePercentage: _slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPurchasePending();
      return log.error(`Cannot buy Yield Tokens: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [selectedToken.address],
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

    const deadline = generateCloseDeadline();
    track(
      () =>
        peripheryContract.swapForYTs(
          selectedSeries.adapter,
          selectedSeries.maturity.unix(),
          amountIn,
          deadline,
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
          mutateSelectedTokenBalance();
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
    selectedTokenBalance && !amount.isZero() && selectedTokenBalance.isGreaterThanOrEqualTo(amount);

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
          selectedSeries && tokens ? (
            <CurrencySelector
              onCurrencySelect={handleCurrencySelect}
              defaultSelectedCurrency={selectedToken}
              extraCurrencies={
                {
                  [getAddress(tokens[0].address)]: tokens[0],
                  [getAddress(tokens[1].address)]: tokens[1],
                } as Record<string, Token>
              }
            />
          ) : (
            <Skeleton width={30} />
          )
        }
        after={
          isWalletConnected ? (
            <div>
              Balance: {selectedTokenBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
              <Button variant="link" disabled={!selectedTokenBalance} onClick={handleMaxClick}>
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
              {formatTargetSymbol(selectedSeries.targetName)} {wantsYTs ? "YTs" : "PTs"}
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
            {wantsYTs ? "sY" : "sP"}-{formatTargetSymbol(selectedSeries.targetName)}:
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
