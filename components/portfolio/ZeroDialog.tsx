/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box } from "theme-ui";
import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { Zero } from "@/types/token";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getContract } from "@/lib/network";
import { getAdapter } from "@/lib/chaindata/utils";
import { approveAllowance } from "@/lib/api/chain";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useSwapRate } from "@/lib/hooks";
import { capitalizeFirst } from "@/lib/utils";
import { SENSE_FIXED_PRECISION } from "../../lib/constants";

interface SellZeroDialogProps extends GeneralPositionDialogProps {
  zero: Zero;
  action: "sell" | "redeem";
}

export default function ZeroDialog({ zero, action, ...props }: SellZeroDialogProps): JSX.Element {
  const { target, address, maturity, impliedRate, series } = zero;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [zeroAmount, zeroAmountStr, onZeroAmountChange] = useBigNumberInput(new BigNumber(0.0));
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const {
    balance: zeroBalance,
    decimals,
    revalidate: revalidateZeroBalance,
  } = useBalance(address, userAccount?.address);

  const { allowance, revalidate: revalidateAllowance } = useAllowance(address, userAccount?.address);

  const { swapRate: invertedSwapRate, underlyingToAsset } = useSwapRate({
    asset: "zero",
    target,
    series,
    utcDate: new BigNumber(maturity.unix()),
    enabled: true,
  });
  const underlyingSwapRate = new BigNumber(10)
    .pow(SENSE_FIXED_PRECISION)
    .div(underlyingToAsset ?? new BigNumber(1));
  const underlyingWorth = underlyingSwapRate.times(zeroAmount);
  const formattedUnderlyingWorth =
    underlyingWorth && !underlyingWorth.isZero() ? underlyingWorth.toFixed(4) : "0";

  const swapRate = new BigNumber(1).div(invertedSwapRate ?? new BigNumber(1));
  const targetAmount = swapRate?.times(zeroAmount);
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toString() : "0.0";

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    track(
      () => approveAllowance(address),
      `Authorize Sense to spend your ${target} Zeros from this series.`,
      {
        pending: toggleIsApprovalPending,
        mined: () => {
          revalidateAllowance();
          toggleIsApprovalPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const handleSell = async () => {
    toggleIsSwapPending();
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        periphery.swapZerosForTarget(adapter.address, maturity.unix(), bnToEthers(zeroAmount, decimals), 0),
      `Swap Zeros for ${zeroAmount} ${target}.`,
      {
        mined: revalidateZeroBalance,
        error: (error) => console.log(error),
        finished: toggleIsSwapPending,
      }
    );
  };

  const handleRedeem = async () => {
    toggleIsSwapPending();
    const divider = await getContract("Divider", true);
    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      async () => divider.redeemZero(adapter.address, maturity.unix(), bnToEthers(zeroAmount, decimals)),
      `Redeem ${zero} Zeros 1-for-1 with ~${formattedUnderlyingWorth} worth of ${target}`,
      {
        mined: revalidateZeroBalance,
        error: (error) => console.log(error),
        finished: toggleIsSwapPending,
      }
    );
  };

  const assetName = `z${target}`;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance = zeroBalance && !zeroAmount.isZero() && zeroBalance.isGreaterThanOrEqualTo(zeroAmount);
  const coDoAction = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = `Approve spending your ${target} Zeros from this series`;

  const buttonDisabled = !coDoAction;

  const defaultButtonText = `${capitalizeFirst(action)} Zeros for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${assetName} balance` : defaultButtonText;

  const zeroAmountButtonText = zeroAmount.isZero() ? `Select a ${assetName} amount` : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to ${action} Zeros` : zeroAmountButtonText;
  // FIXME: We should get the underlying token name. Maybe from the adapter for now?
  const title =
    action === "sell"
      ? `Sell ${target} Zeros`
      : `Redeem ${target} Zeros 1-for-1 with ${formattedUnderlyingWorth} underlying worth of ${target}`;
  const description =
    action === "sell"
      ? `Sell your ${target} Zeros at a rate of ~${swapRate.toFixed(
          3
        )} per ${assetName}. If you choose not to sell ${target} Zeros and hold until ${maturity.format(
          "MMM Do"
        )}, you'll earn a fixed rate of ${impliedRate}%.`
      : undefined;

  return (
    <PositionDialog {...props} title={title} description={description}>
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
          after={zeroBalance ? `Balance: ${zeroBalance.toFixed()}` : "Connect your wallet."}
          labelRight={target ? assetName : <Skeleton width={30} />}
        />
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
        <p sx={{ textAlign: "center" }}>
          Purchased: <span sx={{ fontSize: 3, color: "primary" }}>{formattedTargetAmount}</span> {target}
        </p>
        <EtherscanLink address={""} />
      </Box>
    </PositionDialog>
  );
}
