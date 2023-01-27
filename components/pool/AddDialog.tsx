/** @jsxImportSource theme-ui */
import { useState, useReducer } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Label, Switch, Text } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import TokenSelector from "@/components/TokenSelector";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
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
  useTotalSupply,
  useAddLiquidityPreview,
  useSwapFee,
  useValidTokenTender,
  useImpliedRateChange,
  useScale,
  usePoolLiquidity,
  useSwapToPTorYTPreview,
  usePTPrice,
  SwapDirection,
  useRate,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { SwapKind } from "@/types/models";
import { getContract } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, percentageDiff } from "@/lib/bignumber";
import { bigNumberKFormat, formatAddress, getEtherscanLink, targetToTicker } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, PRICE_IMPACT_LIMIT_PC } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import SlippageOptions from "@/components/SlippageOptions";
import { calculatePoolApy, getTargetForIssuance } from "@/lib/api/chain";
import { LPsFaq } from "@/components/Faqs";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import { useSenseState } from "@/lib/hooks/chain/protocol";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";

const log = globalLog.getLogger("AddDialog.tsx");

export default function AddDialog({ pool, series, ...props }: DialogProps): JSX.Element {
  const [sellYTs, setSellYTs] = useState(false);
  const [allowUnverified, toggleAllowUnverified] = useReducer((prev) => !prev, false);
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(1);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  function onTokenChange(token: string) {
    const i = tokens.findIndex((t) => t.value === token);
    if (i !== -1) setSelectedTokenIdx(i);
  }

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [
    selectedTokenAmount,
    selectedTokenAmountStr,
    handleSelectedTokenAmountChange,
    setSelectedTokenAmount,
  ] = useBigNumberInput(new BigNumber(0));

  const { tokens, mutate: mutateBalances } = useValidTokenTender(series, userAddress);

  const selectedToken = tokens[selectedTokenIdx];
  const [target] = tokens;
  const liquidityFromTarget = selectedToken.address === series.target;
  const {
    balance: ytBalance,
    decimals: ytDecimals,
    mutate: mutateYTsBalance,
  } = useBalance(series.yt, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress, () => mutateLiquidityPreview());
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const isPending = _isPending || isApprovalPending;

  const {
    balance: lpShareBalance,
    decimals: lpShareDecimals,
    mutate: mutateLPShareBalance,
  } = useBalance(pool.address, userAddress);
  const { rate: latestRate } = useRate(targetToTicker(series.targetName));
  const { price: targetPerPT } = usePTPrice({
    series: { ...series, pool },
    direction: SwapDirection.ToTarget,
  });
  const { totalSupply: lpShareTotalSupply, mutate: mutateTotalSupply } = useTotalSupply(pool.address);
  const { targetBalance, pTBalance, mutate: mutatePoolLiquidity } = usePoolLiquidity(series, pool);
  const { balance: adapterTargetBalance } = useBalance(series.target, series.adapter);
  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);

  const {
    targetAmount,
    issuedYTsAmount,
    lpSharesDelta,
    data: liquidityPreviewData,
    mutate: mutateLiquidityPreview,
    error: liquidityPreviewError,
  } = useAddLiquidityPreview(
    pool,
    series,
    allowance?.isZero() ? new BigNumber(0) : selectedTokenAmount,
    selectedToken,
    { sellYTs },
    userAddress
  );
  const { tokenOut: targetNeededToBuyPTs } = useSwapToPTorYTPreview(
    pool,
    series,
    issuedYTsAmount || new BigNumber(0),
    { address: series.target },
    false,
    SwapKind.GIVEN_OUT
  );

  const { scale } = useScale(series);
  const isSwappingTarget = selectedToken.address.toLowerCase() === series.target.toLowerCase();
  const targetAmountIn = scale && (isSwappingTarget ? selectedTokenAmount : selectedTokenAmount.div(scale));
  const targetForIssuance =
    scale &&
    pTBalance &&
    targetBalance &&
    targetAmountIn &&
    getTargetForIssuance({
      issuanceFee: series.issuanceFee,
      targetAmount: targetAmountIn,
      scale,
      targetBalance,
      pTBalance,
    });

  const targetDelta = sellYTs
    ? targetAmount &&
      targetForIssuance &&
      targetNeededToBuyPTs &&
      targetAmountIn?.minus(targetForIssuance).plus(targetNeededToBuyPTs)
    : targetForIssuance && targetAmountIn?.minus(targetForIssuance);
  const ptDelta = sellYTs ? new BigNumber(0) : issuedYTsAmount;
  const {
    impliedRateBefore,
    impliedRateAfter,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    series,
    pool,
    targetDelta !== null ? targetDelta : undefined,
    ptDelta,
    lpSharesDelta
  );
  const priceImpact =
    impliedRateBefore && impliedRateAfter && percentageDiff(impliedRateBefore, impliedRateAfter);
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC) && sellYTs;

  const newLPTotalSupply = lpSharesDelta && lpShareTotalSupply?.plus(lpSharesDelta);
  const newLPShareBalance = liquidityPreviewError
    ? null
    : lpSharesDelta
    ? lpShareBalance?.plus(lpSharesDelta)
    : undefined;
  const oldRelativeShare =
    lpShareBalance && lpShareTotalSupply && !lpShareTotalSupply.isZero()
      ? lpShareBalance.div(lpShareTotalSupply).times(100)
      : new BigNumber(0);

  const newRelativeShare = liquidityPreviewError
    ? null
    : newLPShareBalance && newLPTotalSupply && newLPShareBalance.div(newLPTotalSupply).times(100);
  const newYTBalance = liquidityPreviewError ? null : issuedYTsAmount && ytBalance?.plus(issuedYTsAmount);
  const newTargetAmount = liquidityPreviewError
    ? null
    : target.balance
        ?.minus(selectedToken.address === series.target ? selectedTokenAmount : new BigNumber(0))
        .plus(targetAmount ?? new BigNumber(0));
  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);
  const targetGained = liquidityPreviewError ? null : targetAmount;
  const poolApy =
    scale && targetPerPT && latestRate && latestRate.apyBase !== null
      ? calculatePoolApy(pool, series.issuance, series.maturity, latestRate.apyBase, scale)
      : null;

  const handleMaxClick = () => setSelectedTokenAmount(selectedToken.balance);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => setSellYTs(e.target.checked);

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleAddingLiquidity = async () => {
    if (!lpSharesDelta) return log.error("couldn't add liquidity: unknown amount of lp shares out");

    toggleIsPending();

    const minBptOut = bnToEthers(lpSharesDelta.times(1 - slippage / 100), pool.decimals);
    log.debug(
      "Calling `Periphery.addLiquidity*` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        amount: bnToEthers(selectedTokenAmount, selectedToken.decimals).toString(),
        mode: sellYTs ? "sell yts" : "hodl yts",
        minBptOut: minBptOut.toString(),
      })
    );

    const peripheryContract = await getContract("Periphery", true);
    const addLiquidity = liquidityFromTarget
      ? peripheryContract.addLiquidityFromTarget
      : peripheryContract.addLiquidityFromUnderlying;

    track(
      () =>
        addLiquidity(
          series.adapter,
          series.maturity.unix(),
          bnToEthers(selectedTokenAmount, selectedToken.decimals),
          sellYTs ? 0 : 1,
          // This final param is `minBptOut`, which is a guard where we can ensure users don't get fewer BPT
          // back than they might expect (imagine a sandwhich attack where
          // someone makes a big deposit moments before the `addLiquidity` goes through).
          minBptOut
        ),
      `Add liquidity to the pool sP-${series.targetName} - ${series.targetName} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      `Sense was unable to add liquidity to the pool sP-${series.targetName} - ${series.targetName} with ${selectedTokenAmount} of ${selectedToken.name}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutateBalances();
          newYTBalance && ytDecimals && mutateYTsBalance([newYTBalance, ytDecimals]);
          newLPShareBalance && lpShareDecimals && mutateLPShareBalance([newLPShareBalance, lpShareDecimals]);
          mutateLiquidityPreview();
          mutate(`${userAddress}/history/swaps`);
          mutatePoolLiquidity();
          mutateTotalSupply();
          mutateImpliedRate();
        },
        error: (error) => log.error(`Error on add liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const { permissionless } = useSenseState();
  const unverifiedAdapter = !series.adapterMeta.verified;
  const unverifiedNotAllowed = unverifiedAdapter && !allowUnverified;
  const showUnverifiedWarning = isWalletConnected && permissionless && unverifiedAdapter;

  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const [buttonTextBeforeMaturity, buttonHandler, buttonDisabledBeforeMaturity] = needsApproval
    ? [`Approve spending your ${selectedToken.name}`, handleApprove, allowUnverified]
    : [
        "Add Liquidity",
        handleAddingLiquidity,
        selectedTokenAmount.isZero() ||
          !selectedToken.balance ||
          selectedToken.balance.isLessThan(selectedTokenAmount),
      ];

  const now = dayjs();
  const isMatured = now.unix() >= series.maturity.unix();
  const notEnoughBalance = !!selectedToken.balance?.lt(selectedTokenAmount);
  const exceedsIssuanceCap =
    series.guarded &&
    series.cap &&
    targetForIssuance &&
    adapterTargetBalance &&
    targetForIssuance.plus(adapterTargetBalance).gt(series.cap);

  const buttonText = isMatured
    ? "Series Past Maturity"
    : exceedsIssuanceCap
    ? "Exceeds Issuance Cap"
    : notEnoughBalance
    ? "Not enough balance"
    : buttonTextBeforeMaturity;

  const previewIsPending = isWalletConnected && !liquidityPreviewError && liquidityPreviewData === undefined;
  const previewFailed = !!liquidityPreviewError && !notEnoughBalance;

  const buttonDisabled =
    isMatured ||
    buttonDisabledBeforeMaturity ||
    isPending ||
    previewIsPending ||
    previewFailed ||
    notEnoughBalance ||
    exceedsIssuanceCap ||
    unverifiedNotAllowed;

  const bpi = useBreakpointIndex();

  return (
    <Dialog.Content
      aria-label="Add Liquidity"
      sx={{
        variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop",
        p: 4,
      }}
      {...props}
    >
      <Dialog.Header
        title="Add liquidity"
        description={
          <>
            <p>
              Supply liquidity to the{" "}
              <SpaceName
                targetName={series.targetName}
                size={1.5}
                mr={1}
                fontSize={0}
                sx={{ display: "inline-flex", alignItems: "baseline" }}
              />{" "}
              Space Pool and earn variable APY in {series.underlyingName}.
            </p>
            <p>Hold until maturity to minimize impermanent loss.</p>
            <p>You can remove liquidity at any time.</p>
          </>
        }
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
                  <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                    <Label htmlFor="sell-yts" sx={{ fontSize: 1, padding: 0 }}>
                      <WithTooltip
                        side="right"
                        content="If you’re a relatively large LP, consider not selling YTs in the same transaction, and rather sell YTs in chunks through numerous transactions."
                      >
                        <Text sx={{ lineHeight: "default" }}>Sell YTs in the same transaction?</Text>
                      </WithTooltip>
                    </Label>
                    <div>
                      <Switch
                        id="sell-yts"
                        data-testid="sell-yts-checkbox"
                        onChange={handleCheckboxChange}
                        defaultChecked={sellYTs}
                      />
                    </div>
                  </Flex>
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
          disabled={isPending && needsApproval}
          labelRight={
            <TokenSelector
              value={selectedToken.value}
              tokens={tokens}
              onChange={onTokenChange}
              disabled={isPending}
              sx={{ zIndex: 3 }}
            />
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
              "Connect your wallet."
            )
          }
          value={selectedTokenAmountStr}
          onChange={handleSelectedTokenAmountChange}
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
        Transaction Review
      </Heading>
      {isWalletConnected && !needsApproval ? (
        <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ width: "100%" }}>
            <IssuanceCap series={series} data-testid="issuance-cap" />
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.Row
              title={`${selectedToken.name} Balance`}
              oldValue={selectedToken.balance}
              newValue={selectedToken.balance
                ?.minus(selectedTokenAmount)
                .plus(
                  (selectedToken.name === series.targetName ? targetAmount : undefined) ?? new BigNumber(0)
                )}
            />
            <PreviewTx.Row title="LP Share Balance" oldValue={lpShareBalance} newValue={newLPShareBalance} />
            <PreviewTx.Row
              title={
                <WithTooltip content="Your share of Space pool liquidity, after this operation.">
                  Relative Share
                </WithTooltip>
              }
              oldValue={oldRelativeShare}
              newValue={newRelativeShare}
              unit="%"
            />
            {sellYTs ? (
              <>
                {selectedToken.name !== series.targetName ? (
                  <PreviewTx.Row
                    title={`${target.name} Balance`}
                    oldValue={target.balance}
                    newValue={newTargetAmount}
                  />
                ) : (
                  <PreviewTx.InfoRow
                    title={
                      <WithTooltip content={`You receive ${target.name} after selling YTs through the pool.`}>
                        {target.name} Gained
                      </WithTooltip>
                    }
                    value={targetGained === null ? "N/A" : targetGained?.toFormat(3)}
                  />
                )}
                <PreviewTx.Row
                  title={
                    <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                      Market APY
                    </WithTooltip>
                  }
                  oldValue={impliedRateBefore}
                  newValue={!liquidityPreviewError ? impliedRateAfter : null}
                  unit="%"
                  hideFullValue
                  ignoreValueColor
                />
              </>
            ) : (
              <PreviewTx.Row
                title={
                  <WithTooltip content="You've decided to keep the YTs that you minted before providing liquidity.">
                    YT Balance
                  </WithTooltip>
                }
                oldValue={ytBalance}
                newValue={newYTBalance}
              />
            )}
            <PreviewTx.InfoRow title="LP APY" value={poolApy?.toFormat(3)} unit="%" />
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
            {needsApproval ? `Authorize Sense to use your ${selectedToken.name}` : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {showUnverifiedWarning && (
        <UnverifiedWarning checked={allowUnverified} onCheckedChange={toggleAllowUnverified} />
      )}

      {showImpactWarning && (
        <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
          Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider not selling
          your YTs in the same transaction or add a small amount of liquidity.
        </Alert>
      )}

      {exceedsIssuanceCap && (
        <Alert title="Exceeds issuance cap" variant="error" sx={{ mt: 2 }}>
          Your transaction would fail since Sense is currently under a guarded launch. Consider reducing the
          amount of tokens in.
        </Alert>
      )}

      <Box mt={4}>
        <Tooltip
          fullWidth
          open={previewFailed && sellYTs ? undefined : false}
          content={
            'This transaction will fail. If you\'re a large LP, consider deactivating the "Sell YTs in the same transaction" option, as there may be insufficient liquidity in the pool.'
          }
        >
          <Button
            variant="primaryLarge"
            onClick={buttonHandler}
            disabled={buttonDisabled}
            loading={isPending || previewIsPending}
            error={exceedsIssuanceCap || previewFailed}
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
