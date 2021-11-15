/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Link } from "theme-ui";
import BigNumber from "bignumber.js";
import invariant from "tiny-invariant";

import { Claim } from "@/types/token";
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

interface SellClaimDialogProps extends GeneralPositionDialogProps {
  claim: Claim;
}

export default function SellClaimDialog({ claim, ...props }: SellClaimDialogProps): JSX.Element {
  const { target, address, maturity, series } = claim;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [claimAmount, claimAmountStr, onClaimAmountChange, setClaimAmount] = useBigNumberInput(
    new BigNumber(0.0)
  );
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const {
    balance: claimBalance,
    decimals,
    revalidate: revalidateTargetBalance,
  } = useBalance(address, userAccount?.address);
  const { allowance, revalidate: revalidateAllowance } = useAllowance(address, userAccount?.address);

  const { swapRate: invertedSwapRate } = useSwapRate({
    asset: "claim",
    target,
    series,
    utcDate: new BigNumber(maturity.unix()),
    enabled: true,
  });
  const swapRate = new BigNumber(1).div(invertedSwapRate ?? new BigNumber(1));

  const targetAmount = swapRate?.times(claimAmount);
  const formattedTokenAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toString() : "0.0";

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    track(() => approveAllowance(address), `Authorize Sense to spend your Claims from this series.`, {
      pending: toggleIsApprovalPending,
      mined: () => {
        revalidateAllowance(), toggleIsApprovalPending();
      },
      error: (error) => console.log(error),
    });
  };

  const handleSell = async () => {
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        periphery.swapClaimsForTarget(adapter.address, maturity.unix(), bnToEthers(claimAmount, decimals)),
      `Swap Claims for ${claimAmount} ${target}.`,
      {
        pending: toggleIsSwapPending,
        mined: () => {
          toggleIsSwapPending();
          revalidateTargetBalance();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const setBalanceMax = async () => {
    setClaimAmount(claimBalance);
  };

  const assetName = `c${target}`;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    claimBalance && !claimAmount.isZero() && claimBalance.isGreaterThanOrEqualTo(claimAmount);
  const canSell = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${target} Claims from this series`;

  const buttonDisabled = !canSell;

  const defaultButtonText = `Sell Claims for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;

  const mountButtonText = claimAmount.isZero() ? `Select a ${target} amount` : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to sell Claims` : mountButtonText;
  const title = `Sell ${target} Claims for ${target}`;

  const description = `Sell ${target} Claims for ${target} using liquidity from Sense Space.`;

  return (
    <PositionDialog {...props} title={title} description={description}>
      <Box sx={{ mt: 5, width: "100%" }}>
        <Input
          variant="large"
          id="target-input"
          value={claimAmountStr}
          onChange={onClaimAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={
            claimBalance ? (
              <div>
                Balance: {claimBalance.toFixed()}{" "}
                <Link onClick={setBalanceMax} sx={{ cursor: "pointer" }}>
                  MAX
                </Link>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          labelRight={target ? assetName : <Skeleton width={30} />}
        />
        <Button
          variant="primaryLarge"
          loading={isSwapPending}
          onClick={handleSell}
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
          Purchased: <span sx={{ fontSize: 3, color: "primary" }}>{formattedTokenAmount}</span> {target}
        </p>
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}
