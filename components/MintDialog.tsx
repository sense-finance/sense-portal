/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, ThemeUIStyleObject } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import Input from "@/components/Input";
import Button from "@/components/Button";
import IssuanceCap from "@/components/IssuanceCap";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as Select from "@/components/Select";
import * as PreviewTx from "@/components/PreviewTx";
import { TokenIconWithName, Addresses } from "@/components/pool/Shared";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useActiveSeries,
  useScale,
  useValidTokenTender,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { SeriesWithPool } from "@/types/models";
import useTransactionsStore from "@/stores/transactions";
import { getSeriesId, tickerToTarget } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { MATURITY_FORMAT } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import { formatAddress, getEtherscanLink } from "@/lib/utils";
import { getContract } from "@/lib/contracts";
import { bnToEthers } from "@/lib/bignumber";
import { useMintPreview } from "@/lib/hooks/chain/divider";
import WithTooltip from "./WithTooltip";
import { AdapterAndMaturityInfo } from "./rates/Shared";
import { MintFaq } from "./Faqs";
import TokenSelector from "./TokenSelector";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";
import { ethers } from "ethers";

const log = globalLog.getLogger("MintDialog.tsx");

interface MintDialogProps {
  ticker: string;
  sx?: ThemeUIStyleObject;
}

// Having these here until we merge permit2's PR.
interface GeneratePermit2Params {
  token: string;
  amount: ethers.BigNumber;
  spender: string;
  signer: ethers.Signer;
}

interface Permit2Message {
  permitted: {
    token: string;
    amount: ethers.BigNumber;
  };
  nonce: number;
  deadline: number;
}

export async function generatePermit({
  token,
  amount,
  spender,
  signer,
}: GeneratePermit2Params): Promise<[string, Permit2Message]> {
  return ["", { permitted: { token, amount }, nonce: 0, deadline: 0 }];
}

