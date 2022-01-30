/** @jsxImportSource theme-ui */
import { useReducer, ReactNode } from "react";
import { useSWRConfig } from "swr";
import { Box, Flex, Text, Heading, Close } from "theme-ui";
import BigNumber from "bignumber.js";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";

import { getTickerMetadata } from "@/lib/utils";
import { FixedRate } from "@/types/models";
import Button from "@/components/Button";
import Input from "@/components/Input";
import Icon from "@/components/Icon";
import TokenIcon from "@/components/TokenIcon";
import WithTooltip from "@/components/WithTooltip";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import {
  useZeroPrice,
  SwapDirection,
  useBigNumberInput,
  useBalance,
  useAllowance,
  useZeroCostBasis,
  useScale,
} from "@/lib/hooks";
import { approveAllowance } from "@/lib/api/chain";
import { bnToEthers } from "@/lib/bignumber";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";

import globalLog from "@/lib/logger";
import { FullValueTooltip } from "../portfolio/Shared";
const log = globalLog.getLogger("FixedDialog.tsx");

interface FixedDialogProps {
  isOpen: boolean;
  onDismiss: () => any;
  rate: FixedRate;
}

const headingStyle = {
  color: "mediumGray",
  fontSize: 3,
  fontWeight: "300",
};

const MIN_ACCEPTED = 0;

interface ZeroStatProps {
  title: string | ReactNode;
  unit?: string | ReactNode;
  oldValue: string | ReactNode;
  newValue: string | ReactNode;
}

function ZeroStat({ title, unit, oldValue, newValue }: ZeroStatProps): JSX.Element {
  const isWalletConnected = useAccountsStore((state) => !!state.currentAccount);

  return (
    <Flex sx={{ mt: 3, justifyContent: "space-between", alignItems: "center" }}>
      <Flex sx={{ alignItems: "center" }}>
        <Text variant="caps" sx={{ color: "lighterGray" }}>
          {title}
        </Text>
      </Flex>
      <Flex sx={{ alignItems: "center", justifyContent: "flex-end", fontSize: 1 }}>
        {isWalletConnected ? (
          <>
            <Text sx={{ lineHeight: "1" }}>{oldValue}</Text>
            <Icon name="arrowRight" sx={{ mx: 2 }} />
            <Text sx={{ width: "4rem", textAlign: "right", lineHeight: "1" }}>{newValue}</Text>
            <Text sx={{ pl: 1, width: "6rem", fontSize: 0, lineHeight: "1" }}>({unit})</Text>
          </>
        ) : (
          <Text sx={{ lineHeight: "1", color: "lighterGray" }}>Connect your wallet</Text>
        )}
      </Flex>
    </Flex>
  );
}

