/** @jsxImportSource theme-ui */
import { useEffect, useReducer, useState } from "react";
import { Box, Flex, Grid, Heading, Text } from "theme-ui";
import { useBreakpointIndex } from "@theme-ui/match-media";

import { dayjs } from "@/lib/dayjs";
import useTransactionsStore from "@/stores/transactions";
import useAccountsStore from "@/stores/accounts";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { PortfolioSeries } from "@/types/models";
import Button from "@/components/Button";
import ExternalLink from "@/components/ExternalLink";
import { Addresses } from "@/components/pool/Shared";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { MATURITY_FORMAT } from "@/lib/constants";

import globalLog from "@/lib/logger";
import { useBalance, useIsSeriesSettled, useSenseState } from "@/lib/hooks";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import {
  formatAddress,
  formatTargetSymbol,
  getEtherscanLink,
  getTargetUnderlying,
  getTickerMetadata,
} from "@/lib/utils";
import TokenIcon from "../TokenIcon";
import WithTooltip from "../WithTooltip";
import Skeleton from "react-loading-skeleton";
import { FullValueTooltip } from "./Shared";
const log = globalLog.getLogger("SettleSeriesDialog.tsx");

interface SettleSeriesDialogProps {
  series: PortfolioSeries;
}

interface Timer {
  hours: number;
  minutes: number;
  seconds: number;
}

