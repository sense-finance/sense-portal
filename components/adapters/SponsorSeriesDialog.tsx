/** @jsxImportSource theme-ui */
import { useBreakpointIndex } from "@theme-ui/match-media";

import * as Dialog from "@/components/Dialog";
import * as Select from "@/components/Select";
import * as Accordion from "@/components/Accordion";
import * as PreviewTx from "@/components/PreviewTx";
import { Flex, Grid, Label, Text } from "theme-ui";
import TokenIcon from "@/components/TokenIcon";
import { getMondaysInMonthAfter, getTargetUnderlying, getTickerMetadata, range } from "@/lib/utils";
import AdapterInfo from "@/components/AdapterInfo";
import { AdapterMeta, AdapterMode } from "@/types/models";
import { useEffect, useReducer, useRef, useState } from "react";
import { getContract } from "@/lib/contracts";
import { dayjs } from "@/lib/dayjs";
import WithTooltip from "@/components/WithTooltip";
import Button from "@/components/Button";
import globalLog from "@/lib/logger";
import useAccountsStore from "@/stores/accounts";
import { Addresses } from "@/components/pool/Shared";
import useTransactionsStore from "@/stores/transactions";
import Skeleton from "react-loading-skeleton";
import { useAllowance, useBalance } from "@/lib/hooks";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";

const log = globalLog.getLogger("SponsorSeriesDialog.tsx");

interface SponsorSeriesDialogProps {
  defaultSelectedAdapter: AdapterMeta;
}

interface MaturitySelectorState {
  selectedAdapter: AdapterMeta;
  validYears: number[];
  validMonths: number[];
  validDates: number[];
  selectedDate?: number;
  selectedMonth?: number;
  selectedYear?: number;
  minMonth: number; // first valid month when maturity is in first valid year
  maxMonth: number; // last valid month when maturity is in last valid year
}

enum ActionType {
  AdapterUpdated,
  DateUpdated,
  MonthUpdated,
  YearUpdated,
}

interface Action<Type, Payload> {
  type: Type;
  payload: Payload;
}

type AdapterUpdated = Action<ActionType.AdapterUpdated, AdapterMeta>;
type DateUpdated = Action<ActionType.DateUpdated, number>;
type MonthUpdated = Action<ActionType.MonthUpdated, number>;
type YearUpdated = Action<ActionType.YearUpdated, number>;
type MaturitySelectorAction = AdapterUpdated | DateUpdated | MonthUpdated | YearUpdated;

function maturityReducer(
  state: MaturitySelectorState,
  action: MaturitySelectorAction
): MaturitySelectorState {
  switch (action.type) {
    case ActionType.AdapterUpdated: {
      const payload = action.payload;
      const minMaturity = dayjs().add(payload.minm, "second").utc();
      const nextValidMaturity = (
        payload.mode === AdapterMode.Weekly ? minMaturity.day(8) : minMaturity.add(1, "month").date(1)
      ).startOf("day");

      const maxMaturity = dayjs().add(payload.maxm, "second").utc();
      const lastValidMaturity = (
        payload.mode === AdapterMode.Weekly ? maxMaturity.day(1) : maxMaturity.date(1)
      ).startOf("day");
      const validYears = range(nextValidMaturity.year(), lastValidMaturity.year() + 1);
      const validMonths = range(nextValidMaturity.month(), 12);
      const validDates = getMondaysInMonthAfter(minMaturity).map((d) => d.date());
      return {
        validYears,
        validMonths,
        validDates,
        selectedDate: nextValidMaturity.date(),
        selectedMonth: nextValidMaturity.month(),
        selectedYear: nextValidMaturity.year(),
        selectedAdapter: payload,
        minMonth: nextValidMaturity.month(),
        maxMonth: lastValidMaturity.month(),
      };
    }
    case ActionType.DateUpdated: {
      const payload = action.payload;
      return { ...state, selectedDate: payload };
    }
    case ActionType.MonthUpdated: {
      const payload = action.payload;
      if (state.selectedYear === undefined) return state;
      const selectedDate = dayjs().utc().year(state.selectedYear).month(payload).date(1).startOf("day");
      const validDates = getMondaysInMonthAfter(selectedDate).map((d) => d.date());
      return {
        ...state,
        selectedMonth: payload,
        selectedDate: state.selectedAdapter.mode === AdapterMode.Weekly ? validDates[0] : 1,
        validDates,
      };
    }
    case ActionType.YearUpdated: {
      const payload = action.payload;
      if (state.selectedMonth === undefined) return state;
      const {
        selectedAdapter: { minm, mode },
        selectedMonth,
      } = state;
      const selectedDate = dayjs().utc().year(payload).month(selectedMonth).date(1).startOf("day");

      const minMaturity = dayjs().add(minm, "second").utc().startOf("day");
      if (selectedDate.isBefore(minMaturity)) {
        const nextValidMaturity =
          mode === AdapterMode.Weekly ? minMaturity.day(8) : minMaturity.add(1, "month").date(1);
        const validDates = getMondaysInMonthAfter(selectedDate).map((d) => d.date());
        const validMonths = range(nextValidMaturity.month(), 12);
        return {
          ...state,
          selectedYear: payload,
          selectedMonth: nextValidMaturity.month(),
          selectedDate: nextValidMaturity.date(),
          validDates,
          validMonths,
        };
      } else {
        const validDates = getMondaysInMonthAfter(selectedDate).map((d) => d.date());
        const minMonth = payload === state.validYears[0] ? state.minMonth : 0;
        const maxMonth = payload === state.validYears[state.validYears.length - 1] ? state.maxMonth : 11;
        const validMonths = range(minMonth, maxMonth + 1);
        const selectedMonth =
          state.selectedMonth < minMonth
            ? minMonth
            : state.selectedMonth > maxMonth
            ? maxMonth
            : state.selectedMonth;
        return {
          ...state,
          selectedMonth,
          selectedYear: payload,
          selectedDate: validDates[0],
          validDates,
          validMonths,
        };
      }
    }
    default:
      return state;
  }
}

