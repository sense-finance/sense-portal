/** @jsxImportSource theme-ui */
import { useState, useReducer, ReactNode } from "react";
import { useSWRConfig } from "swr";
import { Flex, Text, Heading, Close } from "theme-ui";
import BigNumber from "bignumber.js";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";
import { Menu, MenuList, MenuButton, MenuItem } from "@reach/menu-button";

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
  useFixedRates,
  useZeroCostBasis,
  useScale,
} from "@/lib/hooks";
import { approveAllowance } from "@/lib/api/chain";
import { bnToEthers } from "@/lib/bignumber";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { fadeIn, slideUp } from "@/lib/animation/keyframes";

import globalLog from "@/lib/logger";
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

const menuItemStyle = {
  width: "16rem",
  fontWeight: "bold",
  fontFamily: "body",
  color: "text",
  bg: "white",
  p: 3,
  fontSize: 0,
  boxShadow: "0 2rem 1.6rem 0rem rgba(125, 176, 254, 0.1)",
  cursor: "pointer",
};

const MIN_ACCEPTED = 0;

interface ZeroStatProps {
  title: string | ReactNode;
  oldValue: string | ReactNode;
  newValue: string | ReactNode;
}

function ZeroStat({ title, oldValue, newValue }: ZeroStatProps): JSX.Element {
  return (
    <Flex sx={{ mt: 3, justifyContent: "space-between", alignItems: "center" }}>
      <Text variant="caps" sx={{ color: "lighterGray" }}>
        {title}
      </Text>
      <Flex sx={{ alignItems: "center", justifyContent: "flex-end", fontSize: 1 }}>
        <Text sx={{ lineHeight: "1" }}>{oldValue}</Text>

        <Icon name="arrowRight" sx={{ mx: 2 }} />

        <Text sx={{ lineHeight: "1" }}>{newValue}</Text>
      </Flex>
    </Flex>
  );
}

