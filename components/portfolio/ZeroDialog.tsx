/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box } from "theme-ui";
import BigNumber from "bignumber.js";
import useSWR, { mutate } from "swr";

import { Zero } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import Tooltip from "@/components/Tooltip";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";
import { dayjs } from "@/lib/dayjs";
import { getAdapter, getContract } from "@/lib/contracts";
import { approveAllowance } from "@/lib/api/chain";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useZeroPrice, SwapDirection } from "@/lib/hooks";
import { capitalizeFirst } from "@/lib/utils";
import { chainApi } from "@/lib/api";
import globalLog from "@/lib/logger";

const log = globalLog.getLogger("ZeroDialog.tsx");

interface SellZeroDialogProps extends GeneralPositionDialogProps {
  zero: Zero;
  action: "sell" | "redeem";
}

export default function ZeroDialog({ zero, action, ...props }: SellZeroDialogProps): JSX.Element {
  const { target, address, maturity, series } = zero;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [zeroAmount, zeroAmountStr, onZeroAmountChange, setZeroAmount] = useBigNumberInput(
    new BigNumber(0.0)
  );
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: zeroBalance, decimals, mutate: mutateZeroBalance } = useBalance(address, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(address, userAccount);

  const { data: isSeriesSettled } = useSWR<boolean>(
    series ? `/series/${series?.adapter}/${series?.maturity}/settledSeries` : null,
    async () => {
      if (!series) return false;
      const mscale = await chainApi.getSeriesMScale(series);

      return mscale.isZero();
    }
  );

  const { price } = useZeroPrice({
    series,
    direction: SwapDirection.ToTarget,
  });

  const targetAmount = price?.times(zeroAmount);
  const formattedTokenAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();

    track(
      () => approveAllowance(address),
      `Authorize Sense to spend your ${target} zeros from this series.`,
      `Unable to authorize Sense to spend ${target} zeros from this series.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsApprovalPending,
      }
    );
  };

  const handleSell = async () => {
    toggleIsSwapPending();
    const periphery = await getContract("Periphery", true);
    const adapter = await getAdapter(target);
    track(
      () =>
        periphery.swapZerosForTarget(adapter.address, maturity.unix(), bnToEthers(zeroAmount, decimals), 0),
      `Swap zeros for ${zeroAmount} ${target}.`,
      `Sense was unable to swap zeros for ${zeroAmount} ${target}.`,
      {
        mined: () => {
          mutateZeroBalance();
          mutate(`${target}/series/positions`);
        },
        error: (error) => log.error(`Error when trying to sell zeros: ${JSON.stringify(error)}`),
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
      `Redeem ${zero} zeros 1-for-1 with ${zero.underlying} worth of ${target}`,
      `Sense was unable to redeem your zeros.`,
      {
        mined: () => mutateZeroBalance(),
        error: (error) => log.error(`Error when trying to redeem zeros: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const handleMaxClick = () => setZeroAmount(zeroBalance);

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
  const title =
    action === "sell"
      ? `Sell ${target} Zeros`
      : `Redeem ${target} Zeros 1-for-1 with ${zero.underlying} worth of ${target}`;
  const description =
    action === "sell"
      ? `Sell your ${target} Zeros at a rate of ~${
          price ? price.toFixed(3) : <Skeleton />
        } per ${assetName}. If you choose not to sell ${target} Zeros and hold until ${maturity.format(
          "MMM Do"
        )}, you'll earn a fixed rate of ${zero.apy}%.`
      : undefined;

  const now = dayjs();
  const isMatured = now.unix() >= zero.maturity.unix();
  const isWaitingForSettlement = isMatured && !isSeriesSettled;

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
            zeroBalance ? (
              <div>
                Balance: {zeroBalance.toFixed()}{" "}
                <Button variant="link" onClick={handleMaxClick}>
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
          onClick={action === "sell" ? handleSell : handleRedeem}
          disabled={buttonDisabled && isWaitingForSettlement}
          sx={{ mt: 4 }}
        >
          {isWaitingForSettlement ? (
            <Tooltip
              side="top"
              content={`Once the series is settled, you'll be able to use your ${zero.target} Zeros to redeem ${zero.target}. Please check again in a few hours.`}
              sx={{
                width: 6,
                lineHeight: "default",
                borderRadius: "medium",
              }}
            >
              {buttonText}
            </Tooltip>
          ) : (
            buttonText
          )}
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
        <p sx={{ textAlign: "center", fontSize: 3 }}>
          Purchased: ~<span sx={{ color: "primary" }}>{formattedTokenAmount}</span> {target}
        </p>
        <EtherscanLink address={address} />
      </Box>
    </PositionDialog>
  );
}
