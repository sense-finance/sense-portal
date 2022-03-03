/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box } from "theme-ui";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { Claim } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getAdapter, getContract } from "@/lib/contracts";
import { approveAllowance } from "@/lib/api/chain";
import { useBigNumberInput } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useClaimPrice, useScale, SwapDirection } from "@/lib/hooks";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("SellClaimDialog.tsx");

interface SellClaimDialogProps extends GeneralPositionDialogProps {
  claim: Claim;
}

export default function SellClaimDialog({ claim, ...props }: SellClaimDialogProps): JSX.Element {
  const { address, series } = claim;
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [claimAmount, claimAmountStr, onClaimAmountChange, setClaimAmount] = useBigNumberInput(
    new BigNumber(0)
  );
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: claimBalance, decimals, mutate: mutateClaimBalance } = useBalance(address, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(address, userAccount);

  const { price } = useClaimPrice({
    series,
    direction: SwapDirection.ToTarget,
  });
  const { scale } = useScale(series);

  const targetAmount = price?.times(claimAmount);
  const underlyingAmount = scale && targetAmount?.times(scale);
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";
  const handleMaxClick = () => setClaimAmount(claimBalance);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();

    track(
      () => approveAllowance(address),
      `Authorize Sense to spend your Yield Tokens from this series.`,
      `Unable to authorize Sense to spend your Yield Tokens from this series.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsApprovalPending,
      }
    );
  };

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsSwapPending();
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(target);

    track(
      () =>
        periphery.swapClaimsForTarget(adapter.address, maturity.unix(), bnToEthers(claimAmount, decimals)),
      `Swap Yield Tokens for ${claimAmount} ${target}.`,
      `Sense was unable to swap Yield Tokens for ${claimAmount} ${target}.`,
      {
        mined: () => {
          mutateClaimBalance();
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when selling Yield Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const assetName = `c${target}`;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    claimBalance && !claimAmount.isZero() && claimBalance.isGreaterThanOrEqualTo(claimAmount);
  const canSell = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${target} YTs from this series`;

  const buttonDisabled = !canSell;

  const defaultButtonText = `Sell YTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;

  const mountButtonText = claimAmount.isZero() ? `Select a ${target} amount` : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to sell YTs` : mountButtonText;
  const title = `Sell ${target} Yield Tokens for ${target}`;

  const description = `Sell ${target} Yield Tokens for ${target} using liquidity from Sense Space.`;

  return (
    <PositionDialog {...props} position={claim} title={title} description={description}>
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
            isWalletConnected ? (
              <div>
                Balance: {claimBalance?.toFixed() ?? <Skeleton />}{" "}
                <Button variant="link" disabled={!claimBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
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
        <p sx={{ textAlign: "center", fontSize: 2 }}>
          Purchased: ~<span sx={{ color: "primary" }}>{formattedTargetAmount}</span> {target} ={" "}
          <span sx={{ color: "primary" }}>{formattedUnderlyingAmount}</span> {underlying}
        </p>
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}
