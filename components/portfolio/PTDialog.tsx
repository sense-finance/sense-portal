/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Flex, Grid, Heading, Text, Close, Label, Switch } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";
import Image from "next/image";
import { useSWRConfig } from "swr";

import { PT, YT } from "@/types/models";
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
import { SpaceName, Addresses } from "@/components/pool/Shared";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers, percentageDiff } from "@/lib/bignumber";
import {
  useAllowance,
  useBalance,
  useScale,
  useIsSeriesSettled,
  useSwapFromPTorYTPreview,
  useImpliedRateChange,
  usePositions,
} from "@/lib/hooks";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, PRICE_IMPACT_LIMIT_PC } from "@/lib/constants";
import SlippageOptions from "@/components/SlippageOptions";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("PTDialog.tsx");

function useMatchingYTPos(pt: PT): Pick<YT, "kind" | "balance"> {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { positions } = usePositions(userAddress);
  const matchingYT = positions?.filter(
    (p): p is YT =>
      p.kind === "yt" &&
      p.series.adapter === pt.series.adapter &&
      p.series.maturity.isSame(pt.series.maturity)
  );
  return matchingYT?.[0] ?? { kind: "yt", balance: new BigNumber(0) };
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

  const [ptAmount, ptAmountStr, onPTAmountChange, setPTAmount] = useBigNumberInput(new BigNumber(0.0));
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: `${target} Principal Tokens from this series` }, userAddress);

  const { scale: currentScale } = useScale(series);
  const { scaleAtMaturity } = useIsSeriesSettled(series);

  const impliedRate = pt.futurePosition.dividedBy(pt.costBasis.isZero() ? new BigNumber(1) : pt.costBasis);
  const { tokenOut } = useSwapFromPTorYTPreview(series?.pool, series, ptAmount, false);
  const enoughLiquidity = action !== "exit" || tokenOut !== null;

  const targetAmount = action === "exit" ? tokenOut : scaleAtMaturity && ptAmount.dividedBy(scaleAtMaturity);
  const underlyingAmount = action === "exit" ? currentScale && targetAmount?.times(currentScale) : ptAmount;
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, series.pool, tokenOut?.negated(), ptAmount, new BigNumber(0));
  const priceImpact =
    impliedRateBefore && impliedRateAfter && percentageDiff(impliedRateBefore, impliedRateAfter);
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC) && action === "exit" && !isCombine;

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsPending();
    if (!targetAmount) return log.error("cannot sell pts: unknown target amount");
    const periphery = await getContract("Periphery", true);
    const minAccepted = targetAmount.times(1 - slippage / 100);
    track(
      () =>
        periphery.swapPTsForTarget(
          pt.series.adapter,
          maturity.unix(),
          bnToEthers(ptAmount, series.decimals),
          bnToEthers(minAccepted, series.decimals)
        ),
      `Swap Principal Tokens for ${ptAmount} ${target}.`,
      `Sense was unable to swap Principal Tokens for ${ptAmount} ${target}.`,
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
      `Redeem ${ptAmount.toFormat(4)} Principal Tokens 1-for-1 with ${underlying} worth of ${target}`,
      `Sense was unable to redeem your Principal Tokens.`,
      {
        mined: () => {
          mutatePTBalance();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to redeem Principal Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const underlyingUnlocked = BigNumber.min(ptAmount, yt.balance);
  const handleCombine = async () => {
    toggleIsPending();
    const divider = await getContract("Divider", true);
    track(
      async () =>
        divider.combine(pt.series.adapter, maturity.unix(), bnToEthers(underlyingUnlocked, series.decimals)),
      `Combine ${underlyingUnlocked.toFormat(
        4
      )} Principal Tokens with Yield Tokens to get ${ptAmount.toFormat(4)} underlying worth of target.`,
      `Sense was unable to combine your Principal and Yield Tokens.`,
      {
        mined: () => {
          mutatePTBalance();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to combine: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const handleMaxClick = () => setPTAmount(ptBalance);
  const handleCheckCombine = (e: React.ChangeEvent<HTMLInputElement>) => setIsCombine(e.target.checked);

  const ptTokenName = `sP-${target}`;
  const ytTokenName = `sY-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected && !isCombine;
  const enoughBalance = ptBalance && !ptAmount.isZero() && ptBalance.isGreaterThanOrEqualTo(ptAmount);
  const canDoAction = isWalletConnected && !showApprovalButton && enoughBalance && !isPending && targetAmount;
  const exceedsYTBalance = action === "exit" && isCombine && ptAmount.gt(yt.balance);

  const defaultButtonText =
    action === "exit"
      ? isCombine
        ? "Combine PTs and YTs"
        : `Sell PTs for ${target}`
      : `Redeem PTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${ptTokenName} balance` : defaultButtonText;
  const ptAmountButtonText = ptAmount.isZero() ? `Select a ${ptTokenName} amount` : balanceAwareButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const approveButtonText = isApprovalPending ? "Pending..." : `Approve spending your ${target} PTs`;

  const [buttonText, buttonHandler, buttonDisabled, buttonError] = showApprovalButton
    ? [approveButtonText, handleApprove, isApprovalPending, undefined]
    : [
        !isWalletConnected ? `Connect your wallet to ${action} PTs` : enoughLiquidityButtonText,
        action === "exit" ? (isCombine ? handleCombine : handleSell) : handleRedeem,
        !canDoAction || exceedsYTBalance,
        !enoughLiquidity && exceedsYTBalance,
      ];

  const title = action === "exit" ? "Exit Now" : "Redeem PTs";
  const description =
    action === "exit" ? (
      isCombine ? (
        <>
          Combine your <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs and{" "}
          <Image alt="" src="/images/tokens/yt.svg" width={12} height={12} sx={{ alignSelf: "center" }} /> YTs
          through Sense to unlock the yield-bearing asset before maturity.{" "}
          <ExternalLink
            href="https://docs.sense.finance/docs/smart-contracts/#core"
            sx={{ color: "primary" }}
          >
            Read how
          </ExternalLink>
        </>
      ) : (
        <>
          Sell your{" "}
          <SpaceName
            targetName={target}
            size={1.5}
            mr={1}
            fontSize={0}
            sx={{ display: "inline-flex", alignItems: "baseline" }}
          />{" "}
          PTs on Sense Space. If you hold your PTs until {series.maturity.format(MATURITY_FORMAT)}, you will
          earn a fixed rate of {impliedRate?.toFormat(2) ?? <Skeleton width={30} />}% in {underlying} terms.{" "}
          <ExternalLink
            href="https://docs.sense.finance/docs/use-cases/#earning-at-a-fixed-rate"
            sx={{ color: "primary" }}
          >
            Read how
          </ExternalLink>
        </>
      )
    ) : (
      <>
        Redeem your{" "}
        <SpaceName
          targetName={target}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ display: "inline-flex", alignItems: "baseline" }}
        />{" "}
        PTs for {underlying}. Your PTs will be burned and you will receive {target}.{" "}
        <ExternalLink
          href="https://docs.sense.finance/docs/use-cases/#earning-at-a-fixed-rate"
          sx={{ color: "primary" }}
        >
          Read how
        </ExternalLink>
      </>
    );

  const previews =
    action === "exit"
      ? isCombine
        ? [
            {
              key: "PT Balance",
              title: "PT Balance",
              oldValue: ptBalance,
              newValue: ptBalance?.minus(ptAmount),
              unit: ptTokenName,
            },
            {
              key: "YT Balance",
              title: "YT Balance",
              oldValue: yt.balance,
              newValue: yt.balance.minus(ptAmount),
              unit: ytTokenName,
            },
            {
              key: `${target} Balance`,
              title: `${target} Balance`,
              oldValue: targetBalance,
              newValue:
                currentScale && !currentScale.isZero() && targetBalance?.plus(ptAmount.div(currentScale)),
              unit: target,
            },
          ]
        : [
            {
              key: "PT Balance",
              title: "PT Balance",
              oldValue: ptBalance,
              newValue: ptBalance?.minus(ptAmount),
              unit: ptTokenName,
            },
            {
              key: `${target} Balance`,
              title: `${target} Balance`,
              oldValue: targetBalance,
              newValue: targetAmount && targetBalance?.plus(targetAmount),
              unit: target,
            },
            {
              key: "Implied Rate",
              title: "Implied Rate",
              oldValue: impliedRateBefore?.dp(3),
              newValue: impliedRateAfter?.dp(3),
              unit: "%",
              hideFullValue: true,
            },
          ]
      : [
          {
            key: `${target} Balance`,
            title: `${target} Balance`,
            oldValue: targetBalance,
            newValue: targetAmount && targetBalance?.plus(targetAmount),
            unit: target,
          },
        ];

  const bpi = useBreakpointIndex();

  return (
    <Dialog.Content
      aria-label="position dialog"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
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
                      content="If you want to Early Redeem your PTs with zero slippage AND have YTs of the same series, you can combine PTs and YTs to unlock the underlying asset."
                    >
                      <Text sx={{ lineHeight: "default" }}>Combine YTs to Early Redeem your PTs?</Text>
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
        <Text role="heading" sx={{ fontSize: 3 }}>
          {title}
        </Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ mt: 3, display: "block", fontSize: 0, textAlign: "center" }}>{description}</Text>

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
          value={ptAmountStr}
          onChange={onPTAmountChange}
          after={
            isWalletConnected ? (
              <div>
                Balance: {ptBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!ptBalance} onClick={handleMaxClick}>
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
        <>
          <PreviewTx.Root sx={{ mt: 3 }}>
            {previews.map((row) => (
              <PreviewTx.Row
                key={row.key}
                oldValue={row.oldValue}
                newValue={row.newValue}
                title={row.title}
                unit={row.unit}
                hideFullValue={row.hideFullValue}
              />
            ))}
            {action === "exit" && isCombine && (
              <PreviewTx.InfoRow title="Unlocked Amount" value={underlyingUnlocked.toFormat(4)} />
            )}
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
            {!isCombine && targetAmount && (
              <PreviewTx.InfoRow
                title={action === "exit" ? "Purchased" : "Redeem"}
                value={`~${formattedTargetAmount} ${target} = ~${formattedUnderlyingAmount} ${underlying}`}
              />
            )}
          </PreviewTx.Root>
        </>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {showApprovalButton ? `Authorize Sense to use your PTs` : "Connect your wallet"}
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
        <Alert title="Yield Token Balance Exceeded" variant="error" sx={{ mt: 2 }}>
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
