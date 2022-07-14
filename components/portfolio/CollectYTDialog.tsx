/** @jsxImportSource theme-ui */
import { useReducer } from "react";
import { Box, Flex, Grid, Heading, Text, Close } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { useSWRConfig } from "swr";

import { dayjs } from "@/lib/dayjs";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { YT } from "@/types/models";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import { SpaceName, Addresses } from "@/components/pool/Shared";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import { MATURITY_FORMAT } from "@/lib/constants";

import globalLog from "@/lib/logger";
const log = globalLog.getLogger("CollectYTDialog.tsx");

interface CollectYTDialogProps {
  yt: YT;
}

export default function CollectYTDialog({ yt, ...props }: CollectYTDialogProps): JSX.Element {
  const { address } = yt;
  const { targetName: target, maturity } = yt.series;
  const [isCollectPending, toggleIsCollectPending] = useReducer((prevPending) => !prevPending, false);

  const { mutate } = useSWRConfig();
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);
  const handleCollect = async () => {
    toggleIsCollectPending();

    track(
      async () => {
        const yt = await getContractByAddressAndAbi(address, "YT", true);
        return yt.collect();
      },
      `Collect yield from ${target} YTs.`,
      `Unable to collect yield.`,
      {
        mined: () => {
          mutate(`${userAccount?.address}/positions/`);
          mutate(`${userAccount?.address}/positions/${target}`);
        },
        error: (error) => log.error(`Error when trying to collect yield from yts: ${JSON.stringify(error)}`),
        finally: toggleIsCollectPending,
      }
    );
  };

  const isMatured = dayjs().unix() >= maturity.unix();
  const additionalDescription = !isMatured
    ? ` Your YT tokens are unaffected and could continue to accrue yield until ${maturity.format(
        MATURITY_FORMAT
      )}.`
    : "";

  const description = (
    <>
      Collect past yield from{" "}
      <SpaceName
        targetName={target}
        size={1.5}
        mr={1}
        fontSize={0}
        sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
      />{" "}
      YTs.{additionalDescription}{" "}
      <ExternalLink
        href="https://docs.sense.finance/docs/use-cases/#trading-future-yields"
        sx={{ color: "primary" }}
      >
        Read how
      </ExternalLink>
    </>
  );

  const isWalletConnected = !!userAccount;
  const defaultButtonText = `Collect yield from ${target} YTs`;
  const buttonText = !isWalletConnected ? `Connect your wallet to collect yield` : defaultButtonText;
  const title = `Collect from YTs`;

  const bpi = useBreakpointIndex();

  return (
    <Dialog.Content
      aria-label="position dialog"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Flex sx={{ alignItems: "center", justifyContent: "space-between" }}>
        <div />
        <Text sx={{ fontSize: 3 }}>{title}</Text>
        <Dialog.Close asChild>
          <Close aria-label="close" sx={{ "&:hover": { cursor: "pointer", backgroundColor: "muted" } }} />
        </Dialog.Close>
      </Flex>

      <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>{description}</Text>

      <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral", mt: 4 }}>
        Selected Term
      </Heading>
      <Flex
        sx={{
          mt: 2,
          p: 3,
          justifyContent: "space-between",
          alignItems: "center",
          borderRadius: "medium",
          borderStyle: "solid",
          borderWidth: "0.1rem",
          borderColor: "border",
        }}
      >
        <div>
          <Text sx={{ display: "block", fontWeight: "bold" }}>
            {yt.series.maturity.format(MATURITY_FORMAT)}
          </Text>
          <Text sx={{ color: "highlightNeutral" }}>{maturity.fromNow(true)}</Text>
        </div>
        <Text sx={{ fontSize: 4 }}>{yt.impliedApy.toFormat(2)}% APY</Text>
      </Flex>

      <Box sx={{ mt: 3 }}>
        <Button
          variant="primaryLarge"
          disabled={isCollectPending}
          loading={isCollectPending}
          onClick={handleCollect}
          sx={{ mt: 4, textTransform: "capitalize" }}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address, title: "Yield Token" },
                  { address: yt.series.target, title: "Target Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