export default function MintDialog({ ticker, ...props }: MintDialogProps): JSX.Element {
  const { series: allSeries } = useActiveSeries(tickerToTarget(ticker));
  const [seriesIdx, setSeriesIdx] = useState(0);
  // We can assume there is at least one series with this target because
  // we can only open this dialog from this target's row in the trade page.
  const series = allSeries?.[seriesIdx];

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { tokens, mutate: mutateBalances } = useValidTokenTender(series, userAddress);
  function onTokenChange(val: string) {
    const idx = tokens.findIndex((t) => t.name === val);
    if (idx >= 0) setSelectedTokenIdx(idx);
  }
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(0);
  const selectedToken = tokens[selectedTokenIdx];

  const [tokenAmount, tokenAmountStr, handleTokenAmountChange, setTokenAmount] = useBigNumberInput();

  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(series?.pt, userAddress);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(series?.yt, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress, undefined, {
    abi: "Divider",
  });
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const isPending = _isPending || isApprovalPending;

  const isMintingFromTarget = selectedToken?.name === series?.targetName;
  const { scale } = useScale(series);
  const issuanceAfterFee = series && new BigNumber(1).minus(series.issuanceFee);
  const tokenOut =
    issuanceAfterFee &&
    scale &&
    (isMintingFromTarget
      ? tokenAmount.times(issuanceAfterFee)
      : tokenAmount.div(scale).times(issuanceAfterFee));
  const underlyingOut = tokenOut && (isMintingFromTarget ? tokenOut.times(scale) : tokenOut);

  // Even though we already compute the underlying out in the above lines,
  // we still need to check if the preview fails so that the user doesn't
  // trigger a tx that will revert.
  // TODO: This will have to change when we support zaps.
  const preview = useMintPreview(
    series?.adapter,
    series?.maturity,
    tokenAmount && selectedToken?.decimals
      ? { address: selectedToken.address, amount: tokenAmount, decimals: selectedToken?.decimals }
      : undefined
  );

  const handleMaxClick = () => setTokenAmount(selectedToken?.balance);
  const handleDateChange = (newId: string) =>
    setSeriesIdx(allSeries?.findIndex((s) => getSeriesId(s) === newId) ?? 0);

  const { mutate } = useSWRConfig();
  const track = useTransactionsStore((state) => state.track);
  const handleMint = async () => {
    if (preview.error) return log.warn("couldn't mint because the preview failed.");
    if (!series) return log.warn("couldn't mint because the series couldn't be found.");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.warn("couldn't mint because the user is not connected.");

    toggleIsPending();

    // For now, we only mint from target or underlying so the quote
    // is rather simple.
    const quote = {
      sellToken: selectedToken.address,
      buyToken: ethers.constants.AddressZero,
      allowanceTarget: ethers.constants.AddressZero,
      to: ethers.constants.AddressZero,
      data: "0x",
    };

    const peripheryContract = await getContract("Periphery", true);
    const [signature, message] = await generatePermit({
      token: selectedToken.address,
      amount: bnToEthers(tokenAmount, selectedToken.decimals),
      spender: peripheryContract.address,
      signer,
    });

    log.debug(
      "Calling `periphery.issue` with:",
      JSON.stringify({
        adapter: series.adapter,
        maturity: series.maturity.unix(),
        tBal: tokenAmount,
        userAddress,
        permit: { signature, message },
        quote,
      })
    );

    track(
      () =>
        peripheryContract.issue(
          series.adapter,
          series.maturity.unix(),
          bnToEthers(tokenAmount, selectedToken.decimals),
          userAddress,
          { signature, message },
          quote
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
          mutateBalances();
          if (ptBalance && preview.issued && series.decimals)
            mutatePTBalance([ptBalance.plus(preview.issued), new BigNumber(series.decimals)]);
          if (ytBalance && preview.issued && series.decimals)
            mutateYTBalance([ytBalance.plus(preview.issued), new BigNumber(series.decimals)]);
        },
        error: (error) => log.error(`Error on issue tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const { balance: adapterTargetBalance } = useBalance(series?.target, series?.adapter);

  const isWalletConnected = !!userAddress;
  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const notEnoughBalance = !!selectedToken?.balance?.lt(tokenAmount);
  const exceedsIssuanceCap =
    series?.guarded &&
    series?.cap &&
    tokenAmount &&
    adapterTargetBalance &&
    scale &&
    (isMintingFromTarget
      ? tokenAmount.plus(adapterTargetBalance).gt(series.cap)
      : tokenAmount.div(scale).plus(adapterTargetBalance).gt(series.cap));

  const buttonTextAfterApproval = exceedsIssuanceCap
    ? "Exceeds Issuance Cap"
    : notEnoughBalance
    ? "Not enough balance"
    : preview.error
    ? "Preview Failed"
    : "Mint YTs & PTs";
  const buttonDisabledAfterApproval =
    isPending ||
    exceedsIssuanceCap ||
    preview.error ||
    tokenAmount.isZero() ||
    !selectedToken?.balance ||
    notEnoughBalance ||
    isPending;

  const [buttonText, buttonHandler, buttonDisabled] = needsApproval
    ? [`Approve spending your ${selectedToken.name}`, handleApprove, isApprovalPending]
    : [buttonTextAfterApproval, handleMint, buttonDisabledAfterApproval];

  const buttonError = !needsApproval && !notEnoughBalance && (exceedsIssuanceCap || preview.error);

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
      <Heading
        as="h3"
        variant="styles.h3"
        sx={{
          mt: 3,
          color: "mutedNeutral",
        }}
      >
        Select Term
      </Heading>
      <Select.Root
        defaultValue={series ? getSeriesId(series) : undefined}
        value={series ? getSeriesId(series) : undefined}
        onValueChange={handleDateChange}
        trigger={
          <Select.Trigger
            disabled={series === undefined}
            sx={{
              variant: "forms.large",
              display: "flex",
              alignItems: "center",
              width: "100%",
              mt: 2,
              bg: "transparent",
              "&:hover": { bg: "transparent" },
            }}
          >
            <AdapterAndMaturityInfo series={series} />
          </Select.Trigger>
        }
      >
        <Select.Content>
          {allSeries ? (
            allSeries.map((s: SeriesWithPool) => (
              <Select.Item value={getSeriesId(s)} key={getSeriesId(s)} sx={{ pl: 2 }}>
                <AdapterAndMaturityInfo series={s} sx={{ pl: 3 }} />
              </Select.Item>
            ))
          ) : (
            <Skeleton width={80} />
          )}
        </Select.Content>
      </Select.Root>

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
            <TokenSelector
              value={selectedToken?.value}
              tokens={tokens}
              disabled={isPending}
              onChange={onTokenChange}
              sx={{ zIndex: 3 }}
            />
          }
          after={
            isWalletConnected ? (
              <div>
                Balance: {selectedToken?.balance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!selectedToken?.balance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          value={tokenAmountStr}
          onChange={handleTokenAmountChange}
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
          placeholder="0.0"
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
      <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
        <PreviewTx.Root sx={{ gridTemplateColumns: "1fr 20rem auto auto", width: "100%" }}>
          <IssuanceCap series={series} />
          <PreviewTx.InfoRow title="Maturity" value={series?.maturity.format(MATURITY_FORMAT)} />
          <PreviewTx.InfoRow
            title={
              <WithTooltip
                content={`The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship. The issuance fee rate for this series is ${
                  series ? issuanceFeeRate : <Skeleton width={65} />
                }%.`}
              >
                Issuance Fee
              </WithTooltip>
            }
            value={
              tokenAmount && series?.issuanceFee ? (
                tokenAmount.times(series?.issuanceFee).toFixed(3)
              ) : (
                <Skeleton width={65} />
              )
            }
            unit={selectedToken?.name}
          />
          {isWalletConnected ? (
            <>
              <PreviewTx.Row
                title={`${selectedToken?.name} Balance`}
                unit={selectedToken?.name}
                oldValue={selectedToken?.balance}
                newValue={selectedToken?.balance?.minus(tokenAmount) ?? new BigNumber(0)}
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
            </>
          ) : null}
          {series ? (
            <PreviewTx.InfoRow
              title="Adapter"
              value={
                <AdapterInfo
                  targetName={series.targetName}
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
          ) : null}
        </PreviewTx.Root>
      </Flex>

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
          error={buttonError}
        >
          {buttonText}
        </Button>
      </Box>

      <Box mt={4}>
        <Accordion.Root>
          <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
            <MintFaq />
          </Accordion.Item>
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