export default function FixedDialog({ isOpen, onDismiss, rate }: FixedDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const targetName = rate.targetName;
  const userAccount = useAccountsStore((state) => state.currentAccount);

  const { balance, decimals, mutate: mutateTargetBalance } = useBalance(rate.series.target, userAccount);
  const { balance: zeroBalance, mutate: mutateZeroBalance } = useBalance(rate.series.zero, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(rate.series.target, userAccount);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const { price } = useZeroPrice({ series: rate.series, direction: SwapDirection.FromTarget });
  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));
  const newZeroBalance = zeroBalance && price && zeroBalance.plus(price.times(amount));

  const underlying = rate.series.underlyingName;
  const { costBasis } = useZeroCostBasis(userAccount, rate.series);
  const { scale } = useScale(rate.series);
  const underlyingAmount = scale && amount?.times(scale);
  const formattedZeroAmount = price && !amount.isZero() ? price.times(amount).toFormat() : "0.0";
  const oldROI =
    zeroBalance && costBasis && !costBasis.isZero()
      ? zeroBalance.div(costBasis).minus(1).times(100)
      : new BigNumber(0);
  const newROI =
    newZeroBalance && costBasis && !costBasis.plus(underlyingAmount ?? new BigNumber(0)).isZero()
      ? newZeroBalance
          .div(costBasis.plus(underlyingAmount ?? new BigNumber(0)))
          .minus(1)
          .times(100)
      : new BigNumber(0);

  const handleMaxClick = () => {
    setAmount(balance);
  };

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsPending();
    track(
      () => approveAllowance(rate.series.target),
      `Authorize Sense to spend your ${targetName}.`,
      `Unable to authorize Sense to spend your ${targetName}.`,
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

    const peripheryContract = await getContract("Periphery", true);
    const adapter = await getContractByAddressAndAbi(rate.series.adapter, "BaseAdapter");

    log.debug(
      "Calling `Periphery.swapTargetForZeros` with:",
      JSON.stringify({
        adapter: adapter.address,
        maturity: rate.series.maturity.unix(),
        amount: bnToEthers(amount, decimals).toString(),
        minAccepted: MIN_ACCEPTED,
      })
    );

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          rate.series.maturity.unix(),
          bnToEthers(amount, decimals),
          MIN_ACCEPTED
        ),
      `Swap ${amount.toFormat(3)} ${targetName} for zeros.`,
      `Sense was unable to swap ${amount.toFormat(3)} ${targetName} for zeros.`,
      {
        mined: () => {
          mutateTargetBalance();
          mutateZeroBalance();
          mutate("positions");
          mutate(`${userAccount?.address}/positions/${targetName}`);
        },
        error: (error) => log.error(`Error on buy zero tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAccount;
  const canBuy = !isPending && allowance && allowance.gt(0) && amount.gt(0) && balance && amount.lte(balance);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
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
              <Text sx={{ color: "headerGray" }}>{rate.series.maturity.fromNow(true)}</Text>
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
                <>
                  <TokenIcon
                    token={underlying}
                    protocol={getTickerMetadata(targetName)?.icon}
                    scale={3}
                    sx={{ mr: 2 }}
                  />
                  <Text sx={{ fontSize: 1, color: "headerGray" }}>{targetName}</Text>
                </>
              }
              value={amountStr}
              onChange={onAmountChange}
              after={
                isWalletConnected ? (
                  <div>
                    Balance: {balance?.toFormat() ?? <Skeleton width={65} />}{" "}
                    <Button variant="link" disabled={!balance} onClick={handleMaxClick}>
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
                color: "gray",
                py: 2,
                fontFamily: "body",
                fontSize: 1,
              }}
            >
              {price ? `1 ${targetName} = ${price.toFormat()} ${targetName} zeros` : <Skeleton width={60} />}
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
            labelRight="Zeros to purchase"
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
                title="Zero Balance"
                unit={`z${targetName}`}
                oldValue={
                  zeroBalance ? (
                    <FullValueTooltip value={zeroBalance}>{zeroBalance.toFormat(3)}</FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
                newValue={
                  newZeroBalance ? (
                    <FullValueTooltip value={newZeroBalance}>
                      <Text sx={{ color: newZeroBalance.gt(zeroBalance) ? "green" : undefined }}>
                        {newZeroBalance.toFormat(3)}
                      </Text>
                    </FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
              />
              <ZeroStat
                unit="%"
                title={
                  <WithTooltip
                    content={`The average return on investment (ROI) from holding all your Zeros until maturity. The ROI is denominated in % and is in terms of the Zero's underyling. E.g. for cDAI Zeros, the underlying is DAI.`}
                  >
                    Avg ROI
                  </WithTooltip>
                }
                oldValue={
                  zeroBalance && costBasis ? (
                    <FullValueTooltip value={oldROI}>{oldROI.toFormat(3)}</FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
                newValue={
                  newZeroBalance && costBasis ? (
                    <FullValueTooltip value={newROI}>{newROI.toFormat(3)}</FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
              />
              <ZeroStat
                unit={underlying}
                title={
                  <WithTooltip
                    content={`The amount of yield to earn if your Zeros are held until maturity. (${rate.series.maturity.format(
                      "MMM Do, YYYY"
                    )})`}
                  >
                    Yield
                  </WithTooltip>
                }
                oldValue={
                  costBasis && zeroBalance ? (
                    <FullValueTooltip value={zeroBalance.minus(costBasis)}>
                      {zeroBalance.minus(costBasis).toFormat(3)}
                    </FullValueTooltip>
                  ) : (
                    <Skeleton width={30} />
                  )
                }
                newValue={
                  costBasis && newZeroBalance ? (
                    <FullValueTooltip
                      value={newZeroBalance.minus(costBasis.plus(underlyingAmount ?? new BigNumber(0)))}
                    >
                      {newZeroBalance.minus(costBasis.plus(underlyingAmount ?? new BigNumber(0))).toFormat(3)}
                    </FullValueTooltip>
                  ) : (
                    <Skeleton width={30} />
                  )
                }
              />
              <ZeroStat
                unit={underlying}
                title={
                  <WithTooltip
                    content={`The amount of value returned from redeeming ${targetName} Zeros on or after its maturity. (${rate.series.maturity.format(
                      "MMM Do, YYYY"
                    )})`}
                  >
                    Position At Maturity
                  </WithTooltip>
                }
                oldValue={
                  zeroBalance ? (
                    <FullValueTooltip value={zeroBalance}>{zeroBalance.toFormat(3)}</FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
                newValue={
                  newZeroBalance ? (
                    <FullValueTooltip value={newZeroBalance}>
                      <Text sx={{ color: newZeroBalance.gt(zeroBalance) ? "green" : undefined }}>
                        {newZeroBalance.toFormat(3)}
                      </Text>
                    </FullValueTooltip>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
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
              Approve spending your {targetName}
            </Button>
          ) : null}
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}