export default function SponsorSeriesDialog({
  defaultSelectedAdapter,
}: SponsorSeriesDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const { currentAccount } = useAccountsStore();
  const [isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const [allowUnverified, toggleAllowUnverified] = useReducer((prev) => !prev, false);
  const [hasDuplicateSeries, setSeriesAlreadyExists] = useState(false);
  const selectedAdapter = defaultSelectedAdapter;
  const paramsAccordionRef = useRef<HTMLButtonElement>(null);
  const track = useTransactionsStore((state) => state.track);
  const { balance: stakeBalance } = useBalance(selectedAdapter.stake, currentAccount?.address);
  const {
    allowance,
    approve,
    isPending: isApprovalPending,
  } = useAllowance({ address: selectedAdapter.stake }, currentAccount?.address);

  const [maturityState, dispatchMaturityAction] = useReducer(maturityReducer, {
    validYears: [],
    validMonths: [],
    validDates: [],
    selectedAdapter,
    minMonth: 0,
    maxMonth: 11,
  });

  useEffect(() => {
    dispatchMaturityAction({ type: ActionType.AdapterUpdated, payload: selectedAdapter });
  }, [selectedAdapter]);

  useEffect(() => {
    getContract("Divider")
      .then((divider) => {
        const { selectedDate, selectedMonth, selectedYear } = maturityState;
        if (selectedDate === undefined || selectedMonth === undefined || selectedYear === undefined) return;
        const maturity = dayjs()
          .utc()
          .year(selectedYear)
          .month(selectedMonth)
          .date(selectedDate)
          .startOf("day");
        return divider.series(selectedAdapter.id, maturity.unix());
      })
      .then((series) => {
        // if a series doesn't it exist it returns 0 for all fields.
        setSeriesAlreadyExists(!!series && series.iscale.gt(0));
      });
  }, [maturityState, selectedAdapter.id]);

  async function sponsorSeries() {
    toggleIsPending();
    const { selectedDate, selectedMonth, selectedYear } = maturityState;
    if (selectedDate === undefined || selectedMonth === undefined || selectedYear === undefined) {
      return log.error(
        `Tried to sponsor series but missing date, month or year: (year: ${selectedYear}, month: ${selectedMonth}, date: ${selectedDate})`
      );
    }
    const maturity = dayjs().utc().year(selectedYear).month(selectedMonth).date(selectedDate).startOf("day");
    const periphery = await getContract("Periphery", true);

    track(
      () => periphery.sponsorSeries(selectedAdapter.id, maturity.unix(), true),
      `Sponsor ${selectedAdapter.targetName} series maturing ${maturity.format("MMMM DD, YYYY")}`,
      `Sense was unable to sponsor ${selectedAdapter.targetName} series.`,
      {
        error: (error) => log.error(`Error sponsoring series: ${JSON.stringify(error)}`),
        finally: () => {
          toggleIsPending();
          setSeriesAlreadyExists(true);
        },
      }
    );
  }

  const unverifiedAdapter = !selectedAdapter.verified;
  const showUnverifiedWarning = currentAccount !== undefined && unverifiedAdapter;
  const unverifiedNotAllowed = unverifiedAdapter && !allowUnverified;

  const insufficientBalance = stakeBalance && selectedAdapter.stakeSize.gt(stakeBalance);
  const buttonDisabled =
    currentAccount === undefined ||
    allowance === undefined ||
    isPending ||
    isApprovalPending ||
    unverifiedNotAllowed ||
    (allowance.gt(0) && hasDuplicateSeries) ||
    (allowance.gt(0) && insufficientBalance) ||
    !stakeBalance;
  const isButtonLoading = isPending || isApprovalPending;
  const buttonAction = allowance?.lte(0) && selectedAdapter.stakeSize.gt(0) ? approve : sponsorSeries;
  const buttonText =
    currentAccount === undefined
      ? "Connect your wallet"
      : allowance?.lte(0) && selectedAdapter.stakeSize.gt(0)
      ? `Approve spending your ${selectedAdapter.stakeSymbol}`
      : hasDuplicateSeries
      ? "Series already exists"
      : insufficientBalance
      ? `Not enough ${selectedAdapter.stakeSymbol} to Stake`
      : "Sponsor Series";

  return (
    <Dialog.Content
      aria-label="sponsor series"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", maxWidth: "46rem" }),
        p: 2,
        borderRadius: "medium",
      }}
    >
      <Dialog.Header
        sx={{ px: 3, pt: 3 }}
        title="Sponsor Series"
        description={<p>Select an adapter and sponsor your own Series.</p>}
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
            targetName={selectedAdapter.targetName}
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
          <WithTooltip content="Times are in UTC. The series will mature at midnight on the chosen date.">
            Choose a maturity
          </WithTooltip>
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
          {selectedAdapter.mode === AdapterMode.Weekly && (
            <Select.Root
              trigger={
                <Select.Trigger
                  sx={{
                    variant: "forms.select.filter",
                    position: "relative",
                    flexGrow: 1,
                    mr: 3,
                    fontSize: 2,
                    whiteSpace: "nowrap",
                  }}
                >
                  Monday {maturityState.selectedDate}
                </Select.Trigger>
              }
              value={maturityState.selectedDate?.toString()}
              onValueChange={(v) =>
                dispatchMaturityAction({ type: ActionType.DateUpdated, payload: Number.parseInt(v) })
              }
            >
              <Select.Content>
                <Select.Viewport>
                  {maturityState.validDates.map((day) => (
                    <Select.Item key={day} value={day.toString()}>
                      Monday {day}
                    </Select.Item>
                  ))}
                </Select.Viewport>
              </Select.Content>
            </Select.Root>
          )}

          <Select.Root
            trigger={
              <Select.Trigger
                sx={{ variant: "forms.select.filter", position: "relative", flexGrow: 1, fontSize: 2 }}
              >
                {dayjs.months()[maturityState?.selectedMonth ?? 0]}
              </Select.Trigger>
            }
            value={maturityState.selectedMonth?.toString()}
            onValueChange={(v) =>
              dispatchMaturityAction({ type: ActionType.MonthUpdated, payload: Number.parseInt(v) })
            }
          >
            <Select.Content>
              <Select.Viewport>
                {maturityState.validMonths.map((month) => (
                  <Select.Item key={month} value={month.toString()}>
                    {dayjs.months()[month]}
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Root>

          <Select.Root
            trigger={
              <Select.Trigger
                sx={{
                  variant: "forms.select.filter",
                  position: "relative",
                  flexGrow: 1,
                  ml: 3,
                  fontSize: 2,
                }}
              >
                {maturityState.selectedYear?.toString()}
              </Select.Trigger>
            }
            value={maturityState.selectedYear?.toString()}
            onValueChange={(v) =>
              dispatchMaturityAction({ type: ActionType.YearUpdated, payload: Number.parseInt(v) })
            }
          >
            <Select.Content>
              <Select.Viewport>
                {maturityState.validYears.map((year) => (
                  <Select.Item key={year} value={year.toString()}>
                    {year}
                  </Select.Item>
                ))}
              </Select.Viewport>
            </Select.Content>
          </Select.Root>
        </div>

        <Accordion.Root sx={{ mt: 3 }} defaultValue={["params"]}>
          <Accordion.Item title="Adapter Params" value="params" ref={paramsAccordionRef}>
            <PreviewTx.Root>
              <PreviewTx.InfoRow
                title="Mode"
                value={selectedAdapter.mode === AdapterMode.Monthly ? "Monthly" : "Weekly"}
              />
              <PreviewTx.InfoRow
                title={`${selectedAdapter.minm > 0 ? "Min/" : ""}Max Maturity`}
                value={`${
                  selectedAdapter.minm > 0
                    ? `${dayjs.duration({ seconds: selectedAdapter.minm }).humanize()} - `
                    : ""
                }${dayjs.duration({ seconds: selectedAdapter.maxm }).humanize()}`}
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

        {showUnverifiedWarning && (
          <UnverifiedWarning checked={allowUnverified} onCheckedChange={toggleAllowUnverified} />
        )}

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
