/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Flex, Grid, Heading, Text, Label, Switch } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";
import Image from "next/image";
import { useSWRConfig } from "swr";
import { ethers } from "ethers";
import { getAddress } from "ethers/lib/utils";

import { PT, Token, YT } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import WithTooltip from "@/components/WithTooltip";
import { Alert } from "@/components/Alert";
import { SettingsMenu } from "@/components/SettingsMenu";
import * as PreviewTx from "@/components/PreviewTx";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import { getContract } from "@/lib/contracts";
import { Addresses } from "@/components/pool/Shared";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import {
  useAllowance,
  useBalance,
  useScale,
  useIsSeriesSettled,
  useSwapFromPTorYTPreview,
  useImpliedRateChange,
  usePortfolio,
  useValidTokenTender,
} from "@/lib/hooks";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, PRICE_IMPACT_LIMIT_PC } from "@/lib/constants";
import SlippageOptions from "@/components/SlippageOptions";
import globalLog from "@/lib/logger";
import { dayjs } from "@/lib/dayjs";
import { PTsFaq } from "@/components/Faqs";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import { formatAddress, getEtherscanLink, isTokenFromSeries } from "@/lib/utils";
import { getBuyQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { generatePermit } from "@/lib/permit2";
import { CurrencySelector } from "@/components/CurrencySelector";
import { useQuote } from "@/lib/hooks/chain/quotes";
import { generateCloseDeadline } from "../../lib/chain/utils";

const log = globalLog.getLogger("PTDialog.tsx");

function useMatchingYTPos(pt: PT): Pick<YT, "kind" | "balance"> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { portfolio } = usePortfolio(userAddress);
  const matchingYT = portfolio?.yt.find(
    (p) => p.series.adapter === pt.series.adapter && p.series.maturity.isSame(pt.series.maturity)
  );
  return matchingYT ?? { kind: "yt", balance: new BigNumber(0) };
}

interface SellPTDialogProps {
  pt: PT;
  action: "exit" | "redeem";
}

