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

interface SellZeroDialogProps extends GeneralPositionDialogProps {
  zero: Zero;
  action: "sell" | "redeem";
}

const UNDERLYING = "TODO!!!!";

export default function ZeroDialog({ zero, action, ...props }: SellZeroDialogProps): JSX.Element {
  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [zeroAmount, zeroAmountStr, onZeroAmountChange] = useBigNumberInput(new BigNumber(0.0));
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const {
    balance: targetBalance,
    decimals,
    revalidate: revalidateTargetBalance,
  } = useBalance(zero.address, userAccount?.address);

  const { allowance, revalidate: revalidateAllowance } = useAllowance(zero.address, userAccount?.address);
  const { swapRate } = useSwapRate({
    target: zero.target,
    asset: "zeros",
    series: zero.series,
    utcDate: new BigNumber(zero.maturity.unix()),
    enabled: true,
  });

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    track(
      () => approveAllowance(zero.address),
      `Authorize Sense to spend your ${zero} Zeros from this series.`,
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
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(zero.target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${zero.target}.`);

    track(
      () =>
        periphery.swapZerosForTarget(
          adapter.address,
          zero.maturity.unix(),
          bnToEthers(zeroAmount, decimals),
          0
        ),
      `Swap Zeros for ${zeroAmount} ${zero.target}.`,
      {
        pending: toggleIsSwapPending,
        mined: () => {
          revalidateTargetBalance();
          toggleIsSwapPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const handleRedeem = async () => {
    const divider = await getContract("Divider", true);
    const adapter = await getAdapter(zero.target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${zero.target}.`);

    track(
      async () => divider.redeemZero(adapter.address, zero.maturity.unix(), bnToEthers(zeroAmount, decimals)),
      `Redeem ${zero} Zeros 1-for-1 with ${UNDERLYING} worth of ${zero.target}`,
      {
        pending: toggleIsSwapPending,
        mined: () => {
          revalidateTargetBalance();
          toggleIsSwapPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    targetBalance && !zeroAmount.isZero() && targetBalance.isGreaterThanOrEqualTo(zeroAmount);
  const coDoAction = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = `Approve spending your ${zero.target} Zeros from this series`;

  const buttonDisabled = !coDoAction;

  const defaultButtonText = `${action} Zeros for ${zero.target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${zero.target} balance` : defaultButtonText;

  const zeroAmountButtonText = zeroAmount.isZero()
    ? `Select a ${zero.target} amount`
    : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to ${action} Zeros` : zeroAmountButtonText;
  const title =
    action === "sell"
      ? `Sell ${zero.target} Zeros`
      : `Redeem ${zero.target} Zeros 1-for-1 with ${UNDERLYING} worth of ${zero.target}`;
  const description =
    action === "sell"
      ? `Sell your ${zero.target} Zeros at ${swapRate}. If you choose not to sell ${
          zero.target
        } Zero and hold until ${zero.maturity.format("MMM Do")}, you'll earn a fixed rate of ${
          zero.impliedRate
        }%.`
      : undefined;

  return (
    <PositionDialog {...props} title={title} description={description}>
      <Box sx={{ mt: 5 }}>
        <Input
          variant="large"
          id="target-input"
          value={zeroAmountStr}
          onChange={onZeroAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={targetBalance ? `Balance: ${zero.balance.toFixed()}` : "Connect your wallet."}
          labelRight={zero.target || <Skeleton width={30} />}
        />
        <Button
          variant="primaryLarge"
          loading={isSwapPending}
          onClick={action === "sell" ? handleSell : handleRedeem}
          disabled={buttonDisabled}
          sx={{ mt: 4, textTransform: "capitalize" }}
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
        <EtherscanLink address={""} />
      </Box>
    </PositionDialog>
  );
}
