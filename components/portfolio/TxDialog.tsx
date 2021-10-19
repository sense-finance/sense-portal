/** @jsxImportSource theme-ui */
import * as React from "react";
import { Button, Flex, Text, Link, Heading, Box } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@reach/tabs";
import { useBreakpointIndex } from "@theme-ui/match-media";
import BigNumber from "bignumber.js";

import { fadeIn, slideUp } from "@/lib/keyframes";
import Symbol from "./Symbol";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "../Icon";
import TokenInput from "../TokenInput";

type TxDialogProps = {
  isOpen: boolean;
  onDismiss: () => void;
};

function TxDialog({ isOpen, onDismiss }: TxDialogProps): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const [tabIndex, setTabIndex] = React.useState(0);
  const [amount, setAmount] = React.useState(new BigNumber(0.0));

  const handleTabsChange = (index: number) => setTabIndex(index);
  // TODO: Properly read the TokenInput component and see if it handles all
  // edge cases.
  const handleAmountChange = (newAmount: BigNumber) => setAmount(newAmount);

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
                  <Box sx={{ mt: 4 }}>
                    <TokenInput
                      onChange={handleAmountChange}
                      sx={{
                        border: "1rem solid #F3F4F6",
                      }}
                    />
                  </Box>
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
              </TabPanel>
              <TabPanel>whatsup</TabPanel>
            </TabPanels>
          </Tabs>
        </Flex>
      </DialogContent>
    </DialogOverlay>
  );
}

export default TxDialog;
