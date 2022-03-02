/** @jsxImportSource theme-ui */
import { useReducer, ReactNode, useState } from "react";
import { useSWRConfig } from "swr";
import { Box, Flex, Text, Heading, Close } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";

import { FixedRate } from "@/types/models";
import Button from "@/components/Button";
import Input from "@/components/Input";
import Icon from "@/components/Icon";
import TokenSelector from "@/components/TokenSelector";
import WithTooltip from "@/components/WithTooltip";
import * as Dialog from "@/components/Dialog";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import {
  useWalletBalances,
  useZeroPrice,
  SwapDirection,
  useBigNumberInput,
  useAllowance,
  useZeroCostBasis,
  useScale,
} from "@/lib/hooks";
import { approveAllowance } from "@/lib/api/chain";
import { bnToEthers } from "@/lib/bignumber";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";

import globalLog from "@/lib/logger";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import { bigNumberKFormat } from "@/lib/utils";
const log = globalLog.getLogger("FixedDialog.tsx");

interface FixedDialogProps {
  isOpen: boolean;
  onDismiss: () => any;
  rate: FixedRate;
}

const headingStyle = {
  color: "mutedNeutral",
  fontSize: 3,
  fontWeight: "300",
};

const MIN_ACCEPTED = 0;

interface ZeroStatProps {
  title: string | ReactNode;
  unit?: string | ReactNode;
  oldValue?: BigNumber;
  newValue?: BigNumber;
}

function ZeroStat({ title, unit, oldValue, newValue }: ZeroStatProps): JSX.Element {
  return (
    <Flex sx={{ mt: 3, justifyContent: "space-between", alignItems: "center" }}>
      <Flex sx={{ alignItems: "center" }}>
        <Text variant="caps" sx={{ color: "highlightNeutral" }}>
          {title}
        </Text>
      </Flex>
      <Flex sx={{ alignItems: "center", justifyContent: "flex-end", fontSize: 1 }}>
        {oldValue ? (
          <FullValueTooltip value={oldValue}>
            <Text sx={{ lineHeight: "1" }}>{bigNumberKFormat(oldValue)}</Text>
          </FullValueTooltip>
        ) : (
          <Skeleton width={40} />
        )}
        <Icon name="arrowRight" sx={{ mx: 2 }} />
        {newValue && oldValue ? (
          <FullValueTooltip value={newValue}>
            <Text
              sx={{
                display: "inline-block",
                lineHeight: "1",
                color: newValue.gt(oldValue) ? "success" : undefined,
              }}
            >
              {bigNumberKFormat(newValue)}
            </Text>
          </FullValueTooltip>
        ) : (
          <Skeleton width={40} />
        )}
        <Text sx={{ pl: 1 }}>{unit}</Text>
      </Flex>
    </Flex>
  );
}

