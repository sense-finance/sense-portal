/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Image from "next/image";
import { useSWRConfig } from "swr";
import { Box, Flex, Text, Heading } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";
import { getAddress } from "ethers/lib/utils";

import Button from "@/components/Button";
import Input from "@/components/Input";
import WithTooltip from "@/components/WithTooltip";
import * as Dialog from "@/components/Dialog";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import {
  usePTPrice,
  SwapDirection,
  useBigNumberInput,
  useScale,
  useSwapToPTorYTPreview,
  useValidTokenTender,
  useImpliedRateChange,
  usePortfolio,
  useBalance,
  useAllowance,
} from "@/lib/hooks";
import { bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import { getContract } from "@/lib/contracts";
import { chainApi } from "@/lib/api";
import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { DEFAULT_SLIPPAGE, PRICE_IMPACT_LIMIT_PC, MATURITY_FORMAT, WETH_ADDR } from "@/lib/constants";
import { formatAddress, formatExtremeNumber, getEtherscanLink, isTokenFromSeries } from "@/lib/utils";
import { Alert } from "@/components/Alert";
import SlippageOptions from "@/components/SlippageOptions";
import * as Accordion from "@/components/Accordion";
import { SeriesWithPool, Token, WithImpliedRate } from "@/types/models";
import { PTsFaq } from "@/components/Faqs";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { getSellQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { generatePermit } from "@/lib/permit2";
import { useQuote } from "@/lib/hooks/chain/quotes";
import { CurrencySelector } from "@/components/CurrencySelector";

const log = globalLog.getLogger("FixedDialog.tsx");

interface FixedDialogProps {
  series: SeriesWithPool & WithImpliedRate;
}

export default function FixedDialog({ series }: FixedDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  const targetName = series.targetName;
  const underlyingName = series.underlyingName;
  const { price: ptPerTarget } = usePTPrice({ series: series, direction: SwapDirection.FromTarget });
  const { price: targetPerPT } = usePTPrice({ series: series, direction: SwapDirection.ToTarget });
  const { balance: pTBalance, isValidating: pTBalanceIsValidating } = useBalance(series.pt, userAddress);

  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    series.adapterMeta.verified
  );
  const { scale } = useScale(series);
  const {
    portfolio,
    mutate: mutatePortfolio,
    isValidating: portfolioIsValidating,
  } = usePortfolio(userAddress, targetName, series.maturity);
  const hidePreview = portfolioIsValidating || pTBalanceIsValidating;
  const ptPosition = portfolio?.pt[0];

  const [_isPending, toggleIsPending] = useReducer((prev) => !prev, false);
  const [amount, amountStr, handleAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const { tokens, mutate: mutateBalances } = useValidTokenTender(series, userAddress);
  const [selectedToken, setSelectedToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(series.underlying),
    name: series.underlyingName,
    symbol: series.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setSelectedToken(token);
  };
  const {
    balance: selectedTokenBalance,
    decimals: selectedTokenDecimals,
    mutate: mutateSelectedTokenBalance,
  } = useBalance(selectedToken.address, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress);
  const isPending = _isPending || isApprovalPending;

  const isSeriesToken = isTokenFromSeries(selectedToken.address, series);
  const buyToken = isSeriesToken ? ethers.constants.AddressZero : series.underlying;
  const { quote } = useQuote(
    selectedToken.address,
    buyToken,
    amountStr ? bnWithDecimals(amountStr, selectedTokenDecimals) : undefined
  );
  const amountToSwap =
    quote && quote.guaranteedPrice ? new BigNumber(quote.guaranteedPrice).times(amount) : amount;
  const { tokenOut: ptsToPurchase } = useSwapToPTorYTPreview(
    series.pool,
    series,
    amountToSwap,
    selectedToken.address.toLowerCase() === series?.target.toLowerCase()
      ? { address: series?.target }
      : { address: series?.underlying },
    false
  );
  const enoughLiquidity = ptsToPurchase !== null;

  const isSwappingTarget = selectedToken.name === targetName;

  const ptPerToken =
    scale && ptPerTarget ? (isSwappingTarget ? ptPerTarget : ptPerTarget.div(scale)) : undefined;
  const tokenPerPT =
    scale && targetPerPT ? (isSwappingTarget ? targetPerPT : targetPerPT.times(scale)) : undefined;
  const effectivePtPerToken = amount.isZero() ? ptPerToken : ptsToPurchase && ptsToPurchase.div(amount);
  const effectiveTokenPerPT =
    ptsToPurchase && (ptsToPurchase.isZero() || amount.isZero() ? tokenPerPT : amount.div(ptsToPurchase));
  const effectiveImpreciseRate =
    effectiveTokenPerPT &&
    scale &&
    chainApi.getImpreciseImpliedRate(
      isSwappingTarget ? effectiveTokenPerPT.times(scale) : effectiveTokenPerPT,
      new BigNumber(1),
      series.maturity
    );
  const formattedEffectiveImpreciseRate =
    effectiveImpreciseRate === null
      ? "---"
      : effectiveImpreciseRate && formatExtremeNumber(effectiveImpreciseRate);
  const newPTBalance =
    pTBalance && ptsToPurchase && ptsToPurchase !== null ? pTBalance.plus(ptsToPurchase) : undefined;

  const spentAmount = scale && (isSwappingTarget ? amount.times(scale) : amount);
  const costBasis =
    portfolio && !ptPosition ? new BigNumber(0) : hidePreview ? undefined : ptPosition?.costBasis;
  const newCostBasis = costBasis?.plus(spentAmount ?? new BigNumber(0));
  const formattedPTAmount = ptsToPurchase && !ptsToPurchase.isZero() ? ptsToPurchase.toFormat(6) : "0.0";

  const targetDelta = isSwappingTarget ? amount : scale && amount.div(scale);
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, series.pool, targetDelta, ptsToPurchase?.negated(), new BigNumber(0));
  const priceImpact =
    impliedRateBefore && impliedRateAfter && impliedRateAfter.minus(impliedRateBefore).abs();
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC);

  const oldProfit = costBasis?.isZero()
    ? new BigNumber(0)
    : costBasis && pTBalance?.div(costBasis).minus(1).times(100);
  const newProfit = newCostBasis?.isZero()
    ? new BigNumber(0)
    : newCostBasis && newPTBalance?.div(newCostBasis).minus(1).times(100);

  const oldYield = costBasis && pTBalance?.minus(costBasis);
  const newYield = costBasis && newCostBasis && newPTBalance?.minus(newCostBasis);

  const handleMaxClick = () => setAmount(selectedTokenBalance);

  const track = useTransactionsStore((state) => state.track);
  const { mutate } = useSWRConfig();
  const handleBuy = async () => {
    if (!ptsToPurchase) return log.error("Cannot buy Principal Tokens: preview failed");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't buy PTs because the user is not connected.");
    toggleIsPending();

    // FIXME: use user input for slippage
    const _slippage = selectedToken.address === WETH_ADDR ? 10 : slippage;
    const minAccepted = bnToEthers(ptsToPurchase.times(1 - _slippage / 100), series.decimals);
    const amountIn = bnToEthers(amount, selectedTokenDecimals);

    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      sellToken: selectedToken.address,
      sellAmount: amountIn.toString(),
      slippagePercentage: _slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPending();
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
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: amountIn.toString(),
        minAccepted: minAccepted.toString(),
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        peripheryContract.swapForPTs(
          series.adapter,
          series.maturity.unix(),
          amountIn,
          minAccepted,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Swap ${amount.toFormat(6)} ${selectedToken.name} for PTs.`,
      `Sense was unable to swap ${amount.toFormat(6)} ${selectedToken.name} for PTs.`,
      {
        mined: () => {
          mutateBalances();
          mutateSelectedTokenBalance();
          mutatePortfolio();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${targetName}`);
          mutate(`${userAddress}/history/swaps`);
        },
        error: (error) => log.error(`Error on buy Principal Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const isApproved = isWalletConnected && allowance && allowance.gt(0);
  const canBuy =
    !isPending &&
    isApproved &&
    amount.gt(0) &&
    selectedTokenBalance &&
    amount.lte(selectedTokenBalance) &&
    enoughLiquidity &&
    ptsToPurchase;
  const buttonDisabled = !canBuy || disableActions;

  return (
    <Dialog.Content
      aria-label="open fixed rate"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", maxWidth: "46rem" }),
        p: 2,
        borderRadius: "medium",
      }}
    >
      <Dialog.Header
        sx={{ p: 3 }}
        title="Buy PTs"
        description={
          <>
            <p>
              Buy <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs and hold them until
              maturity to earn a fixed APY in {series.underlyingName}.
            </p>
            <p>
              At or after maturity, redeem <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} />{" "}
              PTs to realize the fixed APY.
            </p>
            <p>
              Optional: You can sell <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs
              before maturity, but your real APY could be higher/lower than your original fixed APY.
            </p>
          </>
        }
        topLeftSlot={
          <SettingsMenu content={<SlippageOptions slippage={slippage} onSlippageChange={setSlippage} />} />
        }
      />

      <Flex sx={{ flexDirection: "column", px: 3, pb: 3 }}>
        <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral" }}>
          Selected Term
        </Heading>
        <Flex
          sx={{
            mt: 2,
            p: 3,
            justifyContent: "space-between",
            alignItems: "center",
            borderRadius: "medium",
            borderStyle: "solid",
            borderWidth: "0.1rem",
            borderColor: "border",
          }}
        >
          <div>
            <Text sx={{ display: "block", fontWeight: "bold" }}>
              {series.maturity.format(MATURITY_FORMAT)}
            </Text>
            <Text sx={{ color: "highlightNeutral" }}>{series.maturity.fromNow(true)}</Text>
          </div>
          <Text sx={{ fontSize: 4 }}>
            {formattedEffectiveImpreciseRate !== undefined ? (
              formattedEffectiveImpreciseRate
            ) : (
              <Skeleton width={60} height={20} sx={{ mx: 1 }} />
            )}
            % APY
          </Text>
        </Flex>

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
            labelRight={
              series && tokens ? (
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
            value={amountStr}
            onChange={handleAmountChange}
            after={
              isWalletConnected ? (
                <div>
                  Balance: {selectedTokenBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                  <Button variant="link" disabled={!selectedTokenBalance} onClick={handleMaxClick}>
                    MAX
                  </Button>
                </div>
              ) : (
                "Connect your wallet."
              )
            }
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
                1 {selectedToken.name} ={" "}
                {effectivePtPerToken ? (
                  effectivePtPerToken.toFormat(6)
                ) : (
                  <Skeleton width={30} sx={{ mx: 1 }} />
                )}{" "}
                {targetName} PTs
              </>
            )}
          </span>
        </Flex>

        <Input
          id="token-input"
          variant="large"
          value={formattedPTAmount}
          readOnly
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          labelRight="PTs to purchase"
        />

        {enoughLiquidity && (
          <div
            sx={{
              mt: 4,
              py: 3,
              borderTop: "0.1rem solid",
              borderBottom: "0.1rem solid",
              borderColor: "border",
            }}
          >
            <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral" }}>
              Review Transaction
            </Heading>

            <PreviewTx.Root sx={{ mt: 3 }}>
              <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
              <PreviewTx.Row
                title={`${selectedToken.name} Balance`}
                oldValue={selectedTokenBalance}
                newValue={selectedTokenBalance?.minus(amount)}
              />
              <PreviewTx.Row title="PT Balance" oldValue={pTBalance} newValue={newPTBalance} />
              <PreviewTx.InfoRow
                title={
                  <WithTooltip
                    content={`Earned on your principal investment in ${series.underlyingName} if your PTs are held until maturity`}
                  >
                    Fixed APY
                  </WithTooltip>
                }
                value={
                  effectiveImpreciseRate === null
                    ? "---"
                    : effectiveImpreciseRate
                    ? formatExtremeNumber(effectiveImpreciseRate)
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
                unit={"%"}
                oldValue={impliedRateBefore?.dp(3)}
                newValue={impliedRateAfter?.dp(3)}
                hideFullValue
                ignoreValueColor
              />
              <PreviewTx.Row
                title={
                  <WithTooltip
                    content={`The amount of ${series.underlyingName} returned from redeeming your ${
                      series.targetName
                    } PTs on or after its maturity. (${series.maturity.format(MATURITY_FORMAT)})`}
                  >
                    Position At Maturity
                  </WithTooltip>
                }
                unit={underlyingName}
                oldValue={pTBalance}
                newValue={newPTBalance}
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
                unit={underlyingName}
                oldValue={oldYield}
                newValue={newYield}
                obfuscate={ptPosition?.hasTransfers}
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
                oldValue={oldProfit}
                newValue={newProfit}
                obfuscate={ptPosition?.hasTransfers}
              />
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
          </div>
        )}

        {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

        {showImpactWarning && (
          <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
            Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider trading
            with a smaller amount.
          </Alert>
        )}

        <Button
          variant="primaryLarge"
          onClick={handleBuy}
          disabled={buttonDisabled}
          loading={isApproved && isPending}
          sx={{
            mt: 4,
            backgroundColor: !series.adapterMeta.verified && !buttonDisabled ? "warning" : undefined,
            "&:hover":
              !series.adapterMeta.verified && !buttonDisabled
                ? { backgroundColor: "mutedWarning" }
                : undefined,
          }}
        >
          {enoughLiquidity ? "Buy" : "Not enough liquidity"}
        </Button>
        {!isApproved ? (
          <Button
            variant="primaryLarge"
            onClick={handleApprove}
            disabled={isPending || disableActions}
            loading={isPending}
            sx={{
              mt: 2,
            }}
          >
            Approve spending your {selectedToken.name}
          </Button>
        ) : null}

        <Box mt={4}>
          <Accordion.Root>
            <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
              <PTsFaq />
            </Accordion.Item>
          </Accordion.Root>
        </Box>
      </Flex>
    </Dialog.Content>
  );
}
