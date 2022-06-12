/** @jsxImportSource theme-ui */
import { useState } from "react";
import BigNumber from "bignumber.js";
import { Close, Flex, Heading, Text, Grid } from "theme-ui";
import { dayjs } from "@/lib/dayjs";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { fadeIn, slideUp } from "@/lib/animation/keyframes";
import * as Dialog from "@/components/Dialog";
import ExternalLink from "@/components/ExternalLink";
import { Pool, SeriesInitialized } from "@/types/models";
import { getEtherscanLink } from "@/lib/utils";
import { getNetwork } from "@/lib/network";
import { SpaceName } from "@/components/pool/Shared";
import { DEPRECATED_ADAPTERS } from "@/lib/constants";

interface PoolDialogProps {
  pool: Pool & { tvl?: BigNumber };
  series: SeriesInitialized;
  isOpen: boolean;
  onDismiss: () => void;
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
  children,
  isOpen,
  onDismiss,
}: React.PropsWithChildren<PoolDialogProps>): JSX.Element | null {
  const bpi = useBreakpointIndex();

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
        {children}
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
                    This tab allows you to migrate your position after maturity, if you think this is a useful
                    feature, please leave us feedback!
                  </Text>
                </div>
              </Flex>
            </TabPanel>
          </TabPanels>
        </div>
      </Dialog.Content>
    </Dialog.Overlay>
  );
}
