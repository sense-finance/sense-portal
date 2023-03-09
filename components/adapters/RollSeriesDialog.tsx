/** @jsxImportSource theme-ui */
import { useBreakpointIndex } from "@theme-ui/match-media";

import * as Dialog from "@/components/Dialog";
import * as Accordion from "@/components/Accordion";
import * as PreviewTx from "@/components/PreviewTx";
import { Flex, Grid, Label, Text } from "theme-ui";
import TokenIcon from "@/components/TokenIcon";
import { formatTargetSymbol, getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import AdapterInfo from "@/components/AdapterInfo";
import { AdapterMeta } from "@/types/models";
import { useReducer, useRef } from "react";
import { getContractByAddressAndAbi } from "@/lib/contracts";
import { dayjs } from "@/lib/dayjs";
import WithTooltip from "@/components/WithTooltip";
import Button from "@/components/Button";
import globalLog from "@/lib/logger";
import useAccountsStore from "@/stores/accounts";
import { Addresses } from "@/components/pool/Shared";
import useTransactionsStore from "@/stores/transactions";
import Skeleton from "react-loading-skeleton";
import { useAdapters, useAllowance, useBalance } from "@/lib/hooks";
import BigNumber from "bignumber.js";
import { Alert } from "../Alert";
import { getRLVKind } from "@/lib/api/chain";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { RLV_INITIAL_DEPOSIT_REQUIRED } from "@/lib/constants";
import { getNetwork, getProvider } from "@/lib/network";
import { pollUntilBlock } from "@/lib/api/graph";

const log = globalLog.getLogger("RollSeriesDialog.tsx");

interface RollSeriesDialogProps {
  selectedAdapter: AdapterMeta;
}

export default function RollSeriesDialog({ selectedAdapter }: RollSeriesDialogProps): JSX.Element {
  const { currentAccount } = useAccountsStore();
  const bpi = useBreakpointIndex();
  const { adapters, mutate: mutateAdapters } = useAdapters();
  // Right now assuming that we only have one RLV per adapter.
  const rlv = selectedAdapter.rlvs[selectedAdapter.rlvs.length - 1];
  const requiresInitialDeposit = rlv.lastSettle === null && rlv.isOnCooldown;

  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const paramsAccordionRef = useRef<HTMLButtonElement>(null);
  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    selectedAdapter.verified
  );
  const track = useTransactionsStore((state) => state.track);
  const { balance: stakeBalance, mutate: mutateStakeBalance } = useBalance(
    selectedAdapter.stake,
    currentAccount?.address
  );
  const { balance: targetBalance, mutate: mutateTargetBalance } = useBalance(
    selectedAdapter.target,
    currentAccount?.address
  );
  const {
    allowance: stakeAllowance,
    approve: approveStake,
    isPending: isStakeApprovalPending,
  } = useAllowance({ address: selectedAdapter.stake }, currentAccount?.address, undefined, {
    address: rlv.id,
    abi: "AutoRoller",
  });
  const {
    allowance: targetAllowance,
    approve: approveTarget,
    isPending: isTargetApprovalPending,
  } = useAllowance(
    { address: selectedAdapter.target },
    // Since it's rare that an autoroller will be brand new and require a target deposit,
    // let's save ourselves a few calls by disabling this hook.
    requiresInitialDeposit ? currentAccount?.address : undefined,
    undefined,
    {
      address: rlv.id,
      abi: "AutoRoller",
    }
  );

  async function rollSeries() {
    if (!rlv) return log.warn("Missing rlv address.");
    toggleIsPending();
    const rlvContract = await getContractByAddressAndAbi(rlv.id, "AutoRoller", true);

    track(
      () => rlvContract.roll(),
      `Roll new ${selectedAdapter.targetName} series`,
      `Sense was unable to roll ${selectedAdapter.targetName} series.`,
      {
        error: (error) => log.error(`Error sponsoring series: ${JSON.stringify(error)}`),
        mined: async (_txId, txHash) => {
          const network = getNetwork();
          const provider = getProvider(network);
          const tx = await provider.getTransaction(txHash);
          rlv.isOnCooldown = false;
          rlv.pool = {
            series: {
              maturity: nextMaturity,
            },
          };
          mutateAdapters(adapters, { revalidate: false });
          if (tx.blockNumber) {
            await pollUntilBlock(network, tx.blockNumber);
          }
          mutateAdapters();
        },
        finally: () => {
          toggleIsPending();
          mutateStakeBalance();
          mutateTargetBalance();
        },
      }
    );
  }

  const hasActiveSeries = !!rlv.pool && rlv.pool.series.maturity.isAfter(dayjs());
  const cooldownEndDate = rlv.lastSettle?.add(rlv.cooldown);
  const cooldownEnded = !cooldownEndDate || dayjs().isAfter(cooldownEndDate);
  const nextMaturity = dayjs().add(rlv.targetDurationMonths, "month").date(1).startOf("day");
  const phaseEndDate = hasActiveSeries
    ? rlv.pool?.series.maturity
    : cooldownEnded
    ? nextMaturity
    : cooldownEndDate;
  const maturityLabel = hasActiveSeries
    ? "Current Series Matures"
    : cooldownEnded
    ? "Maturity"
    : "Cooldown Ends";

  const insufficientStakeBalance = stakeBalance && selectedAdapter.stakeSize.gt(stakeBalance);
  const insufficientTargetBalance =
    targetBalance && new BigNumber(RLV_INITIAL_DEPOSIT_REQUIRED).gt(targetBalance);
  const buttonDisabled =
    currentAccount === undefined ||
    stakeAllowance === undefined ||
    stakeBalance === undefined ||
    targetBalance === undefined ||
    isPending ||
    isTargetApprovalPending ||
    isStakeApprovalPending ||
    !cooldownEnded ||
    hasActiveSeries ||
    disableActions ||
    (stakeAllowance.gt(0) && targetAllowance?.gt(0) && insufficientStakeBalance) ||
    (targetAllowance === undefined && requiresInitialDeposit) ||
    (stakeAllowance.gt(0) && targetAllowance?.gt(0) && insufficientTargetBalance && requiresInitialDeposit);

  const isButtonLoading = isPending || isStakeApprovalPending || isTargetApprovalPending;
  const buttonAction =
    stakeAllowance?.lte(0) && selectedAdapter.stakeSize.gt(0)
      ? approveStake
      : targetAllowance?.lte(0) && requiresInitialDeposit
      ? approveTarget
      : rollSeries;
  const buttonText =
    currentAccount === undefined
      ? "Connect your wallet"
      : hasActiveSeries
      ? "Series already exists"
      : !cooldownEnded
      ? "In cooldown"
      : stakeAllowance?.eq(0) && selectedAdapter.stakeSize.gt(0)
      ? `Approve spending your ${selectedAdapter.stakeSymbol}`
      : targetAllowance?.eq(0) && requiresInitialDeposit
      ? `Approve spending your ${selectedAdapter.targetName}`
      : insufficientStakeBalance
      ? `Not enough ${selectedAdapter.stakeSymbol} to Stake`
      : insufficientTargetBalance && requiresInitialDeposit
      ? `Not enough ${selectedAdapter.targetName} to deposit`
      : "Roll Series";

  return (
    <Dialog.Content
      aria-label="roll series"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", maxWidth: "46rem" }),
        p: 2,
        borderRadius: "medium",
      }}
    >
      <Dialog.Header
        sx={{ px: 3, pt: 3 }}
        title="Roll Series"
        description={<p>Roll a new series for a Rolling Liquidity Vault.</p>}
      />

      <Flex sx={{ flexDirection: "column", px: 3, pb: 3, mt: 3 }}>
        <Label
          htmlFor="adapter"
          variant="text.default"
          sx={{ fontSize: 1, fontWeight: "light", color: "mutedNeutral", fontFamily: "heading" }}
        >
          Chosen Adapter
        </Label>

        <div sx={{ variant: "forms.large", display: "flex", alignItems: "center", mt: 2 }}>
          <TokenIcon
            token={getTargetUnderlying(selectedAdapter.targetName) ?? selectedAdapter.targetName}
            protocol={getTickerMetadata(selectedAdapter.targetName)?.icon}
            scale={3.2}
            sx={{ mr: 3 }}
          />

          <AdapterInfo
            targetName={formatTargetSymbol(selectedAdapter.targetName)}
            number={selectedAdapter.number}
            verified={selectedAdapter.verified}
          />

          <Flex sx={{ flexDirection: "column", flexGrow: 1, textAlign: "right", mt: -1, lineHeight: 1 }}>
            <WithTooltip content="The amount that must be staked when a series is sponsored. It is rewarded to whomever settles that series.">
              <Text sx={{ variant: "text.caps" }}>Stake</Text>
            </WithTooltip>
            <div sx={{ mt: 1 }}>
              {selectedAdapter.stakeSize.toFormat(3)} {selectedAdapter.stakeSymbol}
            </div>
          </Flex>
        </div>

        {currentAccount && (
          <div sx={{ fontSize: 1, color: "neutral", mt: 1, textAlign: "right" }}>
            Balance: {stakeBalance ? stakeBalance.toFormat(6) : <Skeleton width="5rem" />}
          </div>
        )}

        <Label
          htmlFor="maturity"
          variant="text.default"
          sx={{ fontSize: 1, fontWeight: "light", color: "mutedNeutral", fontFamily: "heading", mt: 3 }}
        >
          {maturityLabel}
        </Label>

        <div
          sx={{
            variant: "forms.large",
            mt: 2,
            minHeight: "5.0rem",
            display: "grid",
            gridAutoColumns: "1fr",
            gridAutoFlow: "column",
          }}
        >
          {phaseEndDate?.format("dddd, D MMMM YYYY")}
        </div>

        <Accordion.Root sx={{ mt: 3 }} defaultValue={["params"]}>
          <Accordion.Item title="Adapter Params" value="params" ref={paramsAccordionRef}>
            <PreviewTx.Root>
              <PreviewTx.InfoRow
                title="Mode"
                value={
                  <span sx={{ textTransform: "capitalize" }}>{getRLVKind(rlv.targetDurationMonths)}</span>
                }
              />
              <PreviewTx.InfoRow
                title={
                  <WithTooltip content="The amount of time that must elapse between series. During cooldown, liquidity providers can redeem their liquidity into target without slippage.">
                    Cooldown
                  </WithTooltip>
                }
                value={`${rlv.cooldown.humanize()} after maturity`}
              />
              <PreviewTx.InfoRow
                title={
                  <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series. They are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                    Issuance Fee
                  </WithTooltip>
                }
                value={selectedAdapter.issuanceFee.toFormat(3)}
                unit="%"
              />
              <PreviewTx.InfoRow
                title={
                  <WithTooltip content="The percentage of the total principal that is reserved from YT holders if the interest rates ever fall below zero.">
                    Tilt
                  </WithTooltip>
                }
                value={selectedAdapter.tilt.toFormat(3)}
                unit="%"
              />
            </PreviewTx.Root>
          </Accordion.Item>
        </Accordion.Root>

        {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

        {requiresInitialDeposit && currentAccount ? (
          <Alert title="Initial deposit required" variant="warning" sx={{ mt: 3 }}>
            This is a new Rolling Liquidity Vault. The first roller must contribute an initial deposit of{" "}
            {RLV_INITIAL_DEPOSIT_REQUIRED.toFixed(3)} {selectedAdapter.targetName}. You currently have{" "}
            {targetBalance ? targetBalance.toFormat(3) : <Skeleton width={30} />} {selectedAdapter.targetName}
            .
          </Alert>
        ) : undefined}

        <Button
          variant="primaryLarge"
          onClick={buttonAction}
          disabled={buttonDisabled}
          loading={isButtonLoading}
          sx={{ mt: 3 }}
        >
          {buttonText}
        </Button>

        <Accordion.Root sx={{ mt: 3 }}>
          <Accordion.Item title="Addresses" value="addresses">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address: selectedAdapter.id, title: "Adapter" },
                  { address: rlv.id, title: "Rolling Liquidity Vault" },
                  { address: selectedAdapter.stake, title: "Stake" },
                  { address: selectedAdapter.oracle, title: "Oracle" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Flex>
    </Dialog.Content>
  );
}
