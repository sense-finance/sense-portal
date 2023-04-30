/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import Image from "next/image";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Label, Switch, Text } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";
import { getAddress } from "ethers/lib/utils";

import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { PoolStat, DialogProps, SpaceName, Addresses } from "@/components/pool/Shared";
import { dayjs } from "@/lib/dayjs";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useSwapFee,
  useScale,
  useTotalSupply,
  useImpliedRateChange,
  useIsSeriesSettled,
  useValidTokenTender,
  useRemoveLiquidityIntoTargetPreview,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getContract } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { ethersToBn, bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import { bigNumberKFormat, formatAddress, getEtherscanLink, isTokenFromSeries } from "@/lib/utils";
import globalLog from "@/lib/logger";
import {
  DEFAULT_SLIPPAGE,
  MATURITY_FORMAT,
  PRICE_IMPACT_LIMIT_PC,
  SHOW_STETH_OFF_PEG_WARNING,
} from "@/lib/constants";
import { Alert } from "@/components/Alert";
import SlippageOptions from "@/components/SlippageOptions";
import Icon from "@/components/Icon";
import { LPsFaq } from "@/components/Faqs";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { Token } from "@/types/models";
import { CurrencySelector } from "@/components/CurrencySelector";
import { getBuyQuote } from "@/lib/api/quotes";
import { generatePermit } from "@/lib/permit2";
import { useQuote } from "@/lib/hooks/chain/quotes";
import { generateCloseDeadline } from "@/lib/chain/utils";

const log = globalLog.getLogger("RemoveDialog.tsx");

export default function RemoveDialog({ pool, series, ...props }: DialogProps): JSX.Element {
  const [liquidityToTarget, setLiquidityToTarget] = useState(true);
  const [sellPTs, setSellPTs] = useState(false);
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [lpShareAmount, lpShareAmountStr, handleLPShareAmountShare, setLPShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const { tokens } = useValidTokenTender(series, userAddress);
  const [outputToken, setOutputToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(series.underlying),
    name: series.underlyingName,
    symbol: series.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setOutputToken(token);
  };

  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    series.adapterMeta.verified
  );
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(
    { address: pool.address, name: `LP Shares of pool sP-${series.targetName} - ${series.targetName}` },
    userAddress
  );
  const { decimals: underlyingDecimals } = useBalance(series.underlying, userAddress);
  const isPending = _isPending || isApprovalPending;

  const { balance: pTBalance, mutate: mutatePTBalance } = useBalance(series.pt, userAddress);
  const {
    balance: lpShareBalance,
    decimals: lpShareDecimals,
    mutate: mutateLPShareBalance,
  } = useBalance(pool.address, userAddress);
  const { totalSupply: lpShareTotalSupply } = useTotalSupply(pool.address);

  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);
  const {
    targetOut: tExpected,
    ptAmount,
    data: liquidityPreviewData,
    mutate: mutateLiquidityPreview,
    error: liquidityPreviewError,
  } = useRemoveLiquidityIntoTargetPreview(
    { ...series, pool },
    allowance?.gt(0) ? lpShareAmount : new BigNumber(0),
    sellPTs,
    userAddress
  );
  const { scale } = useScale(series);
  const uExpected = scale && tExpected ? tExpected.times(scale) : undefined;

  const isSeriesToken = isTokenFromSeries(outputToken.address, series);
  const sellToken = isSeriesToken ? ethers.constants.AddressZero : series.underlying;
  const { quote } = useQuote(
    sellToken,
    outputToken.address,
    uExpected ? bnWithDecimals(uExpected.toString(), underlyingDecimals) : undefined
  );

  const lpShareDelta =
    lpShareAmount && lpShareBalance && BigNumber.min(lpShareAmount, lpShareBalance).negated();
  const {
    impliedRateBefore,
    impliedRateAfter,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, pool, tExpected?.negated(), new BigNumber(0), lpShareDelta);
  const priceImpact =
    impliedRateBefore && impliedRateAfter && impliedRateAfter.minus(impliedRateBefore).abs();
  // FIXME: We currently have a patch here so that the warning is shown only if the sellPTs toggle
  // is on. However, the property here is that the implied rate should stay the same if the user is
  // removing liquidity into target and not selling PTs. This is not the case now.
  const showImpactWarning = sellPTs && priceImpact?.gt(PRICE_IMPACT_LIMIT_PC);

  const handleMaxClick = () => setLPShareAmount(lpShareBalance);
  const handleCheckLiquidityToTarget = (e: React.ChangeEvent<HTMLInputElement>) =>
    setLiquidityToTarget(e.target.checked);
  const handleCheckSellPTs = (e: React.ChangeEvent<HTMLInputElement>) => setSellPTs(e.target.checked);

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleRemovingLiquidity = async () => {
    if (!lpShareTotalSupply) return log.error("Couldn't remove liquidity: missing total supply");
    if (!scale) return log.error("Couldn't remove liquidity: missing scale");
    if (!quote) return log.error("Couldn't remove liquidity: could not fill quote");
    if (!uExpected || !tExpected) return log.error("Couldn't remove liquidity: unknown amount of token out");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer)
      return log.error("Couldn't remove liquidity because the user is not connected.");
    toggleIsPending();

    const vault = await getContract("Vault");
    const peripheryContract = await getContract("Periphery", true);
    const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
    const ptIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.pt.toLowerCase());
    const pTBalance = ethersToBn(balances[ptIndex], series.decimals);
    const tBalance = ethersToBn(balances[1 - ptIndex], series.decimals);
    const shareRemoved = lpShareAmount.div(lpShareTotalSupply);
    const tExpectedFromRemove = shareRemoved.times(tBalance);
    const ptExpectedFromRemove = shareRemoved.times(pTBalance);

    const minAmountsOut: ethers.BigNumber[] = [];
    minAmountsOut[ptIndex] = bnToEthers(ptExpectedFromRemove.times(1 - slippage / 100), series.decimals);
    minAmountsOut[1 - ptIndex] = bnToEthers(tExpectedFromRemove.times(1 - slippage / 100), series.decimals);
    // When toggle is off, there is no swap, since we send the PTs back to the user
    const tExpectedFromSwap = sellPTs
      ? tExpected.minus(tExpectedFromRemove).times(1 - slippage / 100)
      : new BigNumber(0);
    const minAccepted = bnToEthers(tExpectedFromSwap, series.decimals);
    const lpAmount = bnToEthers(lpShareAmount, pool.decimals);

    const underlyingIn = bnToEthers(uExpected, underlyingDecimals);
    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: outputToken.address,
      sellAmount: underlyingIn.toString(),
    });

    const permit = await generatePermit({
      tokens: [pool.address],
      amount: lpAmount,
      spender: peripheryContract.address,
      signer,
    });

    log.debug(
      "Calling `Periphery.removeLiquidity` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: lpAmount.toString(),
        minAmountsOut: minAmountsOut.map((m) => m.toString()),
        minAccepted: minAccepted.toString(),
        intoTarget: sellPTs,
      })
    );

    const deadline = generateCloseDeadline();
    track(
      () =>
        peripheryContract.removeLiquidity(
          series.adapter,
          series.maturity.unix(),
          lpAmount,
          {
            minAmountsOut,
            minAccepted,
            deadline,
          },
          sellPTs,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Remove liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      `Sense was unable to remove liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutateLPShareBalance(newLPShareBalance && lpShareDecimals && [newLPShareBalance, lpShareDecimals]);
          mutatePTBalance();
          mutateLiquidityPreview();
          mutateImpliedRate();
          mutate(`${userAddress}/history/swaps`);
        },
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const oldRelativeShare =
    lpShareBalance && lpShareTotalSupply
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);

  const newRelativeShare =
    lpShareAmount && lpShareBalance && lpShareTotalSupply
      ? lpShareBalance.minus(lpShareAmount).div(lpShareTotalSupply.minus(lpShareAmount)).times(100)
      : undefined;

  const newLPShareBalance = lpShareAmount && lpShareBalance?.minus(lpShareAmount);

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);

  const { isSettled } = useIsSeriesSettled(series);
  const seriesMatured = series.maturity.isBefore(dayjs());
  const seriesMatureButUnsettled = seriesMatured && !isSettled;

  const isWalletConnected = !!userAddress;
  const isWstETHSeries = series.targetName === "wstETH";

  // We disable removing liquidity into underlying for wstETH while the peg is off
  const showWhileDepeg = isWstETHSeries && SHOW_STETH_OFF_PEG_WARNING;

  const previewIsPending = !liquidityPreviewError && liquidityPreviewData === undefined;
  const enoughBalance = lpShareBalance && lpShareAmount.lte(lpShareBalance);
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;

  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, isPending]
    : [
        enoughBalance ? "Remove Liquidity" : "Not enough balance",
        handleRemovingLiquidity,
        seriesMatureButUnsettled ||
          liquidityPreviewError ||
          previewIsPending ||
          (!scale && !liquidityToTarget) ||
          lpShareAmount.isZero() ||
          lpShareBalance?.isZero() ||
          !enoughBalance ||
          isPending,
      ];

  const bpi = useBreakpointIndex();

  const tokenAmountOut =
    outputToken.address.toLowerCase() === series.targetName.toLowerCase() ? tExpected : uExpected;
  const formattedOutputAmount =
    quote && quote.guaranteedPrice && uExpected && !uExpected.isZero()
      ? uExpected.times(quote.guaranteedPrice).toFormat(6)
      : isSeriesToken && tokenAmountOut && !tokenAmountOut.isZero()
      ? tokenAmountOut.toFixed(6)
      : "---";
  const formattedPrice =
    isSeriesToken && tokenAmountOut && !lpShareAmount.isZero()
      ? tokenAmountOut.div(lpShareAmount).toFormat(2)
      : quote && quote.guaranteedPrice && uExpected && !lpShareAmount.isZero()
      ? new BigNumber(quote.guaranteedPrice).times(uExpected.div(lpShareAmount)).toFormat(2)
      : "0.00";

  const description = sellPTs ? (
    <>
      Remove liquidity from the{" "}
      <SpaceName
        targetName={series.targetName}
        size={1.5}
        mr={1}
        fontSize={0}
        sx={{ display: "inline-flex", alignItems: "baseline" }}
      />{" "}
      Space Pool, sell <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs back into the
      pool, and return {liquidityToTarget ? series.targetName : series.underlyingName}.
    </>
  ) : (
    <>
      Remove liquidity from the{" "}
      <SpaceName
        targetName={series.targetName}
        size={1.5}
        mr={1}
        fontSize={0}
        sx={{ display: "inline-flex", alignItems: "baseline" }}
      />{" "}
      Space Pool and return the PTs and {liquidityToTarget ? series.targetName : series.underlyingName}.
    </>
  );

  return (
    <Dialog.Content
      aria-label="Remove Liquidity"
      sx={{ variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop" }}
      {...props}
    >
      <Dialog.Header
        title="Remove Liquidity"
        description={description}
        topLeftSlot={
          userAddress ? (
            <SettingsMenu
              content={
                <>
                  <SlippageOptions
                    slippage={slippage}
                    onSlippageChange={setSlippage}
                    sx={{ justifyContent: "space-between" }}
                  />
                  {!showWhileDepeg && (
                    <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                      <Label htmlFor="get-liquidity-in-target" sx={{ fontSize: 1, padding: 0 }}>
                        <Text sx={{ lineHeight: "default" }}>
                          Get removed liquidity in {series.targetName}?
                        </Text>
                      </Label>
                      <div>
                        <Switch
                          id="get-liquidity-in-target"
                          data-testid="get-liquidity-in-target-checkbox"
                          onChange={handleCheckLiquidityToTarget}
                          defaultChecked={liquidityToTarget}
                        />
                      </div>
                    </Flex>
                  )}
                  {series.maturity.diff() > 0 ? (
                    <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                      <Label htmlFor="sell-pts" sx={{ fontSize: 1, padding: 0 }}>
                        <WithTooltip
                          side="right"
                          content="If you’re a relatively large LP, consider removing PTs and selling them in chunks or holding them until maturity."
                        >
                          <Text sx={{ lineHeight: "default" }}>Sell PTs in the same transaction?</Text>
                        </WithTooltip>
                      </Label>
                      <div>
                        <Switch
                          id="sell-pts"
                          data-testid="sell-pts"
                          onChange={handleCheckSellPTs}
                          defaultChecked={sellPTs}
                        />
                      </div>
                    </Flex>
                  ) : undefined}
                </>
              }
            />
          ) : (
            <div />
          )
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
          labelRight="LP Shares"
          disabled={isPending && showApprovalButton}
          after={
            isWalletConnected ? (
              <div>
                Balance: {lpShareBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!lpShareBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          value={lpShareAmountStr}
          onChange={handleLPShareAmountShare}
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
        <label htmlFor="amount-out">Output Amount</label>
      </Heading>
      <Box mt={2}>
        <Input
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          id="amount-in"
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
          <>
            1 {series.targetName} LP Share = {formattedPrice} {outputToken.name}{" "}
          </>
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
      {isWalletConnected && !showApprovalButton ? (
        <Flex sx={{ mt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ mt: 3, gridTemplateColumns: "1fr 20rem auto auto" }}>
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.Row title="LP Share Balance" oldValue={lpShareBalance} newValue={newLPShareBalance} />
            <PreviewTx.Row
              title={
                <WithTooltip content="Your share of Space pool liquidity, after this operation.">
                  Relative Share
                </WithTooltip>
              }
              oldValue={oldRelativeShare}
              newValue={!liquidityPreviewError ? newRelativeShare : null}
              unit="%"
            />
            {sellPTs && series.maturity.diff() > 0 ? (
              <PreviewTx.Row
                title={
                  <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                    Market APY
                  </WithTooltip>
                }
                oldValue={impliedRateBefore}
                newValue={!liquidityPreviewError ? impliedRateAfter : null}
                unit="%"
                ignoreValueColor
              />
            ) : undefined}

            {!sellPTs && series.maturity.diff() > 0 ? (
              <PreviewTx.Row
                title={
                  <WithTooltip content="You'll received PTs after removing liquidity.">
                    PT Balance
                  </WithTooltip>
                }
                oldValue={pTBalance}
                newValue={!liquidityPreviewError ? ptAmount && pTBalance?.plus(ptAmount) : null}
              />
            ) : undefined}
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
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {showApprovalButton ? "Authorize Sense to use your LP Shares" : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

      {showImpactWarning && !seriesMatured && (
        <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
          Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider withdrawing
          with smaller amounts, or withdraw PTs (via the transaction settings menu{" "}
          <Icon
            name="gear"
            sx={{
              display: "inline-block",
              "&:hover": { color: "mutedNeutral" },
              verticalAlign: "middle",
              width: "1.6rem",
              height: "1.6rem",
            }}
          />
          ) to exit separately.
        </Alert>
      )}

      {isWstETHSeries && SHOW_STETH_OFF_PEG_WARNING && (
        <Alert title="stETH is off its peg" variant="warning" sx={{ mt: 2 }}>
          Because stETH is off its peg with ETH by more than 0.5%, converting to underlying on Sense is
          disabled. It will automatically be re-enabled when the peg is restored within our tolerance.
        </Alert>
      )}

      <Box mt={4}>
        <Tooltip
          fullWidth
          open={seriesMatureButUnsettled ? undefined : false}
          content="Once the series is settled, you'll be able to remove your liquidity. Please check again in a few hours."
        >
          <Button
            variant="primaryLarge"
            onClick={buttonHandler}
            disabled={buttonDisabled || disableActions}
            loading={isPending || previewIsPending}
            error={liquidityPreviewError}
          >
            {buttonText}
          </Button>
        </Tooltip>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            <LPsFaq />
          </Accordion.Item>
          <Accordion.Item title="Stats" value="stats">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <PoolStat
                title="TVL"
                value={
                  pool.tvl === null ? (
                    `N/A`
                  ) : pool.tvl ? (
                    `$${bigNumberKFormat(pool.tvl)}`
                  ) : (
                    <Skeleton width={50} />
                  )
                }
              />
              <PoolStat
                title={
                  <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' PTs mature, after which Space LPs can exit their liquidity position with principal protection.">
                    Maturity
                  </WithTooltip>
                }
                value={series.maturity.format(MATURITY_FORMAT)}
              />
              <PoolStat
                title={
                  <WithTooltip
                    content={
                      <>
                        The swap fee of Space.
                        <br />
                        <br />
                        This fee is deduced from the amount of future yield implied by a PT,{" "}
                        <strong>NOT</strong> the volume of a trade.
                        <br />
                        <br />
                        For example, let&apos;s assume a fee of ~5%. Before a trade, the PT price implies a
                        10% fixed APY, then when a trade occurs, the effective price of the PT will imply
                        9.47% APY, or approximately 95% of 10% (0.95 * 10 = 9.5).
                        <br />
                        <br />
                        (example used from pg 11 in yieldspace white paper)
                      </>
                    }
                  >
                    Swap Fee on Yield
                  </WithTooltip>
                }
                value={
                  <>
                    <Tooltip content={`Fee levied on yield when ${series.targetName} is sold`}>
                      {targetInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>{" "}
                    /{" "}
                    <Tooltip content="Fee levied on yield when PTs are sold">
                      {ptInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>
                  </>
                }
              />
              <PoolStat
                title={
                  <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                    Issuance Fee
                  </WithTooltip>
                }
                value={`${issuanceFeeRate}%`}
              />
            </Grid>
          </Accordion.Item>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address: pool.address, title: "Space Pool" },
                  { address: series.target, title: "Target Token" },
                  { address: series.pt, title: "Principal Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
