/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Text, Link, Heading, Spinner } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";
import dayjs from "dayjs";
import Skeleton from "react-loading-skeleton";
import invariant from "tiny-invariant";

import { fadeIn, slideUp } from "@/lib/keyframes";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "../Icon";
import { Position, Zero } from "@/types/token";
import TokenIcon from "@/components/portfolio/TokenIcon";
import Input from "@/components/Input";
import { getTargetUnderlying, getTickerMetadata, timeTil } from "@/lib/utils";

import { getContract, getContractByAddressAndAbi } from "@/lib/network";
import { getAdapter } from "@/lib/chaindata/utils";
import { approveAllowance } from "@/lib/api/chain";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers } from "@/lib/bignumber";
import { useAllowance, useBalance, useSwapRate } from "@/lib/hooks";

interface PositionDialogProps extends GeneralPositionDialogProps {
  title: string;
  description: string;
}

interface GeneralPositionDialogProps {
  isOpen: boolean;
  onDismiss: () => void;
  tokenIcon: React.ReactNode;
}

export function PositionDialog({
  isOpen,
  children,
  onDismiss,
  title,
  description,
  tokenIcon,
}: React.PropsWithChildren<PositionDialogProps>): JSX.Element | null {
  const bpi = useBreakpointIndex();

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label="Management Dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "59.6rem" }),
          p: 0,
          pb: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
          <Flex
            sx={{
              flex: 1,
              fontSize: 3,
              py: 5,
              backgroundColor: "transparent",
              color: "primary",
            }}
          >
            {title}
          </Flex>

          <Flex
            sx={{
              flexDirection: "column",
              alignItems: "center",
              px: 6,
            }}
          >
            {tokenIcon}
            <Heading as="h4" variant="microHeading" sx={{ fontSize: 4, mt: 3 }}>
              {title}
            </Heading>

            <Text sx={{ textAlign: "center", mt: 1, fontSize: 3 }}>{description}</Text>

            {children}

            <Text sx={{ display: "inline-flex", alignItems: "center", fontWeight: 3, mt: 5 }}>
              Contract:
              <Link
                href={getEtherscanLink(getNetwork(), "0xAB10A063F", "address")}
                target="_blank"
                sx={{
                  whiteSpace: "nowrap",
                  display: "flex",
                  flexDirection: "row",
                  justifyContent: "center",
                  alignItems: "center",
                  color: "primary",
                  pl: 2,
                  flex: 1,
                  textDecoration: "none",
                  "&:hover": {
                    color: "darkerPrimary",
                    backgroundColor: "backgrwhiteound",
                  },
                }}
              >
                0xAB10A063F
                <Icon name="arrowTopRight" size="1.4rem" sx={{ ml: 1 }} />
              </Link>
            </Text>
          </Flex>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}

interface SellZeroDialogProps extends GeneralPositionDialogProps {
  zero: Zero;
}

export function SellZeroDialog({ zero, ...props }: SellZeroDialogProps) {
  const [isPurchasePending, toggleIsPurchasePending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [targetAmount, targetAmountStr, onTargetAmountChange] = useBigNumberInput(new BigNumber(0.0));
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: targetBalance, decimals } = useBalance(zero.target, userAccount?.address);

  const { allowance, revalidate: revalidateAllowance } = useAllowance(userAccount, zero.address);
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
          revalidateAllowance(), toggleIsApprovalPending();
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
          bnToEthers(targetAmount, decimals),
          0
        ),
      `Swap ${targetAmount} ${zero.target} for Zeros.`,
      {
        pending: toggleIsPurchasePending,
        mined: toggleIsPurchasePending,
        error: (error) => console.log(error),
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const showApprovalButton = !allowance?.isGreaterThan(0) || !isWalletConnected;
  const enoughBalance =
    targetBalance && !targetAmount.isZero() && targetBalance.isGreaterThanOrEqualTo(targetAmount);
  const canBuy = isWalletConnected && showApprovalButton && enoughBalance && !isPurchasePending;

  const approveButtonDisabled = showApprovalButton;
  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${zero.target} Zeros from this series`;

  const buttonDisabled = !canBuy;

  const defaultButtonText = `Sell Zeros for ${zero.target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${zero.target} balance` : defaultButtonText;

  const zeroAmountButtonText = targetAmount.isZero()
    ? `Select a ${zero.target} amount`
    : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to sell Zeros` : zeroAmountButtonText;

  return (
    <PositionDialog
      {...props}
      title={`${zero.target} Zeros`}
      description={`Sell your ${zero.target} Zeros at ${swapRate} price. If you choose not to sell ${
        zero.target
      } Zero and hold until ${zero.maturity.format("MMM Do")}, you'll earn a fixed rate of ${
        zero.impliedRate
      }%.`}
    >
      <Box sx={{ mt: 5 }}>
        <Input
          variant="large"
          id="target-input"
          value={targetAmountStr}
          onChange={onTargetAmountChange}
          sx={{
            pr: "9rem",
            pb: 5,
          }}
          after={targetBalance ? `Balance: ${zero.balance.toFixed()}` : "Connect your wallet."}
          labelRight={zero.target || <Skeleton width={30} />}
        />
        <Button variant="primaryLarge" onClick={handleSell} disabled={buttonDisabled} sx={{ mt: 4 }}>
          {isPurchasePending ? "Pending..." : buttonText}
          {isPurchasePending && <Spinner size={16} />}
        </Button>
        {!showApprovalButton && (
          <Button
            variant="primaryLarge"
            onClick={handleApprove}
            disabled={approveButtonDisabled}
            sx={{
              mt: 2,
            }}
          >
            {approveButtonText}
            {isApprovalPending && <Spinner size={16} />}
          </Button>
        )}
      </Box>
    </PositionDialog>
  );
}
