/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box } from "theme-ui";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { YT } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getContract } from "@/lib/contracts";
import { approveAllowance } from "@/lib/api/chain";
import { useBigNumberInput, usePoolLiquidity } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useYTPrice, useScale, SwapDirection } from "@/lib/hooks";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("SellYTDialog.tsx");

interface SellYTDialogProps extends GeneralPositionDialogProps {
  yt: YT;
}

export default function SellYTDialog({ yt, ...props }: SellYTDialogProps): JSX.Element {
  const { address, series } = yt;
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [ytAmount, ytAmountStr, onYTAmountChange, setYTAmount] = useBigNumberInput(new BigNumber(0));
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: ytBalance, decimals, mutate: mutateYTBalance } = useBalance(address, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(address, userAccount);

  const { price } = useYTPrice({
    series,
    direction: SwapDirection.ToTarget,
  });
  const { scale } = useScale(series);
  const { ptBalance: poolPTBalance } = usePoolLiquidity(series);

  const targetAmount = price ? price.times(ytAmount) : undefined;
  const underlyingAmount = scale && targetAmount?.times(scale);
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";
  const handleMaxClick = () => setYTAmount(ytBalance);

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
    track(
      () => periphery.swapYTsForTarget(yt.series.adapter, maturity.unix(), bnToEthers(ytAmount, decimals)),
      `Swap Yield Tokens for ${ytAmount} ${target}.`,
      `Sense was unable to swap Yield Tokens for ${ytAmount} ${target}.`,
      {
        mined: () => {
          mutateYTBalance();
          mutate(`${userAccount?.address}/positions/`);
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when selling Yield Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const assetName = `sY-${target}`;

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance = ytBalance && !ytAmount.isZero() && ytBalance.isGreaterThanOrEqualTo(ytAmount);
  const canSell = isWalletConnected && !showApprovalButton && enoughBalance && !isSwapPending;

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${target} YTs from this series`;

  const buttonDisabled = !canSell;

  const defaultButtonText = `Sell YTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;

  const enoughLiquidity = ytAmount && poolPTBalance && poolPTBalance.gt(ytAmount);
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : balanceAwareButtonText;

  const amountButtonText = ytAmount.isZero() ? `Select a ${target} amount` : enoughLiquidityButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to sell YTs` : amountButtonText;
  const title = `Sell ${target} Yield Tokens for ${target}`;

  const description = `Sell ${target} Yield Tokens for ${target} using liquidity from Sense Space.`;

  return (
    <PositionDialog {...props} position={yt} title={title} description={description}>
      <Box sx={{ mt: 5, width: "100%" }}>
        <Input
          variant="large"
          id="target-input"
          value={ytAmountStr}
          onChange={onYTAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={
            isWalletConnected ? (
              <div>
                Balance: {ytBalance?.toFixed() ?? <Skeleton />}{" "}
                <Button variant="link" disabled={!ytBalance} onClick={handleMaxClick}>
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
            disabled={isApprovalPending}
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
