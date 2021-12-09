/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState, ReactElement } from "react";
import useSWR, { mutate } from "swr";
import Link from "next/link";
import { Box, Flex, Spinner, ThemeUIStyleObject, Text } from "theme-ui";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import Icon from "@/components/Icon";
import Info from "@/components/Info";
import Button from "@/components/Button";
import Input from "@/components/Input";
import useAccountsStore from "@/stores/accounts";
import { getAllowance, getBalance, getImpreciseImpliedRate, getClaimsIssuedPerTarget } from "@/lib/api/chain";
import { getNetwork } from "@/lib/network";
import { useZeroPrice, useClaimPrice, useActiveSeries, SwapDirection } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { useBigNumberInput } from "@/lib/hooks";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { getAdapter, getContract, findAddress, getContractByAddressAndAbi } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("TradeForm.tsx");

export type TradeType = "long" | "short" | "fix";

export function isValidTradeType(action: string): boolean {
  return ["long", "short", "fix"].includes(action);
}

const minAccepted = 0;

const getFormCopy = (
  type: TradeType,
  target: string,
  impliedRate: ReactElement,
  date: ReactElement
): ReactElement => {
  switch (type) {
    case "long":
      return (
        <>
          <Text sx={{ fontWeight: "bold" }}>
            Purchase {target} Claims to go long the future implied interest rate.
          </Text>
          <br />
          You will profit if {target} delivers at least an avg of {impliedRate} until {date}.
          <Text sx={{ fontWeight: "bold", mt: 3, display: "block" }}>This Zap will:</Text>
          <ol sx={{ pl: 3, my: 0, "& li": { my: 2 } }}>
            <li>Deposit {target} into Sense and issue Zeros & Claims</li>
            <li>Sell Zeros for {target} on Sense Space</li>
            <li>Return Claims and any leftover {target}.</li>
          </ol>
        </>
      );
    case "short":
      return (
        <>
          <Text sx={{ fontWeight: "bold" }}>
            Purchase {target} Zeros to go short the future implied interest rate.
          </Text>
          <br />
          You will be able to profit when the implied interest rate drops below {impliedRate} before {date}.
        </>
      );
    case "fix":
      return (
        <>
          Purchase and hold {target} Zeros until {date} to earn a fixed rate of {impliedRate} in DAI.
        </>
      );
  }
};

type TradeRadioItemProps = {
  tradeType: TradeType;
  selected: boolean;
};

function TradeRadioItem({
  tradeType,
  selected,
  children,
}: React.PropsWithChildren<TradeRadioItemProps>): JSX.Element {
  return (
    <RadioGroup.Item
      value={tradeType}
      sx={{
        border: "none",
        cursor: "pointer",
        py: 2,
        px: 4,
        fontFamily: "body",
        fontSize: 1,
        "&:first-letter": {
          textTransform: "capitalize",
        },
        ...(selected
          ? {
              backgroundColor: "lighterRed",
              color: "red",
            }
          : {
              backgroundColor: "transparent",
              color: "text",
            }),
      }}
    >
      {children}
    </RadioGroup.Item>
  );
}

type TradeFormProps = {
  target: string;
  type: TradeType;
  maturity?: number;
  sx?: ThemeUIStyleObject;
};

function NotificationMsg({ message }): JSX.Element {
  return (
    <>
      {message}

      <Link href={`/${getNetwork()}/portfolio`}>
        <a
          sx={{
            color: "primary",
            "&:hover": {
              color: "darkerPrimary",
              cursor: "pointer",
            },
          }}
        >
          View your position
        </a>
      </Link>
    </>
  );
}

