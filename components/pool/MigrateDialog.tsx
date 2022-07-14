/** @jsxImportSource theme-ui */
import { useState, useReducer, PropsWithChildren, useCallback, useMemo, useEffect } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import {
  Box,
  Flex,
  Heading,
  Grid,
  Label,
  Switch,
  Text,
  Close,
  LabelProps,
  ThemeUIStyleObject,
} from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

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
  useTotalSupply,
  useImpliedRateChange,
  useIsSeriesSettled,
  useActiveSeries,
  useMigrateLiquidityPreview,
  usePoolLiquidity,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getContract } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { ethersToBn, bnToEthers, percentageDiff } from "@/lib/bignumber";
import { bigNumberKFormat, getTickerMetadata, targetToTicker } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE, PRICE_IMPACT_LIMIT_PC, SHOW_STETH_OFF_PEG_WARNING } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import SlippageOptions from "@/components/SlippageOptions";
import TokenIcon from "../TokenIcon";
import * as SeriesSelector from "../SeriesSelector";

const log = globalLog.getLogger("MigrateDialog.tsx");

function SectionLabel({ children, ...props }: PropsWithChildren<{ sx?: ThemeUIStyleObject }>) {
  return (
    <Heading
      as="h3"
      variant="text.default"
      sx={{ fontSize: 1, fontWeight: "light", color: "mutedNeutral" }}
      {...props}
    >
      {children}
    </Heading>
  );
}