export default function FixedDialog({ isOpen, onDismiss, rate }: FixedDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const targetName = rate.targetName;
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { rates } = useFixedRates(rate.targetName);

  const [selectedRate, setSelectedRate] = useState(rate);
  const otherRates =
    (rates && rates.filter((r) => !r.series.maturity.isSame(selectedRate.series.maturity))) ?? [];
  const { balance, decimals, mutate: mutateTargetBalance } = useBalance(rate.series.target, userAccount);
  const { balance: zeroBalance, mutate: mutateZeroBalance } = useBalance(rate.series.zero, userAccount);
  const { allowance, mutate: mutateAllowance } = useAllowance(rate.series.target, userAccount);
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const { price } = useZeroPrice({ series: selectedRate.series, direction: SwapDirection.FromTarget });
  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));
  const newZeroBalance = zeroBalance && price && zeroBalance.plus(price.times(amount));

  const underlying = selectedRate.series.underlyingName;
  const { costBasis } = useZeroCostBasis(userAccount, selectedRate.series);
  const { scale } = useScale(selectedRate.series);
  const underlyingAmount = scale && amount?.times(scale);

  const handleMaxClick = () => {
    setAmount(balance);
  };
  const handleSelectRate = (rate: FixedRate) => {
    setSelectedRate(rate);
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
    const adapter = await getContractByAddressAndAbi(selectedRate.series.adapter, "BaseAdapter");

    log.debug(
      "Calling `Periphery.swapTargetForZeros` with:",
      JSON.stringify({
        adapter: adapter.address,
        maturity: selectedRate.series.maturity.unix(),
        amount: bnToEthers(amount, decimals).toString(),
        minAccepted: MIN_ACCEPTED,
      })
    );

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          selectedRate.series.maturity.unix(),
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
        <Flex sx={{ flexDirection: "column", px: 3, py: 3 }}>
          <Flex
            sx={{
              width: "100%",
              justifyContent: "space-between",
            }}
          >
            <div sx={{ flexGrow: 1 }}>
              <Heading as="h4" variant="microHeading" sx={headingStyle}>
                Chosen Token
              </Heading>
              <Flex sx={{ alignItems: "center", mt: 4 }}>
                <TokenIcon
                  token={underlying}
                  protocol={getTickerMetadata(targetName)?.icon}
                  scale={4}
                  sx={{ mr: 3, mt: -1 }}
                />
                <Text sx={{ fontWeight: "bold" }}>{targetName}</Text>
              </Flex>
            </div>
            <div>
              <Heading as="h4" variant="microHeading" sx={headingStyle}>
                Select Term
              </Heading>
              <Menu>
                <MenuButton sx={{ mt: 2, border: "0", p: 0, borderRadius: "medium" }}>
                  <Flex
                    sx={{
                      ...menuItemStyle,
                      cursor: otherRates.length > 0 ? "pointer" : undefined,
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <div>
                      <div>{selectedRate.series.maturity.format("MMM Do YYYY")}</div>
                      <div sx={{ mt: 2, textAlign: "left" }}>{selectedRate.impliedRate.toFormat(3)}% APY</div>
                    </div>
                    <Icon
                      name="chevronDown"
                      sx={{
                        opacity: otherRates.length > 0 ? 1 : 0,
                        ml: 3,
                        transition: "transform 0.2s, opacity 0.2s",
                        '[aria-expanded="true"] &': { transform: "rotate(180deg)" },
                      }}
                    />
                  </Flex>
                </MenuButton>
                <MenuList sx={{ border: "none", pt: 0, mt: -1, position: "relative", zIndex: 2 }}>
                  {otherRates.map((rate) => (
                    <MenuItem
                      key={`${targetName}-${rate.series.maturity.unix()}`}
                      sx={{
                        ...menuItemStyle,
                        ":last-child": {
                          borderBottomLeftRadius: "medium",
                          borderBottomRightRadius: "medium",
                        },
                        ":hover": { bg: "lighterPrimary" },
                        transition: "0.2s ease",
                      }}
                      onSelect={() => handleSelectRate(rate)}
                    >
                      <div>{rate.series.maturity.format("MMM Do YYYY")}</div>
                      <div sx={{ mt: 2, textAlign: "left" }}>{rate.impliedRate.toFormat(3)}% APY</div>
                    </MenuItem>
                  ))}
                </MenuList>
              </Menu>
            </div>
          </Flex>

          <Heading
            as="h4"
            variant="microHeading"
            sx={{
              ...headingStyle,
              mt: 6,
            }}
          >
            You spend
          </Heading>
          <Input
            sx={{ mt: 3, pr: "7rem", pb: 5 }}
            variant="large"
            placeholder="0.0"
            labelRight={targetName}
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

          <div sx={{ py: 4, borderTop: "0.1rem solid", borderBottom: "0.1rem solid", borderColor: "border" }}>
            <Heading as="h4" variant="default" sx={headingStyle}>
              Review Transaction
            </Heading>

            <div>
              <ZeroStat
                title="Zero Balance"
                oldValue={zeroBalance ? `${zeroBalance.toFormat(5)}` : <Skeleton width={40} />}
                newValue={
                  newZeroBalance ? (
                    <Text sx={{ color: newZeroBalance.gt(zeroBalance) ? "green" : undefined }}>
                      {`${newZeroBalance.toFormat(5)} z${targetName}`}
                    </Text>
                  ) : (
                    <Skeleton width={40} />
                  )
                }
              />
              <ZeroStat title="Avg ROI" oldValue="0" newValue="0" />
              <ZeroStat
                title="Yield"
                oldValue={
                  costBasis && zeroBalance ? (
                    `${zeroBalance.minus(costBasis).toFormat(5)}`
                  ) : (
                    <Skeleton width={30} />
                  )
                }
                newValue={
                  costBasis && newZeroBalance ? (
                    `${newZeroBalance
                      .minus(costBasis.plus(underlyingAmount ?? new BigNumber(0)))
                      .toFormat(5)} ${underlying}`
                  ) : (
                    <Skeleton width={30} />
                  )
                }
              />
              <ZeroStat
                title={
                  <WithTooltip
                    content={`The amount of value returned from redeeming ${targetName} Zeros on or after its maturity ${selectedRate.series.maturity.format(
                      "MMM Do, YYYY"
                    )}.`}
                  >
                    Position At Maturity
                  </WithTooltip>
                }
                oldValue={zeroBalance ? `${zeroBalance.toFormat(5)}` : <Skeleton width={40} />}
                newValue={
                  newZeroBalance ? (
                    <Text sx={{ color: newZeroBalance.gt(zeroBalance) ? "green" : undefined }}>
                      {`${newZeroBalance.toFormat(5)} ${underlying}`}
                    </Text>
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
