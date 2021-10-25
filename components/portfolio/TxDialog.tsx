/** @jsxImportSource theme-ui */
import * as React from "react";
import { Button, Flex, Text, Link, Heading, Box, Label } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@reach/tabs";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";
import useSWR from "swr";

import { fadeIn, slideUp } from "@/lib/keyframes";
import Symbol from "./Symbol";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "../Icon";
import TokenInput from "../TokenInput";
import { Position } from "@/types/token";
import useAccountsStore from "@/stores/accounts";
import { chainApi } from "@/lib/api";

function useBalance(token: string, user?: string): BalanceRequestResult {
  const { data, error } = useSWR(user ? `${token}/balance/${user}` : null, () =>
    chainApi.getBalance(token, user)
  );

  return {
    balance: data,
    isPending: !error && !data,
    isError: error,
  };
}

type DialogTabProps = {
  children: React.ReactChild;
  position: Position;
};

function DialogTab({ children, position }: DialogTabProps): JSX.Element {
  const [amount, setAmount] = React.useState(new BigNumber(0.0));

  const account = useAccountsStore((state) => state.currentAccount);
  const { balance } = useBalance(position.target.name, account?.address);

  console.log(balance, account, position.target.name);

  // TODO: Properly read the TokenInput component and see if it handles all
  // edge cases.
  // Update: It behaves weirdly so we should revisit this component in the near
  // future.
  const handleAmountChange = (newAmount: BigNumber) => setAmount(newAmount);

  return (
    <Flex
      sx={{
        flexDirection: "column",
        alignItems: "center",
        pt: 5,
        px: 6,
      }}
    >
      <Symbol symbol="cDai" underlying="dai" protocol="comp" scale={10} />
      <Heading as="h4" variant="microHeading" sx={{ fontSize: 4, mt: 3 }}>
        cDAI
      </Heading>
      <Text sx={{ textAlign: "center", mt: 1, fontSize: 3 }}>
        Lorem Ipsum is simply dummy text of the printing and typesetting industry.
      </Text>

      <Label
        htmlFor="amount-input"
        sx={{
          mt: 4,
          p: 0,
          fontFamily: "heading",
          fontWeight: "body",
        }}
      >
        Wallet Balance: {balance}
      </Label>
      <Box sx={{ position: "relative", width: "100%" }}>
        <TokenInput
          id="amount-input"
          value={amount}
          onChange={handleAmountChange}
          sx={{
            variant: "noStyle",
            pl: "1.4rem",
            pr: "9rem",
            py: "1.6rem",
            lineHeight: "4rem",
            fontFamily: "body",
            fontSize: 5,
            border: "0.2rem solid",
            borderColor: "border",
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
            pr: "1.6rem",
            fontFamily: "body",
            fontSize: 5,
          }}
        >
          USD
        </span>
      </Box>
      {children}
      <Text sx={{ display: "inline-flex", alignItems: "center", fontWeight: 3, mt: 5 }}>
        Contract:
        <Link
          href={getEtherscanLink(getNetwork(), "0xAB10A063F", "address")}
          target="_blank"
          sx={{
            whiteSpace: "nowrap",
            display: "flex",
            flexDirection: "row",
            justifyContent: "center",
            alignItems: "center",
            color: "primary",
            pl: 2,
            flex: 1,
            textDecoration: "none",
            "&:hover": {
              color: "darkerPrimary",
              backgroundColor: "backgrwhiteound",
            },
          }}
        >
          0xAB10A063F
          <Icon name="arrowTopRight" size="1.4rem" sx={{ ml: 1 }} />
        </Link>
      </Text>
    </Flex>
  );
}

type BalanceRequestResult = {
  balance: string | undefined;
  isPending: boolean;
  isError: boolean;
};

type TxDialogProps = {
  isOpen: boolean;
  onDismiss: () => void;
  position: Position;
};

function TxDialog({ isOpen, onDismiss, position }: TxDialogProps): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const [tabIndex, setTabIndex] = React.useState(0);

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label={tabIndex === 0 ? "Deposit form" : "Withdraw form"}
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "59.6rem" }),
          p: 0,
          pb: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
          <Tabs index={tabIndex} onChange={handleTabsChange}>
            <TabList sx={{ display: "flex", backgroundColor: "#F5FAFF" }}>
              <Tab
                sx={{
                  flex: 1,
                  border: "none",
                  height: "9rem",
                  fontSize: 3,
                  ...(tabIndex === 0
                    ? {
                        backgroundColor: "background",
                        color: "primary",
                      }
                    : {
                        backgroundColor: "transparent",
                        color: "text",
                        "&:hover": {
                          color: "primary",
                        },
                      }),
                }}
              >
                DEPOSIT
              </Tab>
              <Tab
                sx={{
                  flex: 1,
                  border: "none",
                  height: "9rem",
                  fontSize: 3,
                  ...(tabIndex === 1
                    ? {
                        backgroundColor: "background",
                        color: "primary",
                      }
                    : {
                        backgroundColor: "transparent",
                        color: "text",
                        "&:hover": {
                          color: "primary",
                        },
                      }),
                }}
              >
                WITHDRAW
              </Tab>
            </TabList>

            <TabPanels>
              <TabPanel>
                <DialogTab position={position}>
                  <Button
                    sx={{
                      width: 7,
                      mt: 5,
                      backgroundColor: "primary",
                      py: 3,
                      px: 3,
                      fontFamily: "body",
                      fontSize: 1,
                      lineHeight: "2rem",
                      borderRadius: "round",
                      color: "white",
                      "&:hover": { backgroundColor: "darkerPrimary" },
                    }}
                  >
                    Approve
                  </Button>
                </DialogTab>
              </TabPanel>
              <TabPanel>
                <DialogTab position={position}>
                  <Button
                    sx={{
                      width: 7,
                      mt: 5,
                      backgroundColor: "primary",
                      py: 3,
                      px: 3,
                      fontFamily: "body",
                      fontSize: 1,
                      lineHeight: "2rem",
                      borderRadius: "round",
                      color: "white",
                      "&:hover": { backgroundColor: "darkerPrimary" },
                    }}
                  >
                    Approve
                  </Button>
                </DialogTab>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}

export default TxDialog;
