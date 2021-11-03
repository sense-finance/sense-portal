/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Spinner, Text } from "theme-ui";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";

import Icon from "../Icon";
import TokenInput from "../TokenInput";
import useAccountsStore from "@/stores/accounts";
import useSWR from "swr";
import { chainApi } from "@/lib/api";
import { getContract } from "@/lib/network";
import { ethers } from "ethers";
import { useBalance, useRate } from "@/lib/hooks";
import round from "lodash/round";
import useTransactionsStore from "@/stores/transactions";
import { SeriesInitialized } from "@/types/series";
import Skeleton from "react-loading-skeleton";
import { getAdapter } from "@/lib/chaindata/utils";
import invariant from "tiny-invariant";

type TradeType = "long" | "short";

const minAccepted = 0;

// Decode a utc number as a unix timestamp to a formatted date.
const decodeDate = (date: number): string => dayjs.unix(date).format("MMM Do");

// Get a formatted date from a series.
const getMaturity = (series: SeriesInitialized): number => series.maturity.toNumber();

type TradeFormProps = {
  trade?: boolean;
};

// Function to get the maturity of a `SeriesInitialized`.

export default function TradeForm({ trade }: TradeFormProps): JSX.Element {
  const [isPending, toggleIsPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedSeries, setSelectedSeries] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");
  const [targetAmount, setTargetAmount] = React.useState(new BigNumber(0));
  const [ytAmount, setYTAmount] = React.useState(new BigNumber(0));

  // FIXME: This should be put in the cache.
  // I need to figure out how this is done with useSWR.
  // Also, we have to take into account if a series hasn't been initialized
  // yet, so we don't mistakenly allow swapping to an uninitialized series.
  const [activeSeries, setActiveSeries] = React.useState<SeriesInitialized[]>([]);

  const { rate } = useRate();

  const target = rate?.ticker ?? "";
  const apy = round(rate?.earn ?? 0, 2);
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  const tolerance = "2.00%";

  const isFetchingSeries = activeSeries.length === 0;
  const series = activeSeries[selectedSeries];
  const formattedDate = isFetchingSeries ? null : decodeDate(getMaturity(series));

  React.useEffect(() => {
    const fetchSeries = async () => {
      const targetContract = await getContract(target);
      const series = await chainApi.getSeries(targetContract.address);
      setActiveSeries(series);
    };

    if (target !== "") {
      fetchSeries();
    }
  }, [target]);

  const wantsClaims = trade && tradeType === "long";
  const { data, error } = useSWR<BigNumber>(
    target === "" || isFetchingSeries
      ? null
      : `${target}/to/${wantsClaims ? "claims" : "zeros"}/ending/${getMaturity(series)}`,
    () => chainApi.getSwapRate(series, target, "zero"),
    { refreshInterval: 10000 }
  );
  // console.log(data);

  const handleDateChange = (idx: number) => setSelectedSeries(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleTargetAmountChange = (newAmount: BigNumber) => setTargetAmount(newAmount);
  const handleYTAmountChange = (newAmount: BigNumber) => setYTAmount(newAmount);

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: targetBalance } = useBalance(target, userAccount?.address);
  const track = useTransactionsStore((state) => state.track);

  const { data: allowance } = useSWR(
    userAccount?.address ? `/allowance/${userAccount?.address}` : null,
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

  const handleApprove = async () => {
    const targetContract = await getContract(target, true);
    const peripheryContract = await getContract("Periphery", true);
    track(
      () => targetContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${target}.`,
      {
        pending: toggleIsPending,
        mined: toggleIsPending,
        error: (error) => console.log(error),
      }
    );
  };

  const handleBuyingZeros = async () => {
    const peripheryContract = await getContract("Periphery", true);
    const date = new BigNumber(getMaturity(series));

    const adapter = await getAdapter(target);

    // Handle not finding an Adapter for `target`.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          date.toString(),
          ethers.utils.parseEther("0.1"),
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

    // Handle not finding an Adapter for `target`.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          adapter.address,
          date.toString(),
          ethers.utils.parseEther("0.1"),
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
      {apy}% APY
    </span>
  );

  const formCopy = trade ? (
    tradeType === "long" ? (
      <>
        Purchase {target} Claims to go long the future implied interest rate. You will profit if {target}{" "}
        delivers at least an avg of {apyElement}% APY until {date}.
      </>
    ) : (
      <>
        Purchase {target} Zeros to go short the future implied interest rate. You will be able to profit when
        the implied interest rate drops below {apyElement}% APY before {date}.
      </>
    )
  ) : (
    <>
      Purchase and hold {target} Zeros until {date} to earn a fixed rate of {apyElement}% APY in DAI.
    </>
  );

  const userAllowsTxs = allowance?.gt(0);
  const [buttonText, buttonHandler] = userAllowsTxs
    ? [wantsClaims ? "Buy Claims" : "Buy Zeros", wantsClaims ? handleBuyingClaims : handleBuyingZeros]
    : ["Approve", handleApprove];
  const buttonDisabled =
    allowance === undefined || isPending || new BigNumber(targetBalance ?? 0) < targetAmount;

  return (
    <>
      {trade ? (
        <RadioGroup.Root
          value={tradeType}
          onValueChange={handleTradeTypeChange}
          defaultValue="long"
          aria-label="Trade type"
          sx={{
            width: "fit-content",
            border: "0.1rem solid",
            borderColor: "#9c9fa8",
            borderRadius: "small",
            mt: 5,
            display: "flex",
            backgroundColor: "transparent",
            overflow: "hidden",
          }}
        >
          <RadioGroup.Item
            value="long"
            sx={{
              border: "none",
              cursor: "pointer",
              py: 2,
              px: 4,
              fontFamily: "body",
              fontSize: 2,
              ...(tradeType === "long"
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
            Long
          </RadioGroup.Item>
          <RadioGroup.Item
            value="short"
            sx={{
              border: "none",
              cursor: "pointer",
              py: 2,
              px: 4,
              fontFamily: "body",
              fontSize: 2,
              ...(tradeType === "short"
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
            Short
          </RadioGroup.Item>
        </RadioGroup.Root>
      ) : (
        <p sx={{ display: "inline-flex", alignItems: "center", mt: 5, mb: 0, height: "4.2rem" }}>
          <Text sx={{ fontSize: 4, fontWeight: "semiBold", fontFamily: "heading" }}>Earn a fixed yield</Text>
        </p>
      )}
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "#9c9fa8",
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
          <span sx={{ pl: 2 }}>Pick</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const series = activeSeries[i];
          const placeholderMaturity = dayjs
            .utc()
            .month(dayjs().month() + i + 2)
            .startOf("month")
            .format("MMM Do");

          const disabled = isFetchingSeries || series === undefined;
          const date = disabled ? placeholderMaturity : decodeDate(getMaturity(series));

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
          borderColor: "#9c9fa8",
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
          value={targetAmount}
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
            borderColor: "#9c9fa8",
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
        <TokenInput
          id="token-input"
          value={ytAmount}
          onChange={handleYTAmountChange}
          sx={{
            backgroundColor: "white",
            pl: 4,
            pr: "9rem",
            py: 3,
            fontFamily: "body",
            color: "#B2B4BF",
            fontSize: 3,
            border: "0.1rem solid",
            borderColor: "#9c9fa8",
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
      <Flex
        sx={{
          py: 2,
          px: 4,
          border: "0.1rem solid",
          borderColor: "#9c9fa8",
          borderRadius: "small",
          mt: 5,
          backgroundColor: "transparent",
          justifyContent: "space-between",
        }}
      >
        <span>Slipagge Tolerance</span>
        <span>{tolerance}</span>
      </Flex>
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
