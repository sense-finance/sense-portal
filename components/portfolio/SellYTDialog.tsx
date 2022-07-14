/** @jsxImportSource theme-ui */
import * as React from "react";
import Skeleton from "react-loading-skeleton";
import { Box, Text } from "theme-ui";
import BigNumber from "bignumber.js";
import { useSWRConfig } from "swr";

import { SwapKind, YT } from "@/types/models";
import Input from "@/components/Input";
import Button from "@/components/Button";
import EtherscanLink from "@/components/EtherscanLink";
import { PositionDialog, GeneralPositionDialogProps } from "@/components/portfolio/PositionDialog";

import { getContract } from "@/lib/contracts";
import {
  useBigNumberInput,
  useImpliedRateChange,
  useSwapFromPTorYTPreview,
  useSwapToPTorYTPreview,
} from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useScale } from "@/lib/hooks";

import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
const log = globalLog.getLogger("SellYTDialog.tsx");

interface SellYTDialogProps extends GeneralPositionDialogProps {
  yt: YT;
}

export default function SellYTDialog({ yt, ...props }: SellYTDialogProps): JSX.Element {
  const { address, series } = yt;
  const { targetName: target, underlyingName: underlying, maturity } = series;

  const [isSwapPending, toggleIsSwapPending] = React.useReducer((prevPending) => !prevPending, false);
  const [ytAmount, ytAmountStr, onYTAmountChange, setYTAmount] = useBigNumberInput(new BigNumber(0));
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(address, userAddress);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(series.target, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address, name: "Yield Tokens from this series" }, userAddress);
  const { scale } = useScale(series);
  const { tokenOut: targetAmount, mutate: mutateSwapPreview } = useSwapFromPTorYTPreview(
    series?.pool,
    series,
    ytAmount,
    true
  );
  const underlyingAmount = scale && targetAmount?.times(scale);
  const formattedTargetAmount = targetAmount && !targetAmount.isZero() ? targetAmount.toFixed(5) : "0.0";
  const formattedUnderlyingAmount =
    underlyingAmount && !underlyingAmount.isZero() ? underlyingAmount.toFixed(5) : "0.0";
  const handleMaxClick = () => setYTAmount(ytBalance);

  const { tokenOut: targetNeededToBuyPTs, mutate: mutateTargetPreview } = useSwapToPTorYTPreview(
    series.pool,
    series,
    ytAmount || new BigNumber(0),
    { address: series.target },
    false,
    SwapKind.GIVEN_OUT
  );
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(
    series,
    series.pool,
    targetNeededToBuyPTs ?? new BigNumber(0),
    targetNeededToBuyPTs ? ytAmount.negated() : undefined,
    new BigNumber(0)
  );
  const track = useTransactionsStore((state) => state.track);

  const { mutate } = useSWRConfig();
  const handleSell = async () => {
    toggleIsSwapPending();
    const periphery = await getContract("Periphery", true);
    track(
      () =>
        periphery.swapYTsForTarget(yt.series.adapter, maturity.unix(), bnToEthers(ytAmount, series.decimals)),
      `Swap Yield Tokens for ${ytAmount} ${target}.`,
      `Sense was unable to swap Yield Tokens for ${ytAmount} ${target}.`,
      {
        mined: () => {
          mutateYTBalance();
          mutateTargetBalance();
          mutateSwapPreview();
          mutateTargetPreview();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${target}`);
        },
        error: (error) => log.error(`Error when selling Yield Tokens: ${JSON.stringify(error)}`),
        finally: toggleIsSwapPending,
      }
    );
  };

  const assetName = `sY-${target}`;

  const isWalletConnected = !!userAddress;
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughLiquidity = targetAmount !== null;
  const enoughBalance = ytBalance && !ytAmount.isZero() && ytBalance.isGreaterThanOrEqualTo(ytAmount);
  const canSell =
    isWalletConnected && !showApprovalButton && enoughBalance && enoughLiquidity && !isSwapPending;

  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${target} YTs from this series`;

  const buttonDisabled = !canSell;

  const defaultButtonText = `Sell YTs for ${target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultButtonText;
  const enoughLiquidityButtonText = !enoughLiquidity ? `Not enough liquidity` : balanceAwareButtonText;

  const amountButtonText = ytAmount.isZero() ? `Select a ${target} amount` : enoughLiquidityButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to sell YTs` : amountButtonText;
  const title = `Sell ${target} Yield Tokens for ${target}`;

  const description = `Sell ${target} Yield Tokens for ${target} using liquidity from Sense Space.`;

  return (
    <PositionDialog position={yt} title={title} description={description} {...props}>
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
        {enoughLiquidity && (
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
                title="YT Balance"
                oldValue={ytBalance}
                newValue={ytBalance?.minus(ytAmount)}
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
