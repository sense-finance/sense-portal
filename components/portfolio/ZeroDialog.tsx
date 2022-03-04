/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Skeleton from "react-loading-skeleton";
import { Box } from "theme-ui";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { Zero } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { TxSettings } from "@/components/TxSettings";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getAdapter, getContract } from "@/lib/contracts";
import { approveAllowance } from "@/lib/api/chain";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import {
  useAllowance,
  useBalance,
  useZeroPrice,
  useScale,
  useIsSeriesSettled,
  SwapDirection,
} from "@/lib/hooks";
import { capitalizeFirst } from "@/lib/utils";
import { DEFAULT_SLIPPAGE } from "@/lib/constants";

import globalLog from "@/lib/logger";

const log = globalLog.getLogger("ZeroDialog.tsx");

interface SellZeroDialogProps extends GeneralPositionDialogProps {
  zero: Zero;
  action: "sell" | "redeem";
}

export default function ZeroDialog({ zero, action, ...props }: SellZeroDialogProps): JSX.Element {
  const { address, series } = zero;
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = useReducer((prevPending) => !prevPending, false);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const [zeroAmount, zeroAmountStr, onZeroAmountChange, setZeroAmount] = useBigNumberInput(
    new BigNumber(0.0)
  );
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: zeroBalance, decimals, mutate: mutateZeroBalance } = useBalance(address, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(address, userAccount);

  const { price } = useZeroPrice({
    series,
    direction: SwapDirection.ToTarget,
  });
  const { scale: currentScale } = useScale(series);
  const { scaleAtMaturity } = useIsSeriesSettled(series);

  const impliedRate = zero.futurePosition.dividedBy(zero.costBasis);

  const targetAmount =
    action === "sell" ? price?.times(zeroAmount) : scaleAtMaturity && zeroAmount.dividedBy(scaleAtMaturity);
  const underlyingAmount = action === "sell" ? currentScale && targetAmount?.times(currentScale) : zeroAmount;
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();

    track(
      () => approveAllowance(address),
      `Authorize Sense to spend your ${target} Principal Tokens from this series.`,
      `Unable to authorize Sense to spend ${target} Principal Tokens from this series.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsApprovalPending,
      }
    );
  };

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsSwapPending();
    if (!targetAmount) return log.error("cannot sell zeros: unknown target amount");
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(target);
    const minAccepted = targetAmount.times(1 - slippage / 100);
    track(
      () =>
        periphery.swapZerosForTarget(
          adapter.address,
          maturity.unix(),
          bnToEthers(zeroAmount, decimals),
          bnToEthers(minAccepted, decimals)
        ),
      `Swap Principal Tokens for ${zeroAmount} ${target}.`,
      `Sense was unable to swap Principal Tokens for ${zeroAmount} ${target}.`,
      {
        mined: () => {
          mutateZeroBalance();
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to sell Principal Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const handleRedeem = async () => {
    toggleIsSwapPending();
    const divider = await getContract("Divider", true);
    const adapter = await getAdapter(target);
    track(
      async () => divider.redeemZero(adapter.address, maturity.unix(), bnToEthers(zeroAmount, decimals)),
      `Redeem ${zeroAmount.toFormat(4)} Principal Tokens 1-for-1 with ${underlying} worth of ${target}`,
      `Sense was unable to redeem your Principal Tokens.`,
      {
        mined: () => {
          mutateZeroBalance();
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to redeem Principal Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const handleMaxClick = () => setZeroAmount(zeroBalance);

  const assetName = `sP-${target}`;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance = zeroBalance && !zeroAmount.isZero() && zeroBalance.isGreaterThanOrEqualTo(zeroAmount);
  const canDoAction = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = `Approve spending your ${target} PTs from this series`;

  const buttonDisabled = !canDoAction;

  const defaultButtonText = `${capitalizeFirst(action)} PTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${assetName} balance` : defaultButtonText;

  const zeroAmountButtonText = zeroAmount.isZero() ? `Select a ${assetName} amount` : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to ${action} PTs` : zeroAmountButtonText;
  const title =
    action === "sell"
      ? `Sell ${target} Principal Tokens`
      : `Redeem ${target} PTs 1-for-1 with ${underlying} worth of ${target}`;
  const description =
    action === "sell"
      ? `Sell your ${target} Principal Tokens at a rate of ~${
          price ? price.toFixed(3) : <Skeleton />
        } per ${assetName}. If you choose not to sell ${target} Principal Tokens and hold until ${maturity.format(
          "MMM Do"
        )}, you'll earn a fixed rate of ${impliedRate?.toFormat(6) ?? <Skeleton width={30} />}%.`
      : undefined;

  return (
    <PositionDialog {...props} position={zero} title={title} description={description}>
      <Box sx={{ mt: 5, width: "100%" }}>
        <Input
          variant="large"
          id="target-input"
          value={zeroAmountStr}
          onChange={onZeroAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={
            isWalletConnected ? (
              <div>
                Balance: {zeroBalance?.toFixed() ?? <Skeleton />}{" "}
                <Button variant="link" disabled={!zeroBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          labelRight={target ? assetName : <Skeleton width={30} />}
        />
        <TxSettings sx={{ mt: 4 }} slippage={slippage} onSlippageChange={setSlippage} />
        <Button
          variant="primaryLarge"
          loading={isSwapPending}
          onClick={action === "sell" ? handleSell : handleRedeem}
          disabled={buttonDisabled}
          sx={{ mt: 4 }}
        >
          {buttonText}
        </Button>
        {showApprovalButton && (
          <Button
            variant="primaryLarge"
            onClick={handleApprove}
            loading={isApprovalPending}
            sx={{
              mt: 2,
            }}
          >
            {approveButtonText}
          </Button>
        )}
        <p sx={{ textAlign: "center", fontSize: 2 }}>
          {action === "sell" ? "Purchased" : "Redeem"}: ~
          <span sx={{ color: "primary" }}>{formattedTargetAmount}</span> {target} = ~
          <span sx={{ color: "primary" }}>{formattedUnderlyingAmount}</span> {underlying}
        </p>
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}
