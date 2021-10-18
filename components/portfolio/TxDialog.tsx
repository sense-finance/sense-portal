/** @jsxImportSource theme-ui */
import * as React from "react";
import { Button, Flex, Text, Link } from "theme-ui";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { Tabs, TabList, Tab, TabPanels, TabPanel } from "@reach/tabs";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/keyframes";
import Symbol from "./Symbol";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import Icon from "../Icon";

type TxDialogProps = {
  isOpen: boolean;
  onDismiss: () => void;
};

function TxDialog({ isOpen, onDismiss }: TxDialogProps): JSX.Element | null {
  const bpi = useBreakpointIndex();
  const [tabIndex, setTabIndex] = React.useState(0);

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label={tabIndex === 0 ? "Deposit form" : "Withdraw form"}
        sx={
          bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "45.0rem" }
        }
      >
        <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
          <Tabs index={tabIndex} onChange={handleTabsChange}>
            <TabList>
              <Tab>Deposit</Tab>
              <Tab>Withdraw</Tab>
            </TabList>

            <TabPanels>
              <TabPanel>
                <Flex sx={{ flexDirection: "column", alignItems: "center" }}>
                  <Symbol symbol="cDai" underlying="dai" protocol="comp" />
                  <Text>Lorem Ipsum is simply dummy text of the printing and typesetting industry. </Text>
                  {/* Here goes the input */}
                  <Button
                    sx={{
                      width: "7",
                      backgroundColor: "primary",
                      py: "1.2rem",
                      px: 3,
                      fontFamily: "body",
                      fontSize: 1,
                      lineHeight: "1.6rem",
                      borderRadius: "round",
                      border: `2px solid #E6E8EC`,
                      color: "white",
                      "&:hover": {
                        backgroundColor: "darkerPrimary",
                      },
                    }}
                  >
                    Approve
                  </Button>
                  <Text>
                    Contract:
                    <Link
                      href={getEtherscanLink(getNetwork(), "0xab10a063f", "address")}
                      target="_blank"
                      sx={{
                        whiteSpace: "nowrap",
                        display: "flex",
                        flexDirection: "row",
                        justifyContent: "center",
                        alignItems: "center",
                        borderLeft: "0.1rem solid",
                        borderLeftColor: "border",
                        color: "accentBlue",
                        p: 2,
                        flex: 1,
                        "&:hover": {
                          color: "blueLinkHover",
                          backgroundColor: "backgrwhiteound",
                          borderBottomRightRadius: "medium",
                        },
                      }}
                    >
                      View on Etherscan
                      <Icon name="arrowTopRight" size={2} sx={{ ml: 1 }} />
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