export default function FixedDialog({ isOpen, onDismiss, rate }: FixedDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const userAccount = useAccountsStore((state) => state.currentAccount);

  const targetName = rate.series.targetName;
  const underlyingName = rate.series.underlyingName;
  const { price: zeroPerTarget } = useZeroPrice({ series: rate.series, direction: SwapDirection.FromTarget });
  const {
    balance: zeroBalance,
    costBasis,
    mutate: mutateCostBasis,
  } = useZeroCostBasis(rate.series, userAccount);

  const { scale } = useScale(rate.series);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));

  const { balances, mutate: mutateBalances } = useWalletBalances(
    [targetName, underlyingName],
    userAccount?.address
  );
  const tokens = [
    {
      name: targetName,
      value: targetName,
      address: rate.series.target,
      balance: balances?.[targetName].balance,
      decimals: balances?.[targetName].decimals,
    },
    {
      name: underlyingName,
      value: underlyingName,
      address: rate.series.underlying,
      balance: balances?.[underlyingName].balance,
      decimals: balances?.[underlyingName].decimals,
    },
  ];
  function onTokenChange(val: string) {
    const idx = tokens.findIndex((t) => t.name === val);
    if (idx >= 0) setSelectedTokenIdx(idx);
  }
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);
  const selectedToken = tokens[selectedTokenIdx];
  const { allowance, mutate: mutateAllowance } = useAllowance(selectedToken.address, userAccount);

  const swapUnderlying = selectedToken.name === underlyingName;

  const zeroPerToken = scale && zeroPerTarget && (swapUnderlying ? zeroPerTarget.div(scale) : zeroPerTarget);
  const zerosToPurchase = zeroPerToken && amount.times(zeroPerToken);
  const newZeroBalance = zeroBalance && zerosToPurchase && zeroBalance.plus(zerosToPurchase);
  const spentAmount = scale && (swapUnderlying ? amount : amount.times(scale));
  const newCostBasis = costBasis?.plus(spentAmount ?? new BigNumber(0));
  const formattedZeroAmount =
    zerosToPurchase && !zerosToPurchase.isZero() ? zerosToPurchase.toFormat(6) : "0.0";

  const oldProfit =
    zeroBalance && costBasis && !costBasis.isZero()
      ? zeroBalance.div(costBasis).minus(1).times(100)
      : new BigNumber(0);
  const newProfit =
    newZeroBalance && costBasis && newCostBasis && !newCostBasis.isZero()
      ? newZeroBalance.div(newCostBasis).minus(1).times(100)
      : new BigNumber(0);

  const oldYield = costBasis && zeroBalance?.minus(costBasis);
  const newYield = costBasis && newCostBasis && newZeroBalance?.minus(newCostBasis);

  const handleMaxClick = () => {
    setAmount(selectedToken.balance);
  };

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();
    track(
      () => approveAllowance(selectedToken.address),
      `Authorize Sense to spend your ${selectedToken.name}.`,
      `Unable to authorize Sense to spend your ${selectedToken.name}.`,
      {
        mined: () => mutateAllowance(),
        error: (error) => log.error(`Error on approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const { mutate } = useSWRConfig();
  const handleBuy = async () => {
    toggleIsPending();

    const periphery = await getContract("Periphery", true);
    const adapter = await getContractByAddressAndAbi(rate.series.adapter, "BaseAdapter");
    const swapForZeros = swapUnderlying ? periphery.swapUnderlyingForZeros : periphery.swapTargetForZeros;

    log.debug(
      `Calling \`Periphery.${swapUnderlying ? "swapUnderlyingForZeros" : "swapTargetForZeros"}\` with:`,
      JSON.stringify({
        adapter: adapter.address,
        maturity: rate.series.maturity.unix(),
        amount: bnToEthers(amount, selectedToken.decimals).toString(),
        minAccepted: MIN_ACCEPTED,
      })
    );

    track(
      () =>
        swapForZeros(
          adapter.address,
          rate.series.maturity.unix(),
          bnToEthers(amount, selectedToken.decimals),
          MIN_ACCEPTED
        ),
      `Swap ${amount.toFormat(6)} ${selectedToken.name} for Principal Tokens.`,
      `Sense was unable to swap ${amount.toFormat(6)} ${selectedToken.name} for Principal Tokens.`,
      {
        mined: () => {
          mutateBalances();
          mutateCostBasis();
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${targetName}`);
          mutate(`${userAccount?.address}/history/swaps`);
        },
        error: (error) => log.error(`Error on buy Principal Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const canBuy =
    !isPending &&
    allowance &&
    allowance.gt(0) &&
    amount.gt(0) &&
    selectedToken.balance &&
    amount.lte(selectedToken.balance);

  return (
    <Dialog.Overlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <Dialog.Content
        aria-label="Open Fixed Rate"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, maxWidth: "46rem" }),
          px: 2,
          py: 2,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ justifyContent: "flex-end", flex: 1 }}>
          <Close
            aria-label="close"
            sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }}
            onClick={onDismiss}
          />
        </Flex>
        <Flex sx={{ flexDirection: "column", px: 3, pb: 3 }}>
          <Heading as="h4" variant="microHeading" sx={{ ...headingStyle }}>
            Selected Term
          </Heading>
          <Flex
            sx={{
              mt: 3,
              p: 3,
              justifyContent: "space-between",
              alignItems: "center",
              borderRadius: "medium",
              borderStyle: "solid",
              borderWidth: "0.1rem",
              borderColor: "border",
            }}
          >
            <div>
              <Text sx={{ display: "block", fontWeight: "bold" }}>
                {rate.series.maturity.format("MMM DD, YYYY")}
              </Text>
              <Text sx={{ color: "highlightNeutral" }}>{rate.series.maturity.fromNow(true)}</Text>
            </div>
            <Text sx={{ fontSize: 4 }}>{rate.impliedRate.toFormat(3)}% APY</Text>
          </Flex>

          <Heading
            as="h4"
            variant="microHeading"
            sx={{
              ...headingStyle,
              mt: 4,
            }}
          >
            Enter Amount
          </Heading>
          <Box mt={3}>
            <Input
              sx={{ pr: "9rem", pb: 5 }}
              variant="large"
              placeholder="0.0"
              labelRight={
                <TokenSelector
                  value={selectedToken.value}
                  tokens={tokens}
                  onChange={onTokenChange}
                  sx={{ zIndex: 3 }}
                />
              }
              value={amountStr}
              onChange={onAmountChange}
              after={
                isWalletConnected ? (
                  <div>
                    Balance: {selectedToken.balance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                    <Button variant="link" disabled={!selectedToken.balance} onClick={handleMaxClick}>
                      MAX
                    </Button>
                  </div>
                ) : (
                  "Connect your wallet."
                )
              }
            />
          </Box>
          <Flex
            sx={{
              justifyContent: "center",
            }}
          >
            <span
              sx={{
                display: "inline-flex",
                alignItems: "center",
                color: "neutral",
                py: 2,
                fontFamily: "body",
                fontSize: 1,
              }}
            >
              {zeroPerToken ? (
                `1 ${selectedToken.name} = ${zeroPerToken.toFormat(6)} ${targetName} Principal Tokens`
              ) : (
                <Skeleton width={60} />
              )}
            </span>
          </Flex>

          <Input
            id="token-input"
            variant="large"
            value={formattedZeroAmount}
            readOnly
            sx={{
              pr: "16rem",
              backgroundColor: "transparent",
            }}
            labelRight="Principal Tokens to purchase"
          />

          <div
            sx={{
              mt: 4,
              py: 4,
              borderTop: "0.1rem solid",
              borderBottom: "0.1rem solid",
              borderColor: "border",
            }}
          >
            <Heading as="h4" variant="default" sx={headingStyle}>
              Review Transaction
            </Heading>

            <div>
              <ZeroStat
                title="PT Balance"
                unit={`sP-${targetName}`}
                oldValue={zeroBalance}
                newValue={newZeroBalance}
              />
              <ZeroStat
                unit="%"
                title={
                  <WithTooltip
                    content={`The average profit from holding all your Principal Tokens until maturity. The profit is denominated in % and is in terms of the Principal Token's underyling. E.g. for cDAI Principal Tokens, the underlying is DAI.`}
                  >
                    Avg Profit
                  </WithTooltip>
                }
                oldValue={oldProfit}
                newValue={newProfit}
              />
              <ZeroStat
                unit={underlyingName}
                title={
                  <WithTooltip
                    content={`The amount of yield to earn if your Principal Tokens are held until maturity. (${rate.series.maturity.format(
                      "MMM Do, YYYY"
                    )})`}
                  >
                    Yield
                  </WithTooltip>
                }
                oldValue={oldYield}
                newValue={newYield}
              />
              <ZeroStat
                unit={underlyingName}
                title={
                  <WithTooltip
                    content={`The amount of value returned from redeeming ${targetName} Principal Tokens on or after its maturity. (${rate.series.maturity.format(
                      "MMM Do, YYYY"
                    )})`}
                  >
                    Position At Maturity
                  </WithTooltip>
                }
                oldValue={zeroBalance}
                newValue={newZeroBalance}
              />
            </div>
          </div>

          <Button
            variant="primaryLarge"
            onClick={handleBuy}
            disabled={!canBuy}
            loading={allowance && allowance.gt(0) && isPending}
            sx={{ mt: 4 }}
          >
            Buy
          </Button>
          {allowance && allowance.eq(0) ? (
            <Button
              variant="primaryLarge"
              onClick={handleApprove}
              loading={isPending}
              sx={{
                mt: 2,
              }}
            >
              Approve spending your {selectedToken.name}
            </Button>
          ) : null}
        </Flex>
      </Dialog.Content>
    </Dialog.Overlay>
  );
}
