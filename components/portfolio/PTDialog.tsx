/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Flex, Text } from "theme-ui";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { PT } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { SettingsMenu } from "@/components/SettingsMenu";
import * as PreviewTx from "@/components/PreviewTx";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getContract } from "@/lib/contracts";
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

interface SellPTDialogProps extends GeneralPositionDialogProps {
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

  const approveButtonText = `Approve spending your ${target} PTs from this series`;
  const defaultButtonText = `${capitalizeFirst(action)} PTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${assetName} balance` : defaultButtonText;
  const ptAmountButtonText = ptAmount.isZero() ? `Select a ${assetName} amount` : balanceAwareButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : ptAmountButtonText;
  const buttonText = !isWalletConnected ? `Connect your wallet to ${action} PTs` : enoughLiquidityButtonText;
  const title =
    action === "sell"
      ? `Sell ${target} Principal Tokens`
      : `Redeem ${target} PTs 1-for-1 with ${underlying} worth of ${target}`;
  const description =
    action === "sell" ? (
      <>
        Sell your {target} PTs at a rate of ~{price?.toFixed(3) ?? <Skeleton width={30} />}{" "}
        {series.underlyingName} per {assetName}. If you choose not to sell {target} Principal Tokens and hold
        until {maturity.format("MMM Do")}, you&apos;ll earn a fixed rate of{" "}
        {impliedRate?.toFormat(6) ?? <Skeleton width={30} />}% in {series.underlyingName}.
      </>
    ) : undefined;

  return (
    <PositionDialog position={pt} title={title} description={description} {...props}>
      <Box sx={{ mt: 5, width: "100%" }}>
        <Input
          variant="large"
          id="target-input"
          value={ptAmountStr}
          onChange={onPTAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={
            isWalletConnected ? (
              <div>
                Balance: {ptBalance?.toFixed() ?? <Skeleton />}{" "}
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
        {action === "sell" && enoughLiquidity && (
          <div
            sx={{
              mt: 4,
              pt: 3,
              pb: 4,
              borderTop: "thin solid",
              borderBottom: "thin solid",
              borderColor: "border",
            }}
          >
            <Text as="h3" sx={{ variant: "styles.h3", color: "mutedNeutral" }}>
              Review Transaction
            </Text>
            <PreviewTx.Root sx={{ mt: 3 }}>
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
              <PreviewTx.InfoRow title="Maturity" value={series.maturity.format("MMM Do, YYYY")} />
            </PreviewTx.Root>
          </div>
        )}
        {action === "sell" && (
          <Flex sx={{ mt: 4, alignItems: "center", justifyContent: "space-between" }}>
            <Text sx={{ fontSize: 1, fontWeight: "bold" }}>Transaction Settings</Text>
            <SettingsMenu content={<SlippageOptions slippage={slippage} onSlippageChange={setSlippage} />} />
          </Flex>
        )}
        <Button
          variant="primaryLarge"
          loading={isSwapPending}
          onClick={action === "sell" ? handleSell : handleRedeem}
          disabled={!canDoAction}
          sx={{ mt: 4 }}
        >
          {buttonText}
        </Button>
        {showApprovalButton && (
          <Button
            variant="primaryLarge"
            onClick={handleApprove}
            loading={isApprovalPending}
            disabled={isApprovalPending}
            sx={{
              mt: 2,
            }}
          >
            {approveButtonText}
          </Button>
        )}
        {targetAmount && (
          <p sx={{ textAlign: "center", fontSize: 2 }}>
            {action === "sell" ? "Purchased" : "Redeem"}: ~
            <span sx={{ color: "primary" }}>{formattedTargetAmount}</span> {target} = ~
            <span sx={{ color: "primary" }}>{formattedUnderlyingAmount}</span> {underlying}
          </p>
        )}
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}
