/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Text, ThemeUIStyleObject } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import TokenIcon from "@/components/TokenIcon";
import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Button from "@/components/Button";
import IssuanceCap from "@/components/IssuanceCap";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as Select from "@/components/Select";
import * as PreviewTx from "@/components/PreviewTx";
import { TokenIconWithName, Addresses } from "@/components/pool/Shared";
import { useAllowance, useBalance, useBigNumberInput, useActiveSeries, useScale } from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { SeriesInitialized } from "@/types/models";
import useTransactionsStore from "@/stores/transactions";
import { tickerToTarget } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { MATURITY_FORMAT } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import { getTargetUnderlying, getTickerMetadata } from "@/lib/utils";
import { getContract } from "@/lib/contracts";
import { bnToEthers } from "@/lib/bignumber";
import { useMintPreview } from "@/lib/hooks/chain/divider";
import WithTooltip from "./WithTooltip";

const log = globalLog.getLogger("MintDialog.tsx");

interface MintDialogProps {
  ticker: string;
  sx?: ThemeUIStyleObject;
}

function getSeriesId(series: SeriesInitialized) {
  return `${series?.adapter}-${series?.maturity.unix()}`;
}

export default function MintDialog({ ticker, ...props }: MintDialogProps): JSX.Element {
  const { series: allSeries } = useActiveSeries(tickerToTarget(ticker));
  const [seriesIdx, setSeriesIdx] = useState(0);
  // We can assume there is at least one series with this target because
  // we can only open this dialog from this target's row in the trade page.
  const series = allSeries?.[seriesIdx];

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [targetAmount, targetAmountStr, handleTargetAmountChange, setTargetAmount] = useBigNumberInput();

  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series?.target, userAddress);
  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(series?.pt, userAddress);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(series?.yt, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address: series?.target, name: series?.targetName }, userAddress, undefined, {
    abi: "Divider",
  });
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const isPending = _isPending || isApprovalPending;

  const { scale } = useScale(series);
  const underlyingOut =
    series && scale && targetAmount.times(new BigNumber(1).minus(series.issuanceFee)).times(scale);

  // Even though we already compute the underlying out in the above lines,
  // we still need to check if the preview fails so that the user doesn't
  // trigger a tx that will revert.
  const preview = useMintPreview(
    series?.adapter,
    series?.maturity,
    targetAmount && targetDecimals ? { amount: targetAmount, decimals: targetDecimals } : undefined
  );

  const handleMaxClick = () => setTargetAmount(targetBalance);
  const handleValueChange = (newId: string) =>
    setSeriesIdx(allSeries?.findIndex((s) => getSeriesId(s) === newId) ?? 0);

  const { mutate } = useSWRConfig();
  const track = useTransactionsStore((state) => state.track);
  const handleMint = async () => {
    if (preview.error) return log.warn("couldn't mint because the preview failed.");
    if (!series) return log.warn("couldn't mint because the series couldn't be found.");
    toggleIsPending();

    log.debug(
      "Calling `divider.issue` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        tBal: targetAmount,
      })
    );

    const dividerContract = await getContract("Divider", true);

    track(
      () =>
        dividerContract.issue(
          series.adapter,
          series.maturity.unix(),
          bnToEthers(targetAmount, targetDecimals)
        ),
      `Mint PTs and YTs of adapter ${series.adapterMeta.number} and maturity ${series.maturity.format(
        MATURITY_FORMAT
      )}.`,
      `Sense was unable to mint PTs and YTs of adapter ${
        series.adapterMeta.number
      } and maturity ${series.maturity.format(MATURITY_FORMAT)}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutateTargetBalance();
          if (ptBalance && preview.uBal && targetDecimals)
            mutatePTBalance([ptBalance.plus(preview.uBal), targetDecimals]);
          if (ytBalance && preview.uBal && targetDecimals)
            mutateYTBalance([ytBalance.plus(preview.uBal), targetDecimals]);
        },
        error: (error) => log.error(`Error on issue tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const notEnoughBalance = !!targetBalance?.lt(targetAmount);
  const [defaultButtonText, buttonHandler, defaultButtonDisabled] = needsApproval
    ? [`Approve spending your ${series?.targetName}`, handleApprove, false]
    : [
        "Mint YTs & PTs",
        handleMint,
        targetAmount.isZero() || !targetBalance || notEnoughBalance || isPending || preview.error,
      ];

  const { balance: adapterTargetBalance } = useBalance(series?.target, series?.adapter);
  const exceedsIssuanceCap =
    series?.guarded &&
    series?.cap &&
    targetAmount &&
    targetAmount.plus(adapterTargetBalance ?? new BigNumber(0)).gt(series?.cap);

  const buttonText = exceedsIssuanceCap
    ? "Exceeds Issuance Cap"
    : preview.error
    ? "Preview Failed"
    : notEnoughBalance
    ? "Not enough balance"
    : defaultButtonText;

  const buttonDisabled = defaultButtonDisabled || isPending || notEnoughBalance || exceedsIssuanceCap;

  const bpi = useBreakpointIndex();
  const issuanceFeeRate = series?.issuanceFee.times(100).toFixed(2);

  return (
    <Dialog.Content
      aria-label="Mint PTs & YTs"
      onClick={(e) => {
        // This onClick handler is important! It prevents click events from
        // bubbling, which is needed in the rates page table since a click on the dialog
        // would bubble up and reach the table row, which would then trigger a navigation.
        e.stopPropagation();
      }}
      sx={{
        variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop",
        p: 4,
      }}
      {...props}
    >
      <Dialog.Header
        title="Mint PTs & YTs"
        description={
          <p>
            Mint PTs & YTs from{" "}
            <TokenIconWithName
              targetName={series?.targetName ?? ""}
              size={1.5}
              mr={1}
              fontSize={0}
              sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
            />{" "}
            . Sell YTs to lock in a fixed rate, and sell PTs to long the variable rate.
          </p>
        }
      />
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "medium",
          justifyContent: "space-between",
          mt: 5,
          py: 3,
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            flex: "none",
            fontSize: 0,
            py: 2,
            px: 3,
            color: "mutedNeutral",
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2, fontSize: 1 }}>Select Term</span>
        </Flex>
        <Select.Root
          defaultValue={series?.maturity.unix().toString()}
          value={series ? getSeriesId(series) : undefined}
          onValueChange={handleValueChange}
          trigger={
            <Select.Trigger
              disabled={series === undefined}
              sx={{
                variant: "forms.select.filter",
                pr: 3,
                bg: "transparent",
                "&:hover": { bg: "transparent" },
              }}
            >
              {series === undefined ? (
                <Skeleton width={80} />
              ) : (
                series?.maturity.format(MATURITY_FORMAT) ?? "---"
              )}
            </Select.Trigger>
          }
        >
          <Select.Content>
            {allSeries ? (
              allSeries.map((s: SeriesInitialized, idx: number) => (
                <Select.Item value={getSeriesId(s)} key={`${s.maturity.unix()}-${idx}`}>
                  {s.maturity.format(MATURITY_FORMAT)}
                </Select.Item>
              ))
            ) : (
              <Skeleton width={80} />
            )}
          </Select.Content>
        </Select.Root>
      </Flex>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Enter Amount
      </Heading>
      <Box mt={2}>
        <Input
          sx={{ pr: "9rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          disabled={isPending && needsApproval}
          data-testid="mint-input"
          labelRight={
            <Flex sx={{ alignItems: "center" }}>
              {series && (
                <TokenIcon
                  token={getTargetUnderlying(series.targetName) ?? series.targetName}
                  protocol={getTickerMetadata(series.targetName)?.icon}
                  scale={2}
                />
              )}
              <Text sx={{ pl: 2, fontSize: 2, fontWeight: "body" }}>{series?.targetName}</Text>
            </Flex>
          }
          after={
            isWalletConnected ? (
              <div>
                Balance: {targetBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!targetBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          value={targetAmountStr}
          onChange={handleTargetAmountChange}
        />
      </Box>

      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Output
      </Heading>
      <Box mt={2}>
        <Input
          aria-label="PTs & YTs out"
          id="pt-yt-out"
          variant="large"
          value={underlyingOut?.toFormat(4)}
          readOnly
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          labelRight="PTs & YTs"
        />
      </Box>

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
      {isWalletConnected ? (
        <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ gridTemplateColumns: "1fr 20rem auto auto" }}>
            <IssuanceCap series={series} />
            <PreviewTx.InfoRow title="Maturity" value={series?.maturity.format(MATURITY_FORMAT)} />
            <PreviewTx.InfoRow
              title={
                <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                  Issuance Fee
                </WithTooltip>
              }
              value={series ? issuanceFeeRate : <Skeleton width={65} />}
              unit="%"
            />
            <PreviewTx.Row
              title={`${series?.targetName} Balance`}
              unit={series?.targetName}
              oldValue={targetBalance}
              newValue={targetBalance?.minus(targetAmount) ?? new BigNumber(0)}
            />
            <PreviewTx.Row
              title={`PT Balance`}
              oldValue={ptBalance}
              newValue={ptBalance && underlyingOut ? ptBalance.plus(underlyingOut) : undefined}
            />
            <PreviewTx.Row
              title={`YT Balance`}
              oldValue={ytBalance}
              newValue={ytBalance && underlyingOut ? ytBalance.plus(underlyingOut) : undefined}
            />
          </PreviewTx.Root>
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {needsApproval ? `Authorize Sense to use your ${series?.targetName}` : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {exceedsIssuanceCap && (
        <Alert title="Exceeds issuance cap" variant="error" sx={{ mt: 2 }}>
          Your transaction would fail since Sense is currently under a guarded launch. Consider reducing the
          amount of tokens in.
        </Alert>
      )}

      <Box mt={4}>
        <Button
          variant="primaryLarge"
          onClick={buttonHandler}
          disabled={buttonDisabled}
          loading={isPending}
          error={exceedsIssuanceCap}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Addresses" value="addresses" sx={{ pt: 3 }}>
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={
                  series
                    ? [
                        { address: series.adapter, title: "Adapter" },
                        { address: series.target, title: "Target Token" },
                        { address: series.pt, title: "Principal Token" },
                        { address: series.yt, title: "Yield Token" },
                      ]
                    : []
                }
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
