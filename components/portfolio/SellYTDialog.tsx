/** @jsxImportSource theme-ui */
import Skeleton from "react-loading-skeleton";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Grid, Heading, Flex, Text } from "theme-ui";
import BigNumber from "bignumber.js";
import Image from "next/image";
import { useSWRConfig } from "swr";

import Input from "@/components/Input";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import { getContract } from "@/lib/contracts";
import { SwapKind, Token, YT } from "@/types/models";
import { Addresses } from "@/components/pool/Shared";
import {
  useBigNumberInput,
  useImpliedRateChange,
  useSwapFromPTorYTPreview,
  useSwapToPTorYTPreview,
  useValidTokenTender,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import { useAllowance, useBalance, useScale } from "@/lib/hooks";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT } from "@/lib/constants";
import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import WithTooltip from "@/components/WithTooltip";
import { YTsFaq } from "@/components/Faqs";
import { useReducer, useState } from "react";
import { SettingsMenu } from "@/components/SettingsMenu";
import SlippageOptions from "@/components/SlippageOptions";
import { getBuyQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { generatePermit } from "@/lib/permit2";
import { generateCloseDeadline } from "@/lib/chain/utils";
import { getAddress } from "ethers/lib/utils";
import { isTokenFromSeries } from "../../lib/utils";
import { ethers } from "ethers";
import { useQuote } from "../../lib/hooks/chain/quotes";
import { CurrencySelector } from "../CurrencySelector";

const log = globalLog.getLogger("SellYTDialog.tsx");

interface SellYTDialogProps {
  yt: YT;
}

export default function SellYTDialog({ yt, ...props }: SellYTDialogProps): JSX.Element {
  const { address, series } = yt;
  const { targetName: target, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const [ytAmount, ytAmountStr, onYTAmountChange, setYTAmount] = useBigNumberInput(new BigNumber(0));

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { tokens } = useValidTokenTender(series, userAddress);
  const [outputToken, setOutputToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(series.underlying),
    name: series.underlyingName,
    symbol: series.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setOutputToken(token);
  };

  const {
    balance: ytBalance,
    mutate: mutateYTBalance,
    decimals: ytDecimals,
  } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: `${target} YTs from this series` }, userAddress);
  const { scale } = useScale(series);
  const { tokenOut: targetAmountOut, mutate: mutateSwapPreview } = useSwapFromPTorYTPreview(
    series?.pool,
    series,
    ytAmount,
    true
  );
  const underlyingAmountOut = scale && targetAmountOut?.times(scale);
  const handleMaxClick = () => setYTAmount(ytBalance);

  const { tokenOut: targetNeededToBuyPTs, mutate: mutateTargetPreview } = useSwapToPTorYTPreview(
    series.pool,
    series,
    ytAmount || new BigNumber(0),
    { address: series.target },
    false,
    SwapKind.GIVEN_OUT
  );

  const isSeriesToken = isTokenFromSeries(outputToken.address, series);
  const sellToken = isSeriesToken ? ethers.constants.AddressZero : series.underlying;
  const { quote } = useQuote(
    sellToken,
    outputToken.address,
    underlyingAmountOut ? bnWithDecimals(underlyingAmountOut?.toString(), ytDecimals) : undefined
  );

  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    series,
    series.pool,
    targetNeededToBuyPTs ?? new BigNumber(0),
    targetNeededToBuyPTs ? ytAmount.negated() : undefined,
    new BigNumber(0)
  );
  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    if (!targetAmountOut) return log.error("Cannot sell yts: unknown target amount");
    if (!outputToken) return log.error("Cannot sell yts: unknown output token");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't sell yts because the user is not connected.");

    toggleIsSwapPending();

    const minAccepted = bnToEthers(targetAmountOut.times(1 - slippage / 100), series.decimals);
    const ytAmountIn = bnToEthers(ytAmount, series.decimals);

    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: series.underlying,
      sellAmount: ytAmountIn.toString(),
      slippagePercentage: slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsSwapPending();
      return log.error(`Cannot sell yts: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [series.yt],
      amount: ytAmountIn,
      spender: peripheryContract.address,
      signer,
    });

    const deadline = generateCloseDeadline();
    track(
      () =>
        peripheryContract.swapYTs(
          yt.series.adapter,
          maturity.unix(),
          ytAmountIn,
          deadline,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap YTs for ${ytAmount} ${target}.`,
      `Sense was unable to swap YTs for ${ytAmount} ${target}.`,
      {
        mined: () => {
          mutateYTBalance();
          mutateTargetBalance();
          mutateSwapPreview();
          mutateTargetPreview();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when selling YTs: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const assetName = `sY-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughLiquidity = !!targetAmountOut;
  const enoughBalance = ytBalance && !ytAmount.isZero() && ytBalance.isGreaterThanOrEqualTo(ytAmount);
  const canSell =
    isWalletConnected && !showApprovalButton && enoughBalance && enoughLiquidity && !isSwapPending;

  const approveButtonText = isApprovalPending ? "Pending..." : `Approve spending your ${target} YTs`;

  const defaultButtonText = `Sell YTs for ${outputToken.symbol}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : balanceAwareButtonText;

  const amountButtonText = ytAmount.isZero() ? `Select a ${target} amount` : enoughLiquidityButtonText;

  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? [approveButtonText, handleApprove, isApprovalPending]
    : [!isWalletConnected ? `Connect your wallet to sell YTs` : amountButtonText, handleSell, !canSell];

  const avgUnderlyingPerYT =
    scale &&
    yt.accruedYieldInTarget &&
    ytBalance &&
    targetAmountOut
      ?.plus(yt.accruedYieldInTarget.times(ytAmount.div(ytBalance)))
      .div(ytAmount)
      .times(scale);
  const historicalAvgUnderlyingPerYT = yt.purchasePriceInUnderlying.div(yt.totalAmount);
  const avgRealizedPnL = avgUnderlyingPerYT?.div(historicalAvgUnderlyingPerYT).minus(1).times(100);

  const title = `Sell YTs`;
  const description = (
    <>
      Sell <Image alt="" src="/images/tokens/yt.svg" width={12} height={12} /> YTs on Sense Space.{" "}
      <ExternalLink
        href="https://docs.sense.finance/docs/use-cases/#trading-future-yields"
        sx={{ color: "primary" }}
      >
        Read how
      </ExternalLink>
    </>
  );

  const bpi = useBreakpointIndex();
  const tokenAmountOut =
    outputToken.address.toLowerCase() === series.targetName.toLowerCase()
      ? targetAmountOut
      : underlyingAmountOut;
  const formattedOutputAmount =
    quote && quote.guaranteedPrice && underlyingAmountOut
      ? underlyingAmountOut.times(quote.guaranteedPrice).toFormat(6)
      : isSeriesToken
      ? tokenAmountOut?.toFixed(6)
      : "---";
  const formattedPrice =
    isSeriesToken && tokenAmountOut && !ytAmount.isZero()
      ? tokenAmountOut.div(ytAmount).toFormat(2)
      : quote && quote.guaranteedPrice
      ? new BigNumber(quote.guaranteedPrice).toFormat(2)
      : "0.00";

  return (
    <Dialog.Content
      aria-label="position dialog"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Dialog.Header
        title={title}
        description={description}
        topLeftSlot={
          <SettingsMenu
            content={
              <SlippageOptions
                slippage={slippage}
                onSlippageChange={setSlippage}
                sx={{ justifyContent: "space-between" }}
              />
            }
          />
        }
      />

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Enter Amount
      </Heading>
      <Box mt={2}>
        <Input
          sx={{ pr: "9rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          value={ytAmountStr}
          onChange={onYTAmountChange}
          after={
            isWalletConnected ? (
              <div>
                Balance: {ytBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!ytBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          labelRight={target ? assetName : <Skeleton width={30} />}
        />
      </Box>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        <label htmlFor="amount-in">Output Amount</label>
      </Heading>
      <Box mt={2}>
        <Input
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          id="amount-out"
          variant="large"
          placeholder="0.0"
          readOnly
          labelRight={
            series && tokens ? (
              <CurrencySelector
                onCurrencySelect={handleCurrencySelect}
                defaultSelectedCurrency={outputToken}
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
          value={formattedOutputAmount}
        />
      </Box>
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
          {enoughLiquidity && (
            <>
              1 {series.targetName} PT = {formattedPrice} {outputToken.name}{" "}
            </>
          )}
        </span>
      </Flex>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Transaction Review
      </Heading>

      {enoughLiquidity ? (
        <>
          <PreviewTx.Root sx={{ mt: 3 }}>
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.Row
              title="YT Balance"
              oldValue={ytBalance}
              newValue={ytBalance?.minus(ytAmount)}
              unit={assetName}
            />
            <PreviewTx.Row
              title={`${series.targetName} Balance`}
              oldValue={targetBalance}
              newValue={targetAmountOut && targetBalance?.plus(targetAmountOut)}
              unit={series.targetName}
            />
            <PreviewTx.Row
              title={
                <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                  Market APY
                </WithTooltip>
              }
              oldValue={impliedRateBefore?.dp(3)}
              newValue={impliedRateAfter?.dp(3)}
              unit="%"
              hideFullValue
              ignoreValueColor
            />
            <PreviewTx.NumberRow
              title="Avg Realized PnL"
              value={ytAmount.gt(0) ? avgRealizedPnL : new BigNumber(0)}
              unit="%"
              obfuscate={yt.hasTransfers}
            />
          </PreviewTx.Root>
        </>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>Not enough liquidity</Text>
        </Flex>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          loading={isSwapPending || isApprovalPending}
          onClick={buttonHandler}
          disabled={buttonDisabled}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            <YTsFaq />
          </Accordion.Item>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address, title: "Yield Token" },
                  { address: yt.series.pool.address, title: "Space Pool" },
                  { address: yt.series.target, title: "Target Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
