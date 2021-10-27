/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex } from "theme-ui";
import dayjs from "dayjs";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";

import Icon from "../Icon";
import TokenInput from "../TokenInput";
import useAccountsStore from "@/stores/accounts";
import { useRouter } from "next/router";
import useSWR from "swr";
import { chainApi } from "@/lib/api";
import { getContract } from "@/lib/network";
import { ethers } from "ethers";

const startingMonth = dayjs().get("month") + 1;

type TradeType = "long" | "short";

const feed = "dummyFeed.eth";
const peripheryAddress = "periphery.eth";
const backfill = 1;
const minAccepted = 0.5;

// FIXME: Signature should be (Date): number.
const dateToUint256 = (date: Date): Date => date;

export default function TradeForm(): JSX.Element {
  const [selectedDate, setSelectedDate] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");
  const [amount, setAmount] = React.useState(new BigNumber(0.0));

  const handleDateChange = (idx: number) => setSelectedDate(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleAmountChange = (newAmount: BigNumber) => setAmount(newAmount);

  const {
    // FIXME: How can I get the target from the ticker.
    query: { ticker },
  } = useRouter();
  const userAccount = useAccountsStore((state) => state.currentAccount);

  const { data: allowance } = useSWR(
    userAccount?.address ? `/allowance/${userAccount?.address}` : null,
    async () => {
      const peripheryContract = await getContract("Periphery");
      // FIXME: Its not cDAI. No clue how to get the target from the ticker.
      const allowance = await chainApi.getAllowance(
        "cDAI",
        userAccount?.address ?? "",
        peripheryContract.address
      );

      return allowance;
    }
  );

  console.log("allowance", allowance);
  const userAllowsTxs = allowance?.comparedTo(0) === 1;
  console.log(userAllowsTxs);
  console.log(ticker);
  console.log(userAccount);

  const handleApprove = async () => {
    // FIXME: This should be the target. (I think derived from `ticker`)
    const contract = await getContract(/* ticker */ "cDAI");
    contract.approve(peripheryAddress, ethers.constants.MaxUint256);
  };

  const handleBuyingZeros = async () => {
    // FIXME: This is probably not the correct sintax to get a contract from
    // its address.
    const contract = await getContract(peripheryAddress);
    const date = dateToUint256(
      dayjs()
        .month(startingMonth + selectedDate + 1)
        .date(1)
        .toDate()
    );
    // FIXME: Properly handle conversion to BigNumber.
    contract.swapTargetForZeros(feed, date, amount, backfill, minAccepted);
  };

  const handleBuyingClaims = async () => {
    // FIXME: This is probably not the correct sintax to get a contract from
    const contract = await getContract(peripheryAddress);
    const date = dateToUint256(
      dayjs()
        .month(startingMonth + selectedDate + 1)
        .date(1)
        .toDate()
    );
    // FIXME: Properly handle conversion to BigNumber.
    contract.swapTargetForClaims(feed, date, amount, backfill, minAccepted);
  };

  const buttonDisabled = allowance === undefined;
  const [buttonText, buttonHandler] = userAllowsTxs
    ? [
        tradeType === "long" ? "Buy Claims" : "Buy Zeros",
        tradeType === "long" ? handleBuyingClaims : handleBuyingZeros,
      ]
    : ["Approve", handleApprove];

  const target = ticker;
  const apy = 10;
  const tolerance = "2.00%";
  const formattedDate = dayjs()
    .month(startingMonth + selectedDate + 1)
    .date(1)
    .format("MMM Do");

  return (
    <>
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
          Purchase cDAI Zeros to go short the future implied interest rate. You will be able to profit when
          the implied interest rate drops below{" "}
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
          id="amount-input"
          value={amount}
          onChange={handleAmountChange}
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
          id="amount-input"
          value={amount}
          disabled
          sx={{
            backgroundColor: "transparent",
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
          {target}:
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
            width: "buttonMed",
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
          {buttonText}
        </Button>
      </Flex>
    </>
  );
}
