/** @jsxImportSource theme-ui */
import { useReducer } from "react";
import { Box, Flex, Grid, Heading, Text } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Image from "next/image";
import useSWR, { useSWRConfig } from "swr";

import { dayjs } from "@/lib/dayjs";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { YT } from "@/types/models";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import { Addresses } from "@/components/pool/Shared";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { MATURITY_FORMAT } from "@/lib/constants";

import globalLog from "@/lib/logger";
import { useBalance } from "@/lib/hooks";
import { ethersToBn } from "@/lib/bignumber";
import { YTsFaq } from "@/components/Faqs";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import { formatAddress, getEtherscanLink } from "@/lib/utils";
const log = globalLog.getLogger("CollectYTDialog.tsx");

interface CollectYTDialogProps {
  yt: YT;
}

export default function CollectYTDialog({ yt, ...props }: CollectYTDialogProps): JSX.Element {
  const { address } = yt;
  const { targetName: target, maturity, decimals } = yt.series;
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [isCollectPending, toggleIsCollectPending] = useReducer((prevPending) => !prevPending, false);
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(yt.series.target, userAddress);

  const { mutate } = useSWRConfig();
  const userAccount = useAccountsStore((state) => state.currentAccount);
  const track = useTransactionsStore((state) => state.track);

  const { data: targetAmount, error: collectPreviewError } = useSWR(
    `collect/${yt.series.target}/${yt.series.maturity}/${userAddress}`,
    async () => {
      const yt = await getContractByAddressAndAbi(address, "YT", true);
      return yt.callStatic.collect().then((v) => ethersToBn(v, decimals));
    }
  );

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
          mutateTargetBalance();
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
      Collect past yield from <Image alt="" src="/images/tokens/yt.svg" width={12} height={12} /> YTs.
      {additionalDescription}{" "}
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
      <Dialog.Header title={title} description={description} />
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

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Transaction Review
      </Heading>

      <PreviewTx.Root sx={{ mt: 3 }}>
        <PreviewTx.InfoRow title="Maturity" value={yt.series.maturity.format(MATURITY_FORMAT)} />

        <PreviewTx.Row
          title={`${target} Balance`}
          oldValue={targetBalance}
          newValue={collectPreviewError ? null : targetAmount && targetBalance?.plus(targetAmount)}
          unit={target}
        />
        <PreviewTx.InfoRow
          title="Adapter"
          value={
            <AdapterInfo
              targetName={yt.series.targetName}
              number={yt.series.adapterMeta.number}
              verified={yt.series.adapterMeta.verified}
              deployer={
                <ExternalLink
                  href={getEtherscanLink(getNetwork(), yt.series.adapterMeta.deployer, "address")}
                >
                  {formatAddress(yt.series.adapterMeta.deployer)}
                </ExternalLink>
              }
            />
          }
        />
      </PreviewTx.Root>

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
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            <YTsFaq />
          </Accordion.Item>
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
