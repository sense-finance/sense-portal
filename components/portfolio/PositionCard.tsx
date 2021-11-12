/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Flex, Text, ThemeUIStyleObject, Image, Button, Spinner } from "theme-ui";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";
import invariant from "tiny-invariant";
import BigNumber from "bignumber.js";
import { ethers } from "ethers";
import { mutate } from "swr";

import TokenIcon from "@/components/portfolio/TokenIcon";
import { Zero, Claim, Position } from "@/types/token";
import { dayjs } from "@/lib/dayjs";
import { getTargetUnderlying, getTickerMetadata, timeTil } from "@/lib/utils";
import PositionDialog from "./PositionDialog";
import { getContract, getContractByAddressAndAbi } from "@/lib/network";
import { getAdapter } from "@/lib/chaindata/utils";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { useAllowance, useAssetAllowance, useBalance, useSwapRate } from "@/lib/hooks";
import TokenInput from "@/components/TokenInput";
import Skeleton from "react-loading-skeleton";

interface PositionCardLayoutProps {
  title: string;
  maturity: dayjs.Dayjs;
}

interface PositionCardProps {
  position: Position;
}

interface ZeroCardProps {
  zero: Zero;
}

interface ClaimCardProps {
  claim: Claim;
}

type CardRowProps = {
  title: string;
  value: string | number;
  sx?: ThemeUIStyleObject;
};

function CardRow({ title, value, ...props }: CardRowProps): JSX.Element {
  return (
    <Flex sx={{ height: "2.4rem", mt: 3, justifyContent: "space-between", alignItems: "center" }} {...props}>
      <Text sx={{ fontSize: 1 }}>{title}</Text>
      <Text sx={{ fontSize: 1, fontWeight: "bold" }}>{value}</Text>
    </Flex>
  );
}

const maturityIndicatorStyles = {
  borderTopLeftRadius: 4,
  borderTopRightRadius: 4,
  height: "3.8rem",
  alignItems: "center",
  justifyContent: "center",
};

function PositionCardLayout({
  title,
  maturity,
  children,
}: React.PropsWithChildren<PositionCardLayoutProps>): JSX.Element {
  const now = dayjs();
  const isMatured = now.unix() >= maturity.unix();

  return (
    <Box sx={{ minWidth: "26.8rem" }}>
      {isMatured ? (
        <Flex sx={{ backgroundColor: "green", ...maturityIndicatorStyles }}>
          <Image sx={{ mr: 1 }} src="/images/icons/tada.svg" />
          <Text sx={{ fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "white" }}>
            Matured
          </Text>
        </Flex>
      ) : (
        <Flex sx={{ backgroundColor: "#003F7A", ...maturityIndicatorStyles }}>
          <Image sx={{ mr: 1 }} src="/images/icons/clock.svg" />
          <Text sx={{ fontSize: 0, fontWeight: "bold", textTransform: "uppercase", color: "white" }}>
            {timeTil(now, maturity)} till maturity
          </Text>
        </Flex>
      )}
      <Flex
        sx={{
          flexDirection: "column",
          py: 4,
          px: 3,
          fontFamily: "body",
          borderRadius: "medium",
          backgroundColor: "white",
        }}
      >
        <Flex sx={{ justifyContent: "center" }}>
          <h2
            sx={{
              fontSize: 3,
              fontWeight: "bold",
              my: 0,
            }}
          >
            {title}
          </h2>
        </Flex>

        {children}
      </Flex>
    </Box>
  );
}

function ManageDropdown({ children }): JSX.Element {
  return (
    <Menu>
      <MenuButton
        sx={{
          borderRadius: "small",
          border: (theme) => `1px solid ${theme?.colors?.primary}`,
          backgroundColor: "white",
          color: "primary",
          py: 2,
          px: 3,
          fontSize: 2,
        }}
      >
        Manage
      </MenuButton>
      <MenuList
        sx={{
          borderRadius: "small",
          border: (theme) => `1px solid ${theme?.colors?.primary}`,
          backgroundColor: "white",
          color: "primary",
          boxShadow: "lightPrimary",
          mt: 1,
          py: 2,
          px: 3,
        }}
      >
        {children}
      </MenuList>
    </Menu>
  );
}

enum ZeroActionName {
  Lend = "Lend",
  Sell = "Sell",
  Redeem = "Redeem",
  Migrate = "Migrate",
}