function SettlementCountdown({ countdownUntil }: { countdownUntil: dayjs.Dayjs | undefined }) {
  const [timeRemaining, setTimeRemaining] = useState<Timer | undefined>(undefined);

  useEffect(() => {
    if (!countdownUntil) return;
    const interval = setInterval(() => {
      const diffSecs = countdownUntil.diff(dayjs(), "seconds");
      setTimeRemaining({
        hours: Math.floor(diffSecs / 3600),
        minutes: Math.floor(diffSecs / 60) % 60,
        seconds: diffSecs % 60,
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [countdownUntil, setTimeRemaining]);

  return (
    <Flex>
      Time Remaining: {timeRemaining ? timeRemaining.hours : <Skeleton width={30} sx={{ ml: 2 }} />}h{" "}
      {timeRemaining ? timeRemaining.minutes : <Skeleton width={30} sx={{ ml: 2 }} />}m{" "}
      {timeRemaining ? timeRemaining.seconds : <Skeleton width={30} sx={{ ml: 2 }} />}s
    </Flex>
  );
}

// Attempts to settle the series by iterating though all RLVs associated with the adapter, starting
// with the most recent RLV, stopping once it successfully settles.
async function settleRLVs(rlvs: { id: string }[]) {
  if (rlvs.length === 0) throw new Error("No RLVs matched series");
  const rlv = await getContractByAddressAndAbi(rlvs[0].id, "AutoRoller", true);
  try {
    const res = await rlv.settle();
    return res;
  } catch (_e) {
    console.error(_e);
    return settleRLVs(rlvs.slice(1));
  }
}

export default function SettleSeriesDialog({ series, ...props }: SettleSeriesDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { settlementWindow } = useSenseState();
  const { balance: stakeBalance } = useBalance(series.adapterMeta.stake, userAddress);
  const { balance: targetBalance } = useBalance(series.target, userAddress);
  const { isSettled, mutate: mutateIsSeriesSettled } = useIsSeriesSettled(series);
  const [isPending, toggleIsPending] = useReducer((isPending) => !isPending, false);
  const track = useTransactionsStore((state) => state.track);

  const isMatured = dayjs().isAfter(series.maturity);
  const isButtonDisabled = !isMatured || isPending || isSettled;

  async function settle() {
    toggleIsPending();
    const divider = await getContract("Divider", true);
    track(
      () =>
        series.adapterMeta.rlvs.length > 0
          ? settleRLVs(series.adapterMeta.rlvs)
          : divider.settleSeries(series.adapterMeta.id, series.maturity.unix()),
      `Settled ${formatTargetSymbol(series.targetName)} series that matured ${series.maturity.format(
        "MMMM DD, YYYY"
      )}`,
      `Sense was unable to settle ${formatTargetSymbol(series.targetName)} series.`,
      {
        mined: () => mutateIsSeriesSettled(),
        error: (error) => log.error(`Error settling series: ${JSON.stringify(error)}`),
        finally: () => {
          toggleIsPending();
        },
      }
    );
  }

  return (
    <Dialog.Content
      aria-label="position dialog"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
        p: 4,
      }}
      {...props}
    >
      <Dialog.Header
        title="Settle Series"
        description={
          <>
            Settle a series and collect the stake and settlement rewards.{" "}
            <ExternalLink
              href="https://docs.sense.finance/docs/series-lifecycle-detail/#phase-3-settling"
              sx={{ color: "primary" }}
            >
              Learn more
            </ExternalLink>
          </>
        }
      />
      <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral", mt: 4 }}>
        Selected Series
      </Heading>
      <Grid
        sx={{
          mt: 2,
          variant: "cards.flat",
          gridTemplateColumns: "1fr auto",
          backgroundColor: isMatured ? "backgroundHighlight" : "background",
        }}
      >
        <Flex sx={{ alignItems: "center" }}>
          <TokenIcon
            token={getTargetUnderlying(series.targetName) ?? series.targetName}
            protocol={getTickerMetadata(series.targetName)?.icon}
            scale={1.6}
            sx={{ pt: 0, flexShrink: 0 }}
          />
          <span sx={{ ml: 2 }}>{formatTargetSymbol(series.targetName)}</span>
        </Flex>

        <div>
          <Text sx={{ display: "block", fontWeight: "bold" }}>{series.maturity.format(MATURITY_FORMAT)}</Text>
          {!isMatured && <Text sx={{ color: "highlightNeutral" }}>{series.maturity.fromNow(true)}</Text>}
        </div>
      </Grid>

      {!isSettled && (
        <>
          <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral", mt: 4 }}>
            Settlement Window
          </Heading>

          <Flex
            sx={{
              variant: "cards.flat",
              justifyContent: "space-between",
              fontSize: 3,
              fontWeight: "bold",
              bg: "highlightPrimary",
              borderColor: "primary",
              color: "primary",
            }}
          >
            {isMatured ? (
              <div>
                <div sx={{ fontSize: 1, lineHeight: 1.5, fontWeight: "normal" }}>
                  Deadline:{" "}
                  {settlementWindow &&
                    series.maturity.add(settlementWindow).format(MATURITY_FORMAT + " HH:mm")}
                </div>
                <SettlementCountdown
                  countdownUntil={
                    settlementWindow && !isMatured ? series.maturity.add(settlementWindow) : undefined
                  }
                />
              </div>
            ) : (
              <>
                <span>{series.maturity.format(MATURITY_FORMAT)}</span>{" "}
                <span>
                  {series.maturity.format("HH:mm")} -{" "}
                  {settlementWindow ? (
                    series.maturity.add(settlementWindow).format("HH:mm")
                  ) : (
                    <Skeleton width={60} />
                  )}
                </span>
              </>
            )}
          </Flex>
        </>
      )}

      <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral", mt: 4 }}>
        Rewards
      </Heading>

      <Grid sx={{ gridTemplateColumns: "auto 1fr", alignItems: "center" }}>
        <Text sx={{ variant: "text.caps" }}>
          <WithTooltip content="The amount staked when this series was sponsored.">Stake</WithTooltip>
        </Text>
        <span sx={{ textAlign: "right" }}>
          <span sx={{ fontWeight: "bold", color: "success" }}>
            {series.adapterMeta.stakeSize.toFormat(3)}
          </span>{" "}
          {series.adapterMeta.stakeSymbol}
        </span>
        <Text sx={{ variant: "text.caps" }}>
          <WithTooltip content="The total fees collected from issued PTs and YTs.">Fees</WithTooltip>
        </Text>
        <span sx={{ textAlign: "right" }}>
          <span sx={{ fontWeight: "bold", color: "success" }}>
            <FullValueTooltip value={series.reward}>{series.reward.toFormat(3)}</FullValueTooltip>
          </span>{" "}
          {formatTargetSymbol(series.targetName)}
        </span>
      </Grid>

      {!isSettled && (
        <>
          <Heading
            as="h3"
            variant="styles.h3"
            sx={{
              mt: 4,
              color: "mutedNeutral",
            }}
          >
            Transaction Review
          </Heading>

          <PreviewTx.Root sx={{ mt: 3 }}>
            <PreviewTx.Row
              title={`${series.adapterMeta.stakeSymbol} Balance`}
              oldValue={stakeBalance}
              newValue={stakeBalance?.plus(series.adapterMeta.stakeSize)}
              unit={series.adapterMeta.stakeSymbol}
            />
            <PreviewTx.Row
              title={`${formatTargetSymbol(series.targetName)} Balance`}
              oldValue={targetBalance}
              newValue={targetBalance?.plus(series.reward)}
              unit={formatTargetSymbol(series.targetName)}
            />
            <PreviewTx.InfoRow
              title="Adapter"
              value={
                <AdapterInfo
                  targetName={formatTargetSymbol(series.targetName)}
                  number={series.adapterMeta.number}
                  verified={series.adapterMeta.verified}
                  deployer={
                    <ExternalLink
                      href={getEtherscanLink(getNetwork(), series.adapterMeta.deployer, "address")}
                    >
                      {formatAddress(series.adapterMeta.deployer)}
                    </ExternalLink>
                  }
                />
              }
            />
          </PreviewTx.Root>
        </>
      )}

      <Box sx={{ mt: 3 }}>
        <Button
          variant="primaryLarge"
          disabled={isButtonDisabled}
          loading={isPending}
          onClick={settle}
          sx={{ mt: 4, textTransform: "capitalize" }}
        >
          {isSettled
            ? "Series settled!"
            : isMatured
            ? "Settle"
            : `Series matures ${series.maturity.format("MMMM DD, YYYY, HH:mm")}`}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address: series.adapterMeta.id, title: "Adapter" },
                  { address: series.adapterMeta.stake, title: "Stake" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
