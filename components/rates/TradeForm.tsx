/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Spinner, Input } from "theme-ui";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";
import invariant from "tiny-invariant";
import Skeleton from "react-loading-skeleton";
import round from "lodash/round";
import useSWR, { mutate } from "swr";
import { ethers } from "ethers";

import Icon from "../Icon";
import TokenInput from "../TokenInput";
import useAccountsStore from "@/stores/accounts";
import { chainApi } from "@/lib/api";
import { getContract } from "@/lib/network";
import { useBalance, useRate, useActiveSeries } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";

type TradeType = "long" | "short" | "fix";

const minAccepted = 0;

const getFormCopy = (
  type: TradeType,
  target: string,
  apyElement: React.ReactElement,
  date: React.ReactElement
): React.ReactElement => {
  switch (type) {
    case "long":
      return (
        <>
          Purchase {target} Claims to go long the future implied interest rate. You will profit if {target}{" "}
          delivers at least an avg of {apyElement} APY until {date}.
        </>
      );
    case "short":
      return (
        <>
          Purchase {target} Zeros to go short the future implied interest rate. You will be able to profit
          when the implied interest rate drops below {apyElement} APY before {date}.
        </>
      );
    case "fix":
      return (
        <>
          Purchase and hold {target} Zeros until {date} to earn a fixed rate of {apyElement} APY in DAI.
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
        fontSize: 2,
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

// Decode a utc number as a unix timestamp to a formatted date.
const formatDate = (date: number): string => dayjs.unix(date).format("MMM Do");

const getMaturity = (series: SeriesInitialized): number => series?.maturity.toNumber() ?? dayjs().unix();

const TEN_SECONDS_IN_MS = 10 * 1000;

export default function TradeForm(): JSX.Element {
  const [isPending, toggleIsPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedSeries, setSelectedSeries] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");
  const [targetAmount, setTargetAmount] = React.useState(new BigNumber(0));

  const { rate } = useRate();

  const target = rate?.ticker ?? "";
  const apy = round(rate?.earn ?? 0, 2);
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  // const tolerance = "2.00%";

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: targetBalance, decimals: targetDecimals } = useBalance(target, userAccount?.address);
  const normalizedDecimals = ethers.BigNumber.from(10).pow(targetDecimals ?? 18);
  const normalizedTargetAmount = targetAmount.times(new BigNumber(normalizedDecimals.toString()));

  const { activeSeries, isPending: isFetchingSeries } = useActiveSeries(target);
  const series = activeSeries[selectedSeries];
  const formattedDate = isFetchingSeries ? null : formatDate(getMaturity(series));

  const wantsClaims = tradeType === "long";
  const { data: swapRate } = useSWR<BigNumber>(
    target === "" || isFetchingSeries
      ? null
      : `${target}/to/${wantsClaims ? "claims" : "zeros"}/ending/${getMaturity(series)}`,
    () => chainApi.getSwapRate(series, target, "zero"),
    { refreshInterval: TEN_SECONDS_IN_MS }
  );

  const ytAmount =
    swapRate !== undefined ? ethers.utils.formatEther(swapRate.times(targetAmount).toString()) : "0.0";

  const handleDateChange = (idx: number) => setSelectedSeries(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleTargetAmountChange = (newAmount: BigNumber) => setTargetAmount(newAmount);

  const { data: allowance } = useSWR(
    target !== "" && userAccount?.address ? `${target}/allowance/${userAccount?.address}` : null,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const allowance = await chainApi.getAllowance(
        target,
        userAccount?.address ?? "",
        peripheryContract.address
      );

      return allowance;
    }
  );

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    const targetContract = await getContract(target, true);
    const peripheryContract = await getContract("Periphery", true);
    track(
      () => targetContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${target}.`,
      {
        pending: toggleIsPending,
        mined: () => {
          mutate(`${target}/allowance/${userAccount?.address}`);
          toggleIsPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const handleBuyingZeros = async () => {
    const peripheryContract = await getContract("Periphery", true);
    const date = new BigNumber(getMaturity(series));

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          date.toString(),
          ethers.BigNumber.from(normalizedTargetAmount.toString()),
          minAccepted
        ),
      `Swap ${targetAmount} ${target} for Zeros.`,
      {
        pending: toggleIsPending,
        mined: toggleIsPending,
        error: (error) => console.log(error),
      }
    );
  };

  const handleBuyingClaims = async () => {
    const peripheryContract = await getContract("Periphery", true);
    const date = new BigNumber(getMaturity(series));

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          adapter.address,
          date.toString(),
          ethers.BigNumber.from(normalizedTargetAmount.toString()),
          minAccepted
        ),
      `Swap ${targetAmount} ${target} for Claims.`,
      {
        pending: toggleIsPending,
        mined: toggleIsPending,
        error: (error) => console.log(error),
      }
    );
  };

  const date = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {formattedDate === null ? <Skeleton width={60} /> : formattedDate}
    </span>
  );

  const apyElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {apy}%
    </span>
  );

  const formCopy = getFormCopy(tradeType, target, apyElement, date);

  const userAllowsTxs = allowance?.gt(0);
  const [buttonText, buttonHandler] = userAllowsTxs
    ? [wantsClaims ? "Buy Claims" : "Buy Zeros", wantsClaims ? handleBuyingClaims : handleBuyingZeros]
    : ["Approve", handleApprove];

  const notEnoughBalance = new BigNumber(targetBalance?.toString() ?? 0).isLessThan(normalizedTargetAmount);

  const buttonDisabled = allowance === undefined || isPending || (notEnoughBalance && userAllowsTxs);

  return (
    <>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="Trade Type"
        sx={{
          width: "fit-content",
          border: "0.1rem solid",
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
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
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
          backgroundColor: "transparent",
          justifyContent: "space-between",
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            fontSize: 2,
            py: 2,
            px: 4,
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2 }}>Maturity</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const series = activeSeries[i];
          const placeholderMaturity = dayjs
            .utc()
            .month(dayjs().month() + i + 2)
            .startOf("month")
            .format("MMM Do");

          const disabled = isFetchingSeries || series === undefined;
          const date = disabled ? placeholderMaturity : formatDate(getMaturity(series));

          return (
            <Button
              onClick={() => handleDateChange(i)}
              disabled={disabled}
              key={date}
              sx={{
                color: "text",
                py: 2,
                px: 5,
                fontFamily: "body",
                fontWeight: "body",
                fontSize: 2,
                "&:disabled": {
                  color: "#B2B4BF",
                  backgroundColor: "transparent",
                  "&:hover": {},
                },
                ...(i === selectedSeries
                  ? {
                      backgroundColor: "#D6EBFF",
                    }
                  : {
                      backgroundColor: "transparent",
                      "&:hover":
                        series !== undefined
                          ? {
                              color: "primary",
                            }
                          : {
                              cursor: "default",
                            },
                    }),
              }}
            >
              {date}
            </Button>
          );
        })}
      </Flex>
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
          backgroundColor: "transparent",
          justifyContent: "space-between",
        }}
      >
        <p
          sx={{
            m: 0,
            py: 2,
            px: 4,
          }}
        >
          {formCopy}
        </p>
      </Flex>
      <Box sx={{ mt: 5, position: "relative", width: "100%" }}>
        <TokenInput
          id="target-input"
          value={targetAmount.isZero() ? undefined : targetAmount}
          onChange={handleTargetAmountChange}
          sx={{
            backgroundColor: "white",
            pl: 4,
            pr: "9rem",
            py: 3,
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
            backgroundColor: "transparent",
            position: "absolute",
            display: "inline-flex",
            alignItems: "center",
            right: 0,
            top: 0,
            bottom: 0,
            pr: 4,
            fontFamily: "body",
            fontSize: 3,
          }}
        >
          {target}
        </span>
      </Box>
      <Box sx={{ mt: 5, position: "relative", width: "100%" }}>
        <Input
          id="token-input"
          value={ytAmount}
          readOnly
          sx={{
            backgroundColor: "transparent",
            pl: 4,
            pr: "9rem",
            py: 3,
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
            backgroundColor: "transparent",
            position: "absolute",
            display: "inline-flex",
            alignItems: "center",
            right: 0,
            top: 0,
            bottom: 0,
            pr: 4,
            fontFamily: "body",
            fontSize: 3,
          }}
        >
          {`${target} ${wantsClaims ? "Claims" : "Zeros"}`}:
          {formattedDate === null ? <Skeleton width={60} /> : formattedDate}
        </span>
      </Box>
      {/* <Flex
            sx={{
            py: 2,
            px: 4,
            border: "0.1rem solid",
            borderColor: "borderGray",
            borderRadius: "small",
            mt: 5,
            backgroundColor: "transparent",
            justifyContent: "space-between",
            }}
            >
            <span>Slipagge Tolerance</span>
            <span>{tolerance}</span>
            </Flex> */}
      <Flex
        sx={{
          justifyContent: "center",
        }}
      >
        <Button
          onClick={buttonHandler}
          disabled={buttonDisabled}
          sx={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: isPending ? "space-between" : "center",
            // width: "buttonMed",
            mt: 5,
            backgroundColor: "primary",
            py: 2,
            px: 3,
            fontFamily: "body",
            fontWeight: "body",
            fontSize: 1,
            lineHeight: "2rem",
            borderRadius: "small",
            color: "white",
            "&:hover": { backgroundColor: "darkerPrimary" },
            "&:disabled": {
              backgroundColor: "transparent",
              border: (theme) => `2px solid ${theme?.colors?.gray}`,
              color: "gray",
              cursor: "default",
            },
          }}
        >
          {isPending ? "Pending..." : buttonText}
          {isPending && <Spinner size={16} />}
        </Button>
      </Flex>
    </>
  );
}
