/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Flex, Grid, Heading, Text, Close } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { PT } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import ExternalLink from "@/components/ExternalLink";
import { SettingsMenu } from "@/components/SettingsMenu";
import PreviewTx from "@/components/PreviewTx";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import { getContract } from "@/lib/contracts";
import { PoolStat, DialogProps, SpaceName, Addresses } from "@/components/pool/Shared";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import {
  useAllowance,
  useBalance,
  usePTPrice,
  useScale,
  useIsSeriesSettled,
  SwapDirection,
  useSwapFromPTorYTPreview,
  useImpliedRateChange,
} from "@/lib/hooks";
import { capitalizeFirst } from "@/lib/utils";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";
import SlippageOptions from "@/components/SlippageOptions";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("PTDialog.tsx");

interface SellPTDialogProps {
  pt: PT;
  action: "sell" | "redeem";
}

export default function PTDialog({ pt, action, ...props }: SellPTDialogProps): JSX.Element {
  const { address, series } = pt;
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const [ptAmount, ptAmountStr, onPTAmountChange, setPTAmount] = useBigNumberInput(new BigNumber(0.0));
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: `${target} Principal Tokens from this series` }, userAddress);

  const { price } = usePTPrice({
    series,
    direction: SwapDirection.ToTarget,
  });
  const { scale: currentScale } = useScale(series);
  const { scaleAtMaturity } = useIsSeriesSettled(series);

  const impliedRate = pt.futurePosition.dividedBy(pt.costBasis);
  const { tokenOut } = useSwapFromPTorYTPreview(series?.pool, series, ptAmount, false);
  const enoughLiquidity = action !== "sell" || tokenOut !== null;

  const targetAmount = action === "sell" ? tokenOut : scaleAtMaturity && ptAmount.dividedBy(scaleAtMaturity);
  const underlyingAmount = action === "sell" ? currentScale && targetAmount?.times(currentScale) : ptAmount;
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, series.pool, tokenOut?.negated(), ptAmount, new BigNumber(0));

  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsSwapPending();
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
        finally: toggleIsSwapPending,
      }
    );
  };

  const handleRedeem = async () => {
    toggleIsSwapPending();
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
        finally: toggleIsSwapPending,
      }
    );
  };

  const handleMaxClick = () => setPTAmount(ptBalance);

  const assetName = `sP-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance = ptBalance && !ptAmount.isZero() && ptBalance.isGreaterThanOrEqualTo(ptAmount);
  const canDoAction =
    isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending && targetAmount;

  const defaultButtonText = `${capitalizeFirst(action)} PTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${assetName} balance` : defaultButtonText;
  const ptAmountButtonText = ptAmount.isZero() ? `Select a ${assetName} amount` : balanceAwareButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;

  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? [`Approve spending your ${target} PTs`, handleApprove, isApprovalPending]
    : [
        !isWalletConnected ? `Connect your wallet to ${action} PTs` : enoughLiquidityButtonText,
        action === "sell" ? handleSell : handleRedeem,
        !canDoAction,
      ];

  const title = action === "sell" ? `Sell PTs` : `Redeem PTs`;
  const description =
    action === "sell" ? (
      <>
        Sell your{" "}
        <SpaceName
          targetName={series.targetName}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
        />{" "}
        {target} PTs on Sense Space. If you hold your PTs until {series.maturity.format("MMM Do, YYYY")}, you
        will earn a fixed rate of {impliedRate?.toFormat(2) ?? <Skeleton width={30} />}% in {underlying}{" "}
        terms.{" "}
        <ExternalLink
          href="https://docs.sense.finance/docs/use-cases/#earning-at-a-fixed-rate"
          sx={{ color: "primary" }}
        >
          Read how
        </ExternalLink>
      </>
    ) : (
      <>
        Redeem your{" "}
        <SpaceName
          targetName={series.targetName}
          size={1.5}
          mr={1}
          fontSize={0}
          sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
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
            <SlippageOptions
              slippage={slippage}
              onSlippageChange={setSlippage}
              sx={{ justifyContent: "space-between" }}
            />
          }
        />
        <Text sx={{ fontSize: 3 }}>{title}</Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>{description}</Text>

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
        Transaction Review
      </Heading>

      {enoughLiquidity && (
        <>
          <PreviewTx.Root>
            {action === "sell" ? (
              <>
                <PreviewTx.Row
                  title="PT Balance"
                  oldValue={ptBalance}
                  newValue={ptBalance?.minus(ptAmount)}
                  unit={assetName}
                />
                <PreviewTx.Row
                  title={`${series.targetName} Balance`}
                  oldValue={targetBalance}
                  newValue={targetAmount && targetBalance?.plus(targetAmount)}
                  unit={series.targetName}
                />
                <PreviewTx.Row
                  title="Implied Rate"
                  oldValue={impliedRateBefore?.dp(3)}
                  newValue={impliedRateAfter?.dp(3)}
                  unit="%"
                  hideFullValue
                />
              </>
            ) : (
              <PreviewTx.Row
                title={`${series.targetName} Balance`}
                oldValue={targetBalance}
                newValue={targetAmount && targetBalance?.plus(targetAmount)}
                unit={series.targetName}
              />
            )}
            <PreviewTx.InfoRow title="Maturity" value={series.maturity.format("MMM Do, YYYY")} />
            {targetAmount && (
              <PreviewTx.InfoRow
                title={action === "sell" ? "Purchased" : "Redeem"}
                value={`~${formattedTargetAmount} ${target} = ~${formattedUnderlyingAmount} ${underlying}`}
              />
            )}
          </PreviewTx.Root>
        </>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          loading={isSwapPending || isApprovalPending}
          onClick={buttonHandler}
          disabled={buttonDisabled}
          error={!enoughLiquidity}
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
