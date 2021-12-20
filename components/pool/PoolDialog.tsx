/** @jsxImportSource theme-ui */
import { useState } from "react";
import { Close, Flex, Heading, Text } from "theme-ui";
import { Tabs, TabList, Tab as ReachTab, TabPanels, TabPanel } from "@reach/tabs";
import { DialogOverlay, DialogContent } from "@reach/dialog";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import ExternalLink from "@/components/ExternalLink";
import { Pool } from "@/types/models";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import EnterPanel from "@/components/pool/EnterPanel";
import ExitPanel from "@/components/pool/ExitPanel";
import { SpaceName } from "@/components/pool/Shared";

interface PoolDialogProps {
  pool: Pool;
  isOpen: boolean;
  onDismiss: () => void;
}

function Tab({ active, children, ...props }): JSX.Element {
  return (
    <ReachTab
      sx={{
        height: "3rem",
        px: 0,
        fontSize: 2,
        ...(active
          ? {
              color: "primary",
              borderBottom: "0.2rem solid",
              borderBottomColor: "primary",
            }
          : {
              color: "mediumGray",
              borderBottom: "0.1rem transparent",
              "&:hover": { color: "primary" },
            }),
      }}
      {...props}
    >
      {children}
    </ReachTab>
  );
}

export default function PoolDialog({
  pool,
  isOpen,
  onDismiss,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const [tabIndex, setTabIndex] = useState(0);
  const bpi = useBreakpointIndex();

  const handleTabsChange = (index: number) => setTabIndex(index);

  return (
    <DialogOverlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <DialogContent
        aria-label="Pool Dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "93.2rem" }),
          p: 5,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <div>
          <Flex sx={{ alignItems: "center" }}>
            <SpaceName target={pool.target.name} />

            <Heading
              as="h4"
              variant="microHeading"
              sx={{ fontSize: 3, textAlign: "center", fontWeight: "body" }}
            ></Heading>

            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.address, "address")}
              sx={{ color: "primary", ml: 4 }}
            >
              Pool
            </ExternalLink>
            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.target.address, "address")}
              sx={{ color: "primary" }}
            >
              Target Token
            </ExternalLink>
            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.series.zero, "address")}
              sx={{ color: "primary" }}
            >
              Zero Token
            </ExternalLink>

            <Flex sx={{ justifyContent: "flex-end", flex: 1 }}>
              <Close
                aria-label="close"
                sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }}
                onClick={onDismiss}
              />
            </Flex>
          </Flex>

          <Tabs index={tabIndex} onChange={handleTabsChange}>
            <TabList
              sx={{
                pt: 2,
                backgroundColor: "transparent",
                borderBottom: (theme) => `0.1rem solid ${theme?.colors?.border}`,
              }}
            >
              <Flex sx={{ justifyContent: "space-between", flexBasis: "30%" }}>
                <Tab active={tabIndex === 0}>Add</Tab>
                <Tab active={tabIndex === 1}>Remove</Tab>
                <Tab active={tabIndex === 2}>Migrate</Tab>
              </Flex>
            </TabList>

            <TabPanels>
              <EnterPanel pool={pool} onDismiss={onDismiss} />
              <ExitPanel pool={pool} onDismiss={onDismiss} />
              <TabPanel>
                <Flex sx={{ height: 8, justifyContent: "center", alignItems: "center" }}>
                  <div sx={{ maxWidth: 7 }}>
                    <Heading as="h2" variant="microHeading">
                      Coming soon!
                    </Heading>
                    <br />
                    <Text>
                      This tab allows you to migrate your position after maturity, if you think this is a
                      useful feature, please leave us feedback!
                    </Text>
                  </div>
                </Flex>
              </TabPanel>
            </TabPanels>
          </Tabs>
        </div>
      </DialogContent>
    </DialogOverlay>
  );
}
