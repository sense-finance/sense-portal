/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Spinner, Text } from "theme-ui";
import dayjs from "dayjs";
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

const startingMonth = dayjs().get("month") + 1;

type TradeType = "long" | "short";

const backfill = 0;
const minAccepted = 0;

// FIXME: Signature should be (Date): number.
const dateToUint256 = (date: Date): number => Math.ceil(date.getTime() / 1000);

type TradeFormProps = {
  trade?: boolean;
};

export default function TradeForm({ trade }: TradeFormProps): JSX.Element {
  const [isPending, toggleIsPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedDate, setSelectedDate] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");
  const [targetAmount, setTargetAmount] = React.useState(new BigNumber(0));
  const [ytAmount, setYTAmount] = React.useState(new BigNumber(0));

  const { rate } = useRate();

  const target = rate?.ticker ?? "";
  const apy = round(rate?.earn ?? 0, 2);
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  const tolerance = "2.00%";
  const formattedDate = dayjs()
    .month(startingMonth + selectedDate + 1)
    .date(1)
    .format("MMM Do");

  const handleDateChange = (idx: number) => setSelectedDate(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleTargetAmountChange = (newAmount: BigNumber) => setTargetAmount(newAmount);
  const handleYTAmountChange = (newAmount: BigNumber) => setYTAmount(newAmount);

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: targetBalance } = useBalance(target, userAccount?.address);
  console.log(targetBalance);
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
    const feedContract = await getContract(`${target}-AdminFeed`, true);
    const date = dateToUint256(
      dayjs()
        .month(startingMonth + selectedDate + 1)
        .startOf("day")
        .add(1, "hour")
        .date(1)
        .toDate()
    );

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          feedContract.address,
          date,
          targetAmount.toNumber(),
          backfill,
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
    const feedContract = await getContract(`${target}-AdminFeed`, true);
    const date = dateToUint256(
      dayjs()
        .month(startingMonth + selectedDate + 1)
        .startOf("day")
        .add(1, "hour")
        .date(1)
        .toDate()
    );

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          feedContract.address,
          date,
          targetAmount.toNumber(),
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

  const userAllowsTxs = allowance?.gt(0);
  const wantsClaims = trade && tradeType === "long";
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
        <p>
          <Text>Earn a fixed yield</Text>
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
          // This needs some thought.
          // What happens if a user opens the browser on November 30th,
          // stays on for two days and then chooses January 1st?
          const month = startingMonth + i + 1;

          const date = dayjs().month(month).date(1).format("MMM Do");

          return (
            <Button
              onClick={() => handleDateChange(i)}
              key={date}
              sx={{
                color: "text",
                py: 2,
                px: 5,
                fontFamily: "body",
                fontWeight: "body",
                fontSize: 2,
                ...(i === selectedDate
                  ? {
                      backgroundColor: "#D6EBFF",
                    }
                  : {
                      backgroundColor: "transparent",
                      "&:hover": {
                        color: "primary",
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
          Purchase {target} {wantsClaims ? "Claims" : "Zeros"} to go {tradeType} the future implied interest
          rate. You will be able to profit when the implied interest rate drops below{" "}
          <span
            sx={{
              color: "primary",
            }}
          >
            {apy}% APY
          </span>{" "}
          before{" "}
          <span
            sx={{
              color: "primary",
            }}
          >
            {formattedDate}
          </span>
          .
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
          {dayjs()
            .month(startingMonth + selectedDate + 1)
            .date(1)
            .format("MMM Do")}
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