export default function TradeForm({ target, maturity, type, ...props }: TradeFormProps): JSX.Element {
  const [isPurchasePending, toggleIsPurchasePending] = useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = useReducer((prevPending) => !prevPending, false);
  const { activeSeries } = useActiveSeries(target);
  const [selectedSeriesIndex, setSelectedSeriesIndex] = useState(0);
  const [tradeType, setTradeType] = useState<TradeType>(type);

  useEffect(() => {
    if (!activeSeries || !maturity) return;
    const seriesIndex = activeSeries.findIndex((s) => s.maturity.unix() === maturity);
    if (seriesIndex !== -1) {
      setSelectedSeriesIndex(seriesIndex);
    }
    // TODO: show some kind of notification if the selected maturity is invalid
  }, [activeSeries, maturity]);

  const [targetAmount, targetAmountStr, onTargetAmountChange, setTargetAmount] = useBigNumberInput(
    new BigNumber(0)
  );
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  // const tolerance = "2.00%";

  const userAccount = useAccountsStore((state) => state.currentAccount);
  // const { balance: targetBalance, decimals: targetDecimals } = useBalance(target, userAccount?.address);

  const { data: targetBalanceData } = useSWR<{
    balance: BigNumber | undefined;
    decimals: BigNumber | undefined;
  }>(userAccount ? `${target}/balance/${userAccount?.address}` : null, async () => {
    // TODO: generalize this to work for all tokens, such as f6-DAI
    if (!userAccount) return { balance: undefined, decimals: undefined };
    const tokenAddress = await findAddress(target, getNetwork());
    const [balance, decimals] = await getBalance(tokenAddress, userAccount.address);
    return { balance, decimals };
  });

  const { balance: targetBalance, decimals: targetDecimals } = targetBalanceData || {};
  const { data: allowance } = useSWR<BigNumber | undefined>(
    userAccount ? `${target}/allowance/${userAccount?.address}` : null,
    async () => {
      // TODO: generalize this to work for all tokens
      if (!userAccount) return;
      const tokenAddress = await findAddress(target, getNetwork());
      const [allowance] = await getAllowance(userAccount.address, tokenAddress);
      return allowance;
    }
  );

  const selectedSeries = activeSeries && activeSeries[selectedSeriesIndex];
  const formattedMaturity = selectedSeries && selectedSeries.maturity.format("MMM Do");

  const wantsClaims = tradeType === "long";
  const { price: zeroPrice } = useZeroPrice({
    series: selectedSeries,
    direction: SwapDirection.FromTarget,
  });

  const { data: claimPrice } = useClaimPrice({
    series: selectedSeries,
    direction: SwapDirection.FromTarget,
  });

  const { price: targetPerZero } = useZeroPrice({
    series: selectedSeries,
    direction: SwapDirection.ToTarget,
  });

  const { data: claimsIssuedPerTarget } = useSWR<BigNumber>(
    selectedSeries
      ? `/series/${selectedSeries?.adapter}/${selectedSeries?.maturity}/claimsIssuedPerTarget`
      : null,
    () => {
      if (!selectedSeries) return new BigNumber(0);
      return getClaimsIssuedPerTarget(selectedSeries);
    }
  );

  const { data: scale } = useSWR(
    selectedSeries ? `/series/${selectedSeries.adapter}/${selectedSeries.maturity.unix()}/scale` : null,
    async () => {
      if (!selectedSeries) return new BigNumber(0);
      const adapter = await getContractByAddressAndAbi(selectedSeries.adapter, "BaseAdapter");
      const scale = await adapter.callStatic.scale();

      return ethersToBn(scale, SENSE_FIXED_PRECISION);
    }
  );

  const price = wantsClaims ? claimPrice : zeroPrice;
  const yieldTokenAmount = wantsClaims
    ? claimsIssuedPerTarget?.times(targetAmount)
    : price?.times(targetAmount);
  const formattedYTAmount =
    yieldTokenAmount && !yieldTokenAmount.isZero() ? yieldTokenAmount.toString() : "0.0";
  const targetRefunded = yieldTokenAmount && targetPerZero?.times(yieldTokenAmount);

  const handleDateChange = setSelectedSeriesIndex;
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleMaxClick = () => setTargetAmount(targetBalance);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();
    const targetAddress = await findAddress(target, getNetwork());
    const targetContract = await getContractByAddressAndAbi(targetAddress, "Token", true);
    const peripheryContract = await getContract("Periphery", true);
    track(
      () => targetContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      <NotificationMsg message={`Authorize Sense to spend ${target}.`} />,
      `Unable to authorize Sense to spend ${target}.`,
      {
        mined: () => mutate(`${target}/allowance/${userAccount?.address}`),
        error: (error) => log.error(`Error on the approve tx: ${JSON.stringify(error)}`),
        finally: toggleIsApprovalPending,
      }
    );
  };

  const handleBuyingZeros = async () => {
    if (!selectedSeries) {
      const errorMsg = "Cannot buy zeros: no selected series";
      log.error(errorMsg);
      return;
    }
    toggleIsPurchasePending();

    const peripheryContract = await getContract("Periphery", true);
    const adapter = await getAdapter(target);

    log.debug(
      "Calling `Periphery.swapTargetForZeros` with:",
      JSON.stringify({
        adapter: adapter.address,
        maturity: selectedSeries.maturity.unix(),
        amount: bnToEthers(targetAmount, targetDecimals).toString(),
        minAccepted,
      })
    );

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          selectedSeries.maturity.unix(),
          bnToEthers(targetAmount, targetDecimals),
          minAccepted
        ),
      <NotificationMsg message={`Swap ${targetAmount} ${target} for zeros.`} />,
      `Sense was unable to swap ${targetAmount} ${target} for zeros.`,
      {
        mined: () => mutate(`${target}/series/positions`),
        error: (error) => log.error(`Error on buy zero tx: ${JSON.stringify(error)}`),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const handleBuyingClaims = async () => {
    if (!selectedSeries) {
      const errorMsg = "Cannot buy claims: no selected series";
      log.error(errorMsg);
      return;
    }
    toggleIsPurchasePending();

    const peripheryContract = await getContract("Periphery", true);
    const adapter = await getAdapter(target);

    log.debug(
      "Calling `Periphery.swapTargetForClaims` with:",
      JSON.stringify({
        adapter: adapter.address,
        maturity: selectedSeries.maturity.unix(),
        amount: bnToEthers(targetAmount, targetDecimals).toString(),
      })
    );

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          adapter.address,
          selectedSeries.maturity.unix(),
          bnToEthers(targetAmount, targetDecimals)
        ),
      <NotificationMsg message={`Swap ${targetAmount} ${target} for claims.`} />,
      `Sense was unable to swap ${targetAmount} ${target} for claims.`,
      {
        mined: () => mutate(`${target}/series/positions`),
        error: (error) => log.error(`Error on buy claim tx: ${JSON.stringify(error)}`),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const date = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {formattedMaturity ? formattedMaturity : <Skeleton width={30} />}
    </span>
  );

  const impliedRate =
    scale &&
    zeroPrice &&
    selectedSeries &&
    selectedSeries.maturity &&
    getImpreciseImpliedRate(zeroPrice.times(scale), new BigNumber(1), selectedSeries.maturity);
  const impliedRateElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {impliedRate === undefined ? <Skeleton width={30} /> : impliedRate.toFormat(2)}%
    </span>
  );

  const formCopy = getFormCopy(tradeType, target, impliedRateElement, date);

  const isWalletConnected = !!userAccount;

  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    targetBalance && !targetAmount.isZero() && targetBalance.isGreaterThanOrEqualTo(targetAmount);
  const canBuy = isWalletConnected && !showApprovalButton && enoughBalance && !isPurchasePending;

  const approveButtonText = isApprovalPending ? "Pending..." : `Approve Sense to spend your ${target}`;

  const buyButtonDisabled = !canBuy;
  const buyButtonHandler = wantsClaims ? handleBuyingClaims : handleBuyingZeros;

  const defaultBuyButtonText = `Buy ${wantsClaims ? "Claims" : "Zeros"} with ${target}`;
  const balanceAwareBuyButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultBuyButtonText;

  const zeroAmountButtonText = targetAmount.isZero()
    ? `Select a ${target} amount`
    : balanceAwareBuyButtonText;

  const buyButtonText = !isWalletConnected
    ? `Connect your wallet to buy ${wantsClaims ? "Claims" : "Zeros"}`
    : zeroAmountButtonText;

  return (
    <Box sx={{ width: "100%" }} {...props}>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="Trade Type"
        sx={{
          width: "fit-content",
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          display: "flex",
          backgroundColor: "transparent",
          overflow: "hidden",
        }}
      >
        <TradeRadioItem tradeType="long" selected={tradeType === "long"}>
          Long
        </TradeRadioItem>
        <TradeRadioItem tradeType="short" selected={tradeType === "short"}>
          Short
        </TradeRadioItem>
        <TradeRadioItem tradeType="fix" selected={tradeType === "fix"}>
          Fix Rate
        </TradeRadioItem>
      </RadioGroup.Root>
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          mt: 5,
          justifyContent: "space-between",
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            flex: "none",
            fontSize: 1,
            py: 2,
            px: 3,
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2 }}>Maturity</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const series = activeSeries && activeSeries[i];
          const disabled = series === undefined;
          const date = disabled ? "-" : series.maturity.format("MMM Do");

          return (
            <Button
              onClick={() => handleDateChange(i)}
              disabled={disabled}
              key={i}
              sx={{
                color: "text",
                flex: "1",
                py: 2,
                px: 3,
                border: "0",
                borderRadius: 0,
                fontSize: 1,
                ...(i === selectedSeriesIndex
                  ? {
                      backgroundColor: "#D6EBFF",
                      "&:hover": {
                        backgroundColor: "#D6EBFF",
                      },
                    }
                  : {
                      backgroundColor: "transparent",
                      "&:disabled": {
                        border: 0,
                      },
                      "&:hover":
                        series !== undefined
                          ? {
                              bg: "unset",
                              color: "primary",
                            }
                          : {
                              cursor: "default",
                            },
                    }),
              }}
            >
              {!activeSeries ? <Skeleton width={60} /> : date}
            </Button>
          );
        })}
      </Flex>
      <Info
        sx={{
          mt: 5,
          fontSize: 1,
        }}
      >
        {formCopy}
      </Info>
      <Input
        sx={{ mt: 5, pr: "9rem", pb: 5 }}
        variant="large"
        placeholder="0.0"
        labelRight={target || <Skeleton width={30} />}
        after={
          targetBalance ? (
            <div>
              Balance: {targetBalance.toFixed()}{" "}
              <Button variant="link" onClick={handleMaxClick}>
                MAX
              </Button>
            </div>
          ) : (
            "Connect your wallet."
          )
        }
        value={targetAmountStr}
        onChange={onTargetAmountChange}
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
          {price ? (
            `1 ${target} = ${price.toFixed()} ${target} ${wantsClaims ? "claims" : "zeros"}`
          ) : (
            <Skeleton width={60} />
          )}
        </span>
      </Flex>
      <Input
        id="token-input"
        variant="large"
        value={formattedYTAmount}
        readOnly
        sx={{
          pr: "24rem",
          backgroundColor: "transparent",
        }}
        labelRight={
          <>
            {target ? `${wantsClaims ? "c" : "z"}${target}` : <Skeleton width={30} />}:
            {formattedMaturity ? formattedMaturity : <Skeleton width={60} />}
          </>
        }
      />
      {wantsClaims ? (
        <Box sx={{ mt: 1, textAlign: "right" }}>
          <Text sx={{ fontSize: 1, color: "gray" }}>
            and ~{targetRefunded ? targetRefunded.toFormat(2) : <Skeleton width={60} />} {target}
          </Text>
        </Box>
      ) : null}
      {/* <Flex
            sx={{
            py: 2,
            px: 4,
            border: "0.1rem solid",
            borderColor: "border",
            borderRadius: "small",
            mt: 5,
            backgroundColor: "transparent",
            justifyContent: "space-between",
            }}
            >
            <span>Slipagge Tolerance</span>
            <span>{tolerance}</span>
            </Flex> */}
      <Box>
        <Button
          variant="primaryLarge"
          onClick={buyButtonHandler}
          disabled={buyButtonDisabled}
          sx={{
            mt: 5,
          }}
        >
          {isPurchasePending ? (
            <div>
              Pending... <Spinner size={16} />
            </div>
          ) : (
            buyButtonText
          )}
        </Button>
        {showApprovalButton && (
          <Button
            variant="primaryLarge"
            loading={isApprovalPending}
            onClick={handleApprove}
            sx={{
              mt: 3,
            }}
          >
            {approveButtonText}
          </Button>
        )}
      </Box>
    </Box>
  );
}