export function ZeroCard({ zero }: React.PropsWithChildren<ZeroCardProps>): JSX.Element {
  const [isPurchasePending, toggleIsPurchasePending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedAction, setSelectedAction] = React.useState<ZeroActionName | undefined>();
  const [targetAmount, setTargetAmount] = React.useState(new BigNumber(0.0));
  const handleAmountChange = (newAmount: BigNumber) => setTargetAmount(newAmount);

  const now = dayjs();
  const isMatured = now.unix() >= zero.maturity.unix();

  const actions = isMatured
    ? [ZeroActionName.Lend, ZeroActionName.Redeem, ZeroActionName.Migrate]
    : [ZeroActionName.Lend, ZeroActionName.Sell];

  const getAction = (name: ZeroActionName) => {
    switch (name) {
      case ZeroActionName.Sell:
        return "swapZerosForTarget";

      default:
        return ZeroActionName.Sell;
    }
  };

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: targetBalance, decimals } = useBalance(zero.target, userAccount?.address);
  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    const peripheryContract = await getContract("Periphery", true);
    const zeroContract = await getContractByAddressAndAbi(zero.address, "Token", true);
    track(
      () => zeroContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend your ${zero} Zeros from this series.`,
      {
        pending: toggleIsApprovalPending,
        mined: () => {
          mutate(`${zero.address}/allowance/${userAccount?.address}`);
          toggleIsApprovalPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const handleZeroAction = async () => {
    const peripheryContract = await getContract("Periphery", true);
    const adapter = await getAdapter(zero.target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${zero.target}.`);

    const action = getAction(selectedAction ?? ZeroActionName.Sell);

    track(
      () =>
        peripheryContract[action](
          adapter.address,
          zero.maturity.unix(),
          bnToEthers(targetAmount, decimals),
          0
        ),
      `Swap ${targetAmount} ${zero.target} for Zeros.`,
      {
        pending: toggleIsPurchasePending,
        mined: () => {
          mutate(`${zero.target}/allowance/${userAccount?.address}`);
          toggleIsPurchasePending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const { allowance } = useAssetAllowance(zero, userAccount?.address);
  const { swapRate } = useSwapRate({
    target: zero.target,
    asset: "zeros",
    series: zero.series,
    utcDate: new BigNumber(zero.maturity.unix()),
    enabled: true,
  });

  const isWalletConnected = !!userAccount;
  const showApprovalButton = allowance?.isGreaterThan(0) || !isWalletConnected;
  const enoughBalance =
    targetBalance && !targetAmount.isZero() && targetBalance.isGreaterThanOrEqualTo(targetAmount);
  const canBuy = isWalletConnected && showApprovalButton && enoughBalance && !isPurchasePending;

  const approveButtonDisabled = showApprovalButton;
  const approveButtonText = isApprovalPending
    ? "Pending..."
    : `Approve spending your ${zero.target} Zeros from this series`;

  const buttonDisabled = !canBuy;
  const buttonHandler = handleZeroAction;

  const defaultButtonText = `Buy Zeros with ${zero.target}`;
  const balanceAwareButtonText = !enoughBalance ? `Not enough ${zero.target} balance` : defaultButtonText;

  const zeroAmountButtonText = targetAmount.isZero()
    ? `Select a ${zero.target} amount`
    : balanceAwareButtonText;

  const buttonText = !isWalletConnected ? `Connect your wallet to buy Zeros"}` : zeroAmountButtonText;

  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(zero.target) ?? zero.target}
      protocol={getTickerMetadata(zero.target)?.icon}
      assetType="zeros"
    />
  );

  return (
    <PositionCardLayout title={`${zero.target} Zeroes`} maturity={zero.maturity}>
      {tokenIconElement}

      <CardRow title="Implied Rate" value={`${zero.impliedRate.toFixed(2)}%`} />
      <CardRow title="Maturity" value={zero.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{zero.balance.toFixed(3)}</Text>
      </Flex>

      <Flex
        sx={{
          pt: 4,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {actions.map((action) => (
            <MenuItem key={action} onSelect={() => setSelectedAction(action)} sx={{ cursor: "pointer" }}>
              {action}
            </MenuItem>
          ))}
        </ManageDropdown>
      </Flex>

      <PositionDialog
        isOpen={selectedAction !== undefined}
        onDismiss={() => setSelectedAction(undefined)}
        position={zero}
        title={selectedAction ?? ""}
        description={`Sell your ${zero.target} Zeros at ${swapRate} price. If you choose not to sell ${
          zero.target
        } Zero and hold until ${zero.maturity.format("MMM Do")}, you'll earn a fixed rate of ${
          zero.impliedRate
        }%.`}
        tokenIcon={tokenIconElement}
      >
        <Box sx={{ mt: 5, position: "relative", width: "100%" }}>
          <TokenInput
            id="target-input"
            value={targetAmount.isZero() ? undefined : targetAmount}
            onChange={handleAmountChange}
            sx={{
              backgroundColor: "white",
              pl: 4,
              pr: "9rem",
              pt: 3,
              pb: 5,
              fontFamily: "body",
              color: "#B2B4BF",
              fontSize: 3,
              border: "0.1rem solid",
              borderColor: "borderGray",
              borderRadius: "medium",
            }}
          />
          <span
            sx={{
              position: "absolute",
              display: "inline-flex",
              alignItems: "center",
              right: 0,
              top: 0,
              bottom: 0,
              pr: 4,
              pt: 3,
              pb: 5,
              fontFamily: "body",
              fontSize: 3,
            }}
          >
            {zero.target || <Skeleton width={30} />}
          </span>
          <span
            sx={{
              position: "absolute",
              display: "inline-flex",
              alignItems: "center",
              color: "borderGray",
              left: 0,
              bottom: 0,
              pr: 4,
              pb: 2,
              pl: 4,
              fontFamily: "body",
              fontSize: 1,
            }}
          >
            {targetBalance ? `Balance: ${zero.balance.toFixed()}` : "Connect your wallet."}
          </span>
        </Box>
        <Box>
          <Button
            onClick={buttonHandler}
            disabled={buttonDisabled}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: isPurchasePending ? "space-between" : "center",
              width: "100%",
              mt: 5,
              backgroundColor: "primary",
              py: 3,
              px: 3,
              fontFamily: "body",
              fontWeight: "body",
              fontSize: 2,
              lineHeight: "2rem",
              borderRadius: "small",
              color: "white",
              "&:hover": { backgroundColor: "darkerPrimary" },
              "&:disabled": {
                backgroundColor: "transparent",
                border: (theme) => `2px solid ${theme?.colors?.gray}`,
                color: "borderGray",
                cursor: "default",
              },
            }}
          >
            {isPurchasePending ? "Pending..." : buttonText}
            {isPurchasePending && <Spinner size={16} />}
          </Button>
          {!showApprovalButton && (
            <Button
              onClick={handleApprove}
              disabled={approveButtonDisabled}
              sx={{
                display: "inline-flex",
                alignItems: "center",
                justifyContent: isApprovalPending ? "space-between" : "center",
                width: "100%",
                mt: 2,
                backgroundColor: "primary",
                py: 3,
                px: 3,
                fontFamily: "body",
                fontWeight: "body",
                fontSize: 2,
                lineHeight: "2rem",
                borderRadius: "small",
                color: "white",
                "&:hover": { backgroundColor: "darkerPrimary" },
                "&:disabled": {
                  backgroundColor: "transparent",
                  border: (theme) => `2px solid ${theme?.colors?.gray}`,
                  color: "borderGray",
                  cursor: "default",
                },
              }}
            >
              {approveButtonText}
              {isApprovalPending && <Spinner size={16} />}
            </Button>
          )}
        </Box>
      </PositionDialog>
    </PositionCardLayout>
  );
}

enum ClaimActionName {
  Collect = "Collect",
  Sell = "Sell",
}

export function ClaimCard({ claim }: React.PropsWithChildren<ClaimCardProps>): JSX.Element {
  const [selectedAction, setSelectedAction] = React.useState<ClaimActionName | undefined>();

  const now = dayjs();
  const isMatured = now.unix() >= claim.maturity.unix();

  const actions = isMatured ? [ClaimActionName.Collect] : [ClaimActionName.Collect, ClaimActionName.Sell];

  const tokenIconElement = (
    <TokenIcon
      token={getTargetUnderlying(claim.target) ?? claim.target}
      protocol={getTickerMetadata(claim.target)?.icon}
      assetType="claims"
    />
  );

  return (
    <PositionCardLayout title={`${claim.target} Claims`} maturity={claim.maturity}>
      {tokenIconElement}

      {claim.apy ? <CardRow title="Current APY" value={`${claim.apy.toFixed(2)}%`} /> : null}
      <CardRow title="Maturity" value={claim.maturity.format("MMM Do YYYY")} />

      <Flex sx={{ pt: 3, justifyContent: "space-between", alignItems: "center", marginTop: "3.2rem" }}>
        <Text sx={{ fontSize: 1 }}>Balance</Text>
        <Text sx={{ fontSize: 3, fontWeight: "bold" }}>{claim.balance.toFixed(3)}</Text>
      </Flex>

      <Flex
        sx={{
          pt: 4,
          justifyContent: "center",
        }}
      >
        <ManageDropdown>
          {actions.map((action) => (
            <MenuItem key={action} onSelect={() => setSelectedAction(action)} sx={{ cursor: "pointer" }}>
              {action}
            </MenuItem>
          ))}
        </ManageDropdown>
      </Flex>

      <PositionDialog
        isOpen={selectedAction !== undefined}
        onDismiss={() => setSelectedAction(undefined)}
        position={claim}
        title={selectedAction ?? ""}
        description={`Sell your ${claim.target} Zeros at XYZ price for a XYZ profit / loss. If you choose not to sell ${claim.target} Zero and hold until Dec 1st, you'll earn a fixed rate of XYZ%.`}
        tokenIcon={tokenIconElement}
      />
    </PositionCardLayout>
  );
}

export function PositionCard({ position, ...props }: PositionCardProps): JSX.Element {
  return position.kind === "zero" ? (
    <ZeroCard zero={position} {...props} />
  ) : (
    <ClaimCard claim={position} {...props} />
  );
}