export default function PTDialog({ pt, action, ...props }: SellPTDialogProps): JSX.Element {
  const { address, series } = pt;
  const yt = useMatchingYTPos(pt);
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const [isCombine, setIsCombine] = useState(false);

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

  const [ptAmount, ptAmountStr, onPTAmountChange, setPTAmount] = useBigNumberInput(new BigNumber(0.0));
  const {
    balance: pTBalance,
    mutate: mutatePTBalance,
    decimals: ptDecimals,
  } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const { decimals: outputTokenDecimals } = useBalance(outputToken.address, userAddress);

  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: `${target} PTs from this series` }, userAddress);
  const {
    allowance: ytAllowance,
    approve: handleYTApprove,
    isPending: isYTApprovalPending,
  } = useAllowance({ address: series.yt, name: `${target} YTs from this series` }, userAddress);

  const { scale: currentScale } = useScale(series);
  const { scaleAtMaturity } = useIsSeriesSettled(series);

  const { tokenOut } = useSwapFromPTorYTPreview(series?.pool, series, ptAmount, false);
  const targetAmountOut =
    action === "exit"
      ? isCombine
        ? currentScale && ptAmount.dividedBy(currentScale)
        : tokenOut
      : scaleAtMaturity && ptAmount.dividedBy(scaleAtMaturity);
  const underlyingAmountOut =
    action === "exit" ? currentScale && targetAmountOut?.times(currentScale) : ptAmount;

  const isSeriesToken = isTokenFromSeries(outputToken.address, series);
  const sellToken = isSeriesToken ? ethers.constants.AddressZero : series.underlying;
  const { quote } = useQuote(
    sellToken,
    outputToken.address,
    underlyingAmountOut ? bnWithDecimals(underlyingAmountOut?.toString(), ptDecimals) : undefined
  );

  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, series.pool, tokenOut?.negated(), ptAmount, new BigNumber(0));
  const priceImpact =
    impliedRateBefore && impliedRateAfter && impliedRateAfter.minus(impliedRateBefore).abs();
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC) && action === "exit" && !isCombine;

  const avgRealizedPnL =
    underlyingAmountOut &&
    underlyingAmountOut
      .div(ptAmount)
      .div(pt.purchasePriceInUnderlying.div(pt.totalAmount))
      .minus(1)
      .times(100);

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    if (!targetAmountOut) return log.error("Cannot sell pts: unknown target amount");
    if (!underlyingAmountOut) return log.error("Cannot sell pts: unknown underlying amount");
    if (!quote) return log.error("Cannot sell pts: could not fill quote");
    if (!outputToken) return log.error("Cannot sell pts: unknown output token");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't sell PTs because the user is not connected.");

    toggleIsPending();

    const underlyingIn = bnToEthers(underlyingAmountOut, ptDecimals);

    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: outputToken.address,
      sellAmount: underlyingIn.toString(),
      slippagePercentage: slippage / 100,
    });

    if (isLeft(quoteEither)) {
      toggleIsPending();
      return log.error(`Cannot sell pts: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const tokenAmountOut = quote.guaranteedPrice
      ? underlyingAmountOut.times(quote.guaranteedPrice)
      : new BigNumber(0);

    const minAccepted = bnToEthers(tokenAmountOut.times(1 - slippage / 100), outputTokenDecimals);
    const ptAmountIn = bnToEthers(ptAmount, ptDecimals);
    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [series.pt],
      amount: ptAmountIn,
      spender: peripheryContract.address,
      signer,
    });
    const deadline = await generateCloseDeadline();

    log.error(
      "Calling periphery.swapPTs with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: ptAmountIn.toString(),
        minAccepted: minAccepted.toString(),
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        peripheryContract.swapPTs(
          pt.series.adapter,
          maturity.unix(),
          ptAmountIn,
          deadline,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap PTs for ${outputToken.name}.`,
      `Sense was unable to swap PTs for ${outputToken.name}.`,
      {
        mined: () => {
          mutatePTBalance();
          mutateTargetBalance();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to sell Principal Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleRedeem = async () => {
    toggleIsPending();
    const divider = await getContract("Divider", true);
    track(
      async () => divider.redeem(pt.series.adapter, maturity.unix(), bnToEthers(ptAmount, series.decimals)),
      `Redeem ${ptAmount.toFormat(4)} PTs 1-for-1 with ${underlying} worth of ${target}`,
      `Sense was unable to redeem your PTs.`,
      {
        mined: () => {
          mutatePTBalance();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to redeem Principal : ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleCombine = async () => {
    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't combine because the user is not connected.");

    toggleIsPending();

    const underlyingUnlocked = BigNumber.min(ptAmount, yt.balance);
    const underlyingOut = bnToEthers(underlyingUnlocked, series.decimals);
    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: outputToken.address,
      // Subtract 2 wei to avoid rounding issues (combine into Target [rounds down] -> Unwrap [rounds down] -> Swap)
      sellAmount: underlyingOut.sub(2).toString(),
    });
    if (isLeft(quoteEither)) {
      toggleIsPending();
      return log.error(`Couldn't combine because fetching the quote failed. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [series.pt, series.yt],
      amount: underlyingOut,
      spender: peripheryContract.address,
      signer,
    });

    log.error(
      "Calling `periphery.combine` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        uBal: underlyingOut,
        userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      async () =>
        peripheryContract.combine(
          pt.series.adapter,
          maturity.unix(),
          underlyingOut,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Combine ${underlyingUnlocked.toFormat(4)} PTs with YTs to get ${ptAmount.toFormat(
        4
      )} underlying worth of ${outputToken.symbol}.`,
      `Sense was unable to combine your PTs and YTs.`,
      {
        mined: () => {
          mutatePTBalance();
          mutateTargetBalance();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to combine: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleMaxClick = () => setPTAmount(pTBalance);
  const handleMaxYTClick = () => setPTAmount(yt.balance);
  const handleCheckCombine = (e: React.ChangeEvent<HTMLInputElement>) => setIsCombine(e.target.checked);

  const ptTokenName = `sP-${target}`;
  const ytTokenName = `sY-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) || (isCombine && ytAllowance?.isEqualTo(0));
  const enoughBalance = pTBalance && !ptAmount.isZero() && pTBalance.isGreaterThanOrEqualTo(ptAmount);
  const canDoAction =
    isWalletConnected && !showApprovalButton && enoughBalance && !isPending && targetAmountOut && !!quote;
  const exceedsYTBalance = action === "exit" && isCombine && ptAmount.gt(yt.balance);

  const defaultButtonText =
    action === "exit"
      ? isCombine
        ? "Combine PTs and YTs"
        : `Sell PTs for ${outputToken.name}`
      : `Redeem PTs for ${outputToken.name}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${ptTokenName} balance` : defaultButtonText;
  const ptAmountButtonText = ptAmount.isZero() ? `Select a ${ptTokenName} amount` : balanceAwareButtonText;
  const enoughLiquidity = action !== "exit" || isCombine || tokenOut !== null;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const approveButtonText =
    isApprovalPending || isYTApprovalPending
      ? "Pending..."
      : `Approve spending your ${target} ${allowance?.isEqualTo(0) ? "PTs" : "YTs"}`;

  const approve = allowance?.isEqualTo(0) ? handleApprove : isCombine ? handleYTApprove : handleApprove;
  const [buttonText, buttonHandler, buttonDisabled, buttonError] = showApprovalButton
    ? [approveButtonText, approve, isApprovalPending || isYTApprovalPending, undefined]
    : [
        !isWalletConnected ? `Connect your wallet to ${action} PTs` : enoughLiquidityButtonText,
        action === "exit" ? (isCombine ? handleCombine : handleSell) : handleRedeem,
        action === "exit" && isCombine
          ? !isWalletConnected || exceedsYTBalance || isPending || !enoughBalance
          : !canDoAction,
        !enoughLiquidity && exceedsYTBalance,
      ];

  const title = action === "exit" ? "Exit Now" : "Redeem PTs";
  const description =
    action === "exit" ? (
      isCombine ? (
        <>
          Combine your PTs and YTs to unlock your underlying and ”
          {series.maturity.isAfter(dayjs()) ? "Early " : ""}Redeem” your PTs.
        </>
      ) : (
        <>
          Sell your {<Image alt="" src="/images/tokens/pt.svg" width={12} height={12} />} PTs on Sense Space
          to exit{series.maturity.isAfter(dayjs()) ? " early" : ""} at the current market fixed rate.
        </>
      )
    ) : (
      <>
        Redeem your {<Image alt="" src="/images/tokens/pt.svg" width={12} height={12} />} PTs for {underlying}
        . Your PTs will be burned and you will receive {target}.{" "}
        {
          <ExternalLink
            href="https://docs.sense.finance/docs/use-cases/#earning-at-a-fixed-rate"
            sx={{ color: "primary" }}
          >
            Read how
          </ExternalLink>
        }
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
    isSeriesToken && tokenAmountOut && !ptAmount.isZero()
      ? tokenAmountOut.div(ptAmount).toFormat(2)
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
              <>
                <SlippageOptions
                  slippage={slippage}
                  onSlippageChange={setSlippage}
                  sx={{ justifyContent: "space-between" }}
                />
                {action === "exit" && (
                  <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                    <Label htmlFor="combine" sx={{ fontSize: 1, padding: 0 }}>
                      <WithTooltip
                        side="right"
                        content="PTs can be combined with YTs of the same series to Early Redeem the underlying asset with zero slippage. This is useful if you are exiting your position as a large liquidity provider and you hold both PTs & YTs."
                      >
                        <Text sx={{ lineHeight: "default" }}>
                          Combine PTs with YTs, instead of selling PTs
                        </Text>
                      </WithTooltip>
                    </Label>
                    <div>
                      <Switch id="combine" onChange={handleCheckCombine} defaultChecked={isCombine} />
                    </div>
                  </Flex>
                )}
              </>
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
        <label htmlFor="amount-in">Enter Amount</label>
      </Heading>
      <Box mt={2}>
        <Input
          sx={{ pr: "9rem", pb: 5 }}
          id="amount-in"
          variant="large"
          placeholder="0.0"
          value={ptAmountStr}
          onChange={onPTAmountChange}
          after={
            isWalletConnected ? (
              <div>
                Balance: {pTBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!pTBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          labelRight={target ? ptTokenName : <Skeleton width={30} />}
        />
      </Box>

      {action === "exit" && (
        <>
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
        </>
      )}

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

      {isWalletConnected && enoughLiquidity ? (
        <>
          <PreviewTx.Root sx={{ mt: 3 }}>
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.Row
              title="PT Balance"
              oldValue={pTBalance}
              newValue={pTBalance?.minus(ptAmount)}
              unit={ptTokenName}
            />
            {action === "exit" && isCombine && (
              <PreviewTx.Row
                title={
                  <div>
                    <WithTooltip content="You're burning YTs to Early Redeem your PTs">
                      YT Balance
                    </WithTooltip>{" "}
                    <Button
                      variant="link"
                      sx={{ lineHeight: 1.2 }}
                      disabled={!yt.balance}
                      onClick={handleMaxYTClick}
                    >
                      MAX
                    </Button>
                  </div>
                }
                oldValue={yt.balance}
                newValue={yt.balance.minus(ptAmount)}
                unit={ytTokenName}
              />
            )}
            <PreviewTx.Row
              title={`${target} Balance`}
              oldValue={targetBalance}
              newValue={targetAmountOut && targetBalance?.plus(targetAmountOut)}
              unit={target}
            />

            {action === "exit" && !isCombine && (
              <PreviewTx.Row
                title={
                  <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                    Market APY
                  </WithTooltip>
                }
                oldValue={impliedRateBefore}
                newValue={impliedRateAfter}
                unit="%"
                hideFullValue
                ignoreValueColor
              />
            )}

            {!isCombine && (
              <PreviewTx.NumberRow
                title="Avg Realized PnL"
                value={ptAmount.gt(0) ? avgRealizedPnL : new BigNumber(0)}
                unit="%"
                obfuscate={pt.hasTransfers}
              />
            )}
            <PreviewTx.InfoRow
              title="Adapter"
              value={
                <AdapterInfo
                  targetName={series.targetName}
                  number={series.adapterMeta.number}
                  verified={series.adapterMeta.verified}
                  deployer={
                    <ExternalLink
                      href={getEtherscanLink(getNetwork(), series.adapterMeta.deployer, "address")}
                    >
                      {formatAddress(series.adapterMeta.deployer)}
                    </ExternalLink>
                  }
                />
              }
            />
          </PreviewTx.Root>
        </>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {!isWalletConnected ? "Connect your wallet" : "Not enough liquidity"}
          </Text>
        </Flex>
      )}

      {showImpactWarning && (
        <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
          Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider not selling
          your YTs in the same transaction or add a small amount of liquidity.
        </Alert>
      )}

      {!showApprovalButton && exceedsYTBalance && (
        <Alert title="YT Balance Exceeded" variant="error" sx={{ mt: 2 }}>
          You can combine up to the total{" "}
          <Image alt="" src="/images/tokens/yt.svg" width={12} height={12} sx={{ alignSelf: "center" }} /> YTs
          you have, which is {yt.balance.toFormat(6)}.
        </Alert>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          loading={isPending || isApprovalPending}
          onClick={buttonHandler}
          disabled={buttonDisabled}
          error={buttonError}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            <PTsFaq />
          </Accordion.Item>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address, title: "Principal Token" },
                  { address: pt.series.pool.address, title: "Space Pool" },
                  { address: pt.series.target, title: "Target Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
