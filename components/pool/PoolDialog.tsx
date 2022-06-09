/** @jsxImportSource theme-ui */
import { useState } from "react";
import BigNumber from "bignumber.js";
import { Close, Flex, Heading, Text, Grid } from "theme-ui";
import { Tabs, TabList, Tab as ReachTab, TabPanels, TabPanel } from "@reach/tabs";
import { dayjs } from "@/lib/dayjs";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import * as Dialog from "@/components/Dialog";
import ExternalLink from "@/components/ExternalLink";
import { Pool, SeriesInitialized } from "@/types/models";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import AddDialog from "@/components/pool/AddDialog";
import RemoveDialog from "@/components/pool/RemoveDialog";
import { SpaceName } from "@/components/pool/Shared";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";

interface PoolDialogProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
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
              color: "mutedNeutral",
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

const externalLinkStyles = {
  px: 3,
  py: 2,
  mt: "0.1rem",
  color: "primary",
  borderRadius: "medium",
  transition: "background-color 0.2s ease",
  "&:hover": {
    backgroundColor: "muted",
  },
};

export default function PoolDialog({
  pool,
  series,
  isOpen,
  onDismiss,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const [tabIndex, setTabIndex] = useState(0);
  const bpi = useBreakpointIndex();

  const handleTabsChange = (index: number) => setTabIndex(index);

  const now = dayjs();
  const isMatured = now.unix() >= series.maturity.unix();
  const isDeprecatedAdapter = DEPRECATED_ADAPTERS.includes(series.adapter.toLowerCase());
  const showAddDialog = !isMatured && !isDeprecatedAdapter;

  return (
    <Dialog.Overlay isOpen={isOpen} onDismiss={onDismiss} sx={{ zIndex: 2 }}>
      <Dialog.Content
        aria-label="pool dialog"
        sx={{
          ...(bpi === 0
            ? { variant: "dialog.mobile", animation: `${slideUp} 350ms ease` }
            : { variant: "dialog.desktop", animation: `${fadeIn} 350ms ease`, width: "41.4rem" }),
          p: 3,
          overflow: "hidden",
          borderRadius: "medium",
        }}
      >
        <div>
          <Flex sx={{ alignItems: "center" }}>
            <SpaceName targetName={series.targetName} />

            <ExternalLink
              href={getEtherscanLink(getNetwork(), pool.address, "address")}
              sx={{ ...externalLinkStyles, ml: 4 }}
            >
              Pool
            </ExternalLink>
            <ExternalLink
              href={getEtherscanLink(getNetwork(), series.target, "address")}
              sx={externalLinkStyles}
            >
              Target Token
            </ExternalLink>
            <ExternalLink href={getEtherscanLink(getNetwork(), series.pt, "address")} sx={externalLinkStyles}>
              Principal Token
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
                pt: 4,
                backgroundColor: "transparent",
                borderBottom: (theme) => `0.1rem solid ${theme?.colors?.border}`,
              }}
            >
              <Grid sx={{ gridGap: 8, gridTemplateColumns: `repeat(${isMatured ? 2 : 3}, auto)` }}>
                {showAddDialog ? (
                  <>
                    <Tab active={tabIndex === 0}>Add</Tab>
                    <Tab active={tabIndex === 1}>Remove</Tab>
                    <Tab active={tabIndex === 2}>Migrate</Tab>
                  </>
                ) : (
                  <>
                    <Tab active={tabIndex === 0}>Remove</Tab>
                    <Tab active={tabIndex === 1}>Migrate</Tab>
                  </>
                )}
              </Grid>
            </TabList>

            <TabPanels>
              {showAddDialog && <AddDialog pool={pool} series={series} onDismiss={onDismiss} />}
              <RemoveDialog pool={pool} series={series} onDismiss={onDismiss} />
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
      </Dialog.Content>
    </Dialog.Overlay>
  );
}