export default function MigrateDialog({ pool, series, ...props }: DialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [lpShareAmount, lpShareAmountStr, handleLPShareAmountShare, setLPShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const [sellYTs, toggleSellYTs] = useReducer((sell) => !sell, false);
  const intoTarget = true;
  const [selectedSeries, setSelectedSeries] = useState<string | undefined>();

  const { series: _activeSeries } = useActiveSeries(series.targetName, { withApy: true });

  const otherSeries = _activeSeries?.filter((s) => !s.maturity.isSame(series.maturity));
  const noOtherSeries = otherSeries === undefined || otherSeries.length === 0;
  useEffect(() => {
    if (otherSeries === undefined || otherSeries.length === 0) return;
    setSelectedSeries(otherSeries[0].maturity.unix().toString());
  }, [otherSeries?.length]);
  const dstSeries = useMemo(
    () => otherSeries?.find((s) => selectedSeries && s.maturity.unix() === Number.parseInt(selectedSeries)),
    [otherSeries === undefined, selectedSeries]
  );
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(
    { address: pool.address, name: `LP Shares of pool sP-${series.targetName} - ${series.targetName}` },
    userAddress
  );
  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series.target, userAddress);
  const isPending = _isPending || isApprovalPending;

  const { balance: ptBalance } = useBalance(series.pt, userAddress);
  const { balance: ytBalance } = useBalance(dstSeries?.yt, userAddress);
  const {
    balance: srcLpShareBalance,
    decimals: srcLpShareDecimals,
    mutate: mutateSrcLpShareBalance,
  } = useBalance(pool.address, userAddress);
  const {
    balance: dstLpShareBalance,
    decimals: dstLpShareDecimals,
    mutate: mutateDstLpShareBalance,
  } = useBalance(dstSeries?.pool.address, userAddress);

  const { totalSupply: srcLpShareTotalSupply } = useTotalSupply(pool.address);
  const { totalSupply: dstLpShareTotalSupply } = useTotalSupply(dstSeries?.pool.address);

  const { targetBalance: srcPoolTBalance, ptBalance: srcPoolPtBalance } = usePoolLiquidity(series, pool);

  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);
  const {
    targetAmount: tExpected,
    ytAmount: ytExpected,
    ptAmount: ptExpected,
    totalLpShareAmount: dstTotalLpShareAmount,
    mutate: mutateLiquidityPreview,
    error: liquidityPreviewError,
  } = useMigrateLiquidityPreview(
    { ...series, pool },
    dstSeries,
    allowance?.gt(0) ? lpShareAmount : new BigNumber(0),
    { sellYTs, intoTarget }
  );

  const srcLpShareDelta =
    lpShareAmount && srcLpShareBalance && BigNumber.min(lpShareAmount, srcLpShareBalance).negated();
  const dstLpShareDelta = dstLpShareBalance && dstTotalLpShareAmount?.minus(dstLpShareBalance);

  const shareRemoved = srcLpShareTotalSupply ? lpShareAmount.div(srcLpShareTotalSupply) : new BigNumber(0);
  const tExpectedFromRemove = srcPoolTBalance && shareRemoved.times(srcPoolTBalance);
  const ptExpectedFromRemove = srcPoolPtBalance && shareRemoved.times(srcPoolPtBalance);
  const {
    impliedRateBefore: oldSrcImpliedRate,
    impliedRateAfter: newSrcImpliedRate,
    mutate: mutateSrcImpliedRate,
  } = useImpliedRateChange(
    series,
    pool,
    tExpectedFromRemove?.negated() ?? new BigNumber(0),
    ptExpectedFromRemove?.negated() ?? new BigNumber(0),
    srcLpShareDelta
  );

  const {
    impliedRateBefore: oldDstImpliedRate,
    impliedRateAfter: newDstImpliedRate,
    mutate: mutateDstImpliedRate,
  } = useImpliedRateChange(
    series,
    pool,
    tExpected ?? new BigNumber(0),
    ptExpected ?? new BigNumber(0),
    dstLpShareDelta ?? new BigNumber(0)
  );
  const srcPriceImpact =
    oldSrcImpliedRate && newSrcImpliedRate && percentageDiff(oldSrcImpliedRate, newSrcImpliedRate);
  const showImpactWarning = srcPriceImpact?.gt(PRICE_IMPACT_LIMIT_PC) && ptExpected?.lte(0);

  const handleMaxClick = () => setLPShareAmount(srcLpShareBalance);
  const oldSrcRelativeShare =
    srcLpShareBalance && srcLpShareTotalSupply
      ? srcLpShareBalance.div(srcLpShareTotalSupply).times(100)
      : new BigNumber(0);

  const newSrcRelativeShare =
    lpShareAmount && srcLpShareBalance && srcLpShareTotalSupply && lpShareAmount.lt(srcLpShareBalance)
      ? srcLpShareBalance.minus(lpShareAmount).div(srcLpShareTotalSupply.minus(lpShareAmount)).times(100)
      : new BigNumber(0);

  const oldDstRelativeShare =
    dstLpShareBalance && dstLpShareTotalSupply
      ? dstLpShareBalance.div(dstLpShareTotalSupply).times(100)
      : new BigNumber(0);

  const newDstRelativeShare =
    dstLpShareDelta && dstLpShareBalance && dstLpShareTotalSupply
      ? dstLpShareBalance.plus(dstLpShareDelta).div(dstLpShareTotalSupply.plus(dstLpShareDelta)).times(100)
      : new BigNumber(0);

  const newSrcLpShareBalance = srcLpShareBalance?.minus(lpShareAmount ?? new BigNumber(0));
  const newDstLpShareBalance = dstLpShareBalance?.plus(dstLpShareDelta ?? new BigNumber(0));

  const newTargetBalance = targetBalance?.plus(tExpected ?? new BigNumber(0));

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);

  const { isSettled } = useIsSeriesSettled(series);
  const seriesMatured = series.maturity.isBefore(dayjs());
  const seriesMatureButUnsettled = seriesMatured && !isSettled;

  const isWalletConnected = !!userAddress;
  const enoughBalance = srcLpShareBalance && lpShareAmount.lte(srcLpShareBalance);
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;

  const track = useTransactionsStore((state) => state.track);
  const { mutate } = useSWRConfig();
  const handleMigratingLiquidity = useCallback(async () => {
    if (!dstSeries) return log.error("couldn't remove liquidity: no destination series");
    if (!dstLpShareBalance || !dstLpShareDelta)
      return log.error("couldn't remove liquidity: no LP share balance");
    if (!srcLpShareTotalSupply) return log.error("couldn't remove liquidity: missing total supply");
    if (!tExpected) return log.error("couldn't remove liquidity: unknown amount of target out");
    toggleIsPending();
    const vault = await getContract("Vault");
    const { balances, tokens } = await vault.getPoolTokens(pool.poolId);
    const ptIndex = tokens.findIndex((t: string) => t.toLowerCase() === series.pt.toLowerCase());
    const ptBalance = ethersToBn(balances[ptIndex], series.decimals);
    const tBalance = ethersToBn(balances[1 - ptIndex], series.decimals);
    const shareRemoved = lpShareAmount.div(srcLpShareTotalSupply);
    const tExpectedFromRemove = shareRemoved.times(tBalance);
    const ptExpectedFromRemove = shareRemoved.times(ptBalance);

    const minAmountsOut: ethers.BigNumber[] = [];
    minAmountsOut[ptIndex] = bnToEthers(ptExpectedFromRemove.times(1 - slippage / 100), series.decimals);
    minAmountsOut[1 - ptIndex] = bnToEthers(tExpectedFromRemove.times(1 - slippage / 100), series.decimals);
    const tExpectedFromSwap = new BigNumber(0);
    const minAccepted = bnToEthers(tExpectedFromSwap, series.decimals);
    const srcLpAmount = bnToEthers(lpShareAmount, pool.decimals);
    const minBptOut = bnToEthers(dstLpShareDelta.times(1 - slippage / 100), dstSeries.pool.decimals);

    const peripheryContract = await getContract("Periphery", true);
    track(
      () =>
        peripheryContract.migrateLiquidity(
          series.adapter,
          dstSeries.adapter,
          series.maturity.unix(),
          dstSeries.maturity.unix(),
          srcLpAmount,
          minAmountsOut,
          minAccepted,
          sellYTs ? 0 : 1,
          intoTarget,
          minBptOut
        ),
      `Migrate liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      `Sense was unable to migrate liquidity from the pool sP-${series.targetName} - ${series.targetName}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutateTargetBalance(newTargetBalance && targetDecimals && [newTargetBalance, targetDecimals]);
          mutateSrcLpShareBalance(
            newSrcLpShareBalance && srcLpShareDecimals && [newSrcLpShareBalance, srcLpShareDecimals]
          );
          mutateDstLpShareBalance(
            newDstLpShareBalance && dstLpShareDecimals && [newDstLpShareBalance, dstLpShareDecimals]
          );
          mutateLiquidityPreview();
          mutateDstImpliedRate();
          mutateSrcImpliedRate();
          mutate(`${userAddress}/history/swaps`);
        },
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  }, [lpShareAmount, dstSeries, dstLpShareBalance, dstLpShareDelta, srcLpShareTotalSupply, tExpected]);

  const buttonText = showApprovalButton
    ? "Approve"
    : enoughBalance
    ? "Migrate Liquidity"
    : "Not enough balance";
  const buttonHandler = showApprovalButton ? handleApprove : handleMigratingLiquidity;
  const buttonDisabled = showApprovalButton
    ? isPending
    : seriesMatureButUnsettled ||
      liquidityPreviewError ||
      lpShareAmount.isZero() ||
      srcLpShareBalance?.isZero() ||
      !enoughBalance ||
      isPending;
  return (
    <Dialog.Content
      aria-label="Migrate Liquidity"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
        {userAddress ? (
          <SettingsMenu
            content={
              <>
                <SlippageOptions
                  slippage={slippage}
                  onSlippageChange={setSlippage}
                  sx={{ justifyContent: "space-between" }}
                />
                <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                  <Label htmlFor="sell-yts" sx={{ fontSize: 1, padding: 0 }}>
                    <WithTooltip
                      side="right"
                      content="If you’re a relatively large LP, consider not selling Yield Tokens in the same transaction, and rather sell Yield Tokens in chunks through numerous transactions."
                    >
                      <Text sx={{ lineHeight: "default" }}>Sell Yield Tokens in the same transaction?</Text>
                    </WithTooltip>
                  </Label>
                  <div>
                    <Switch id="sell-yts" onChange={toggleSellYTs} defaultChecked={sellYTs} />
                  </div>
                </Flex>
              </>
            }
          />
        ) : (
          <div />
        )}
        <Text sx={{ fontSize: 3 }}>Migrate Liquidity</Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>
        Migrate liquidity from the{" "}
        <SpaceName
          targetName={series.targetName}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
        />{" "}
        Space Pool, maturing on {series.maturity.format("MMM Do, YYYY")}, to another{" "}
        <SpaceName
          targetName={series.targetName}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ display: "inline-flex", alignItems: "baseline" }}
        />{" "}
        Space Pool.{" "}
      </Text>

      <SectionLabel sx={{ mt: 3 }}>Migrate from</SectionLabel>
      <Grid
        sx={{ backgroundColor: "muted", p: 3, mt: 2, gridTemplateColumns: "auto 1fr auto", gridColumnGap: 2 }}
      >
        <TokenIcon
          scale={3}
          token={series.underlyingName}
          assetType="pt"
          protocol={getTickerMetadata(targetToTicker(series.targetName))?.icon}
        />

        <Flex sx={{ flexDirection: "column" }}>
          <Text sx={{ fontWeight: "bold" }}>sP-{series.targetName}</Text>
          <Text sx={{ color: "mutedNeutral", fontSize: 0 }}>
            {getTickerMetadata(targetToTicker(series.targetName))?.protocol}
          </Text>
        </Flex>

        <Flex sx={{ flexDirection: "column", alignItems: "flex-end" }}>
          <Text sx={{ fontWeight: "bold" }}>{oldSrcImpliedRate?.toFormat(3)}% APY</Text>
          <Text sx={{ color: "mutedNeutral", fontSize: 0 }}>{series.maturity.format("MMM DD, YYYY")}</Text>
        </Flex>
      </Grid>

      <SectionLabel sx={{ mt: 3 }}>Enter amount</SectionLabel>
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
                Balance: {srcLpShareBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!srcLpShareBalance} onClick={handleMaxClick}>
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

      <SectionLabel sx={{ mt: 4 }}>Select series</SectionLabel>
      <SeriesSelector.Select
        defaultText={noOtherSeries ? "No series available" : undefined}
        disabled={noOtherSeries}
        value={selectedSeries ?? ""}
        onChange={setSelectedSeries}
        sx={{ mt: 2 }}
      >
        {otherSeries?.map((s) => {
          const maturity = s.maturity.unix().toString();
          return (
            <SeriesSelector.Item
              key={maturity}
              value={maturity}
              apy={s.impliedRate}
              targetName={s.targetName}
              maturity={s.maturity}
              adapterDeployer={s.adapterMeta.deployer}
              adapterNumber={s.adapterMeta.number}
            />
          );
        })}
      </SeriesSelector.Select>

      <SectionLabel sx={{ mt: 4 }}>Transaction Review</SectionLabel>
      {isWalletConnected && !showApprovalButton && selectedSeries ? (
        <div>
          <PreviewTx.Root sx={{ mt: 3, gridTemplateColumns: "1fr auto auto auto 2rem auto auto auto" }}>
            <div></div>
            <div sx={{ gridColumn: "2 / span 3", justifySelf: "center" }}>
              <PreviewTx.Title sx={{ whiteSpace: "normal" }}>
                SP-{series.targetName}-{series.maturity.format("DD-MM")}
              </PreviewTx.Title>
            </div>
            <div></div>
            <div sx={{ gridColumn: "6 / span 3", justifySelf: "center" }}>
              <PreviewTx.Title sx={{ whiteSpace: "normal" }}>
                SP-{dstSeries?.targetName}-{dstSeries?.maturity.format("DD-MM")}
              </PreviewTx.Title>
            </div>

            <PreviewTx.Title sx={{ whiteSpace: "normal", maxWidth: "6rem" }}>LP Share</PreviewTx.Title>
            <PreviewTx.Data oldValue={srcLpShareBalance} newValue={newSrcLpShareBalance} />
            <div></div>
            <PreviewTx.Data oldValue={dstLpShareBalance} newValue={newDstLpShareBalance} />

            {(sellYTs || intoTarget) && (
              <>
                <PreviewTx.Title sx={{ whiteSpace: "normal", maxWidth: "6rem" }}>
                  Relative Share
                </PreviewTx.Title>
                <PreviewTx.Data oldValue={oldSrcRelativeShare} newValue={newSrcRelativeShare} />
                <div></div>
                <PreviewTx.Data oldValue={oldDstRelativeShare} newValue={newDstRelativeShare} unit="%" />

                <PreviewTx.Title sx={{ whiteSpace: "normal", maxWidth: "6rem" }}>
                  Implied Rate
                </PreviewTx.Title>
                <PreviewTx.Data
                  oldValue={oldSrcImpliedRate}
                  newValue={newSrcImpliedRate}
                  hideFullValue={true}
                />
                <div></div>
                <PreviewTx.Data
                  oldValue={oldDstImpliedRate}
                  newValue={newDstImpliedRate}
                  unit="%"
                  hideFullValue={true}
                />
              </>
            )}
          </PreviewTx.Root>
          <PreviewTx.Root sx={{ mt: 3, gridTemplateColumns: "1fr auto auto auto" }}>
            <PreviewTx.Title sx={{ whiteSpace: "normal" }}>{series.targetName} Balance</PreviewTx.Title>
            <PreviewTx.Data
              oldValue={targetBalance}
              newValue={(tExpected && targetBalance?.plus(tExpected)) ?? targetBalance}
            />
            {!intoTarget && (
              <>
                <PreviewTx.Title sx={{ whiteSpace: "normal" }}>
                  PT Balance (sP-{series.targetName}-{series.maturity.format("DD-MM")})
                </PreviewTx.Title>
                <PreviewTx.Data
                  oldValue={ptBalance}
                  newValue={(ptExpected && ptBalance?.plus(ptExpected)) ?? ptBalance}
                />
              </>
            )}

            {!sellYTs && (
              <>
                <PreviewTx.Title sx={{ whiteSpace: "normal" }}>
                  YT Balance (sY-{dstSeries?.targetName}-{dstSeries?.maturity.format("DD-MM")})
                </PreviewTx.Title>
                <PreviewTx.Data
                  oldValue={ytBalance}
                  newValue={(ytExpected && ytBalance?.plus(ytExpected)) ?? ytBalance}
                />
              </>
            )}
          </PreviewTx.Root>
        </div>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {showApprovalButton
              ? "Authorize Sense to use your LP Shares"
              : !isWalletConnected
              ? "Connect your wallet"
              : "Select a series"}
          </Text>
        </Flex>
      )}

      {showImpactWarning && !seriesMatured && (
        <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
          Your transaction will impact the implied rate by {srcPriceImpact?.toFormat(2)}%. Consider removing a
          smaller amount of liquidity.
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
            disabled={buttonDisabled}
            loading={isPending}
          >
            {buttonText}
          </Button>
        </Tooltip>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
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
                  <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection.">
                    Maturity
                  </WithTooltip>
                }
                value={series.maturity.format("MMM Do, YYYY")}
              />
              <PoolStat
                title={
                  <WithTooltip
                    content={
                      <>
                        The swap fee of Space.
                        <br />
                        <br />
                        This fee is deduced from the amount of future yield implied by a Principal Token,{" "}
                        <strong>NOT</strong> the volume of a trade.
                        <br />
                        <br />
                        For example, let&apos;s assume a fee of ~5%. Before a trade, the Principal Token price
                        implies a 10% fixed APY, then when a trade occurs, the effective price of the
                        Principal Token will imply 9.47% APY, or approximately 95% of 10% (0.95 * 10 = 9.5).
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
                    <Tooltip content="Fee levied on yield when Principal Tokens are sold">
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
          <Accordion.Item title="Addresses" value="addresses" sx={{ pt: 3 }}>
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
