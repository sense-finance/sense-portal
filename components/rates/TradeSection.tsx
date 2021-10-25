/** @jsxImportSource theme-ui */
import * as React from "react";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@reach/tabs";
import { Box, Button, Flex } from "theme-ui";
import dayjs from "dayjs";
import BigNumber from "bignumber.js";

import Icon from "../Icon";
import TokenInput from "../TokenInput";

const startingMonth = dayjs().get("month") + 1;

function TradeForm(): JSX.Element {
  const [selectedDate, setSelectedDate] = React.useState(0);
  const [amount, setAmount] = React.useState(new BigNumber(0.0));

  const handleDateChange = (idx: number) => setSelectedDate(idx);
  const handleAmountChange = (newAmount: BigNumber) => setAmount(newAmount);

  const target = "cDAI";
  const apy = 10;
  const tolerance = "2.00%";
  const formattedDate = dayjs()
    .month(startingMonth + selectedDate + 1)
    .date(1)
    .format("MMM Do");

  return (
    <>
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
            pl: 3,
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
            pr: "1.6rem",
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
            pl: 3,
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
            pr: "1.6rem",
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
          }}
        >
          Approve
        </Button>
      </Flex>
    </>
  );
}

function Panel(): JSX.Element {
  const [tabIndex, setTabIndex] = React.useState(0);

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <Tabs index={tabIndex} onChange={handleTabsChange}>
      <TabList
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
        <Tab
          sx={{
            border: "none",
            py: 2,
            px: 4,
            fontFamily: "body",
            fontSize: 2,
            ...(tabIndex === 0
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
        </Tab>
        <Tab
          sx={{
            border: "none",
            py: 2,
            px: 4,
            fontFamily: "body",
            fontSize: 2,
            ...(tabIndex === 1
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
        </Tab>
      </TabList>

      <TabPanels>
        <TabPanel>
          <TradeForm />
        </TabPanel>
        <TabPanel>
          <TradeForm />
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}

export default function TradeSection(): JSX.Element {
  const [tabIndex, setTabIndex] = React.useState(0);

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <Tabs index={tabIndex} onChange={handleTabsChange}>
      <TabList
        sx={{
          display: "flex",
          backgroundColor: "transparent",
          borderBottom: "0.1rem solid #9C9FA8",
        }}
      >
        <Tab
          sx={{
            width: "5.2rem",
            height: "3rem",
            pl: 0,
            fontSize: 2,
            ...(tabIndex === 0
              ? {
                  color: "primary",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "primary",
                }
              : {
                  color: "text",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "border",
                  "&:hover": {
                    color: "primary",
                  },
                }),
          }}
        >
          Trade
        </Tab>
        <Tab
          sx={{
            width: "5.2rem",
            height: "3rem",
            px: 0,
            fontSize: 2,
            ...(tabIndex === 1
              ? {
                  color: "primary",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "primary",
                }
              : {
                  color: "text",
                  borderBottom: "0.3rem solid",
                  borderBottomColor: "border",
                  "&:hover": {
                    color: "primary",
                  },
                }),
          }}
        >
          Fix
        </Tab>
      </TabList>

      <TabPanels>
        <TabPanel>
          <Panel />
        </TabPanel>
        <TabPanel>
          <Panel />
        </TabPanel>
      </TabPanels>
    </Tabs>
  );
}
