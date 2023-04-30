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
  ActiveSeriesResponse,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { SeriesWithPool, Token } from "@/types/models";
import useTransactionsStore from "@/stores/transactions";
import { getSeriesId, tickerToTarget } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { MATURITY_FORMAT } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import { formatAddress, getEtherscanLink } from "@/lib/utils";
import { getContract } from "@/lib/contracts";
import { bnToEthers } from "@/lib/bignumber";
import { useMintPreview } from "@/lib/hooks/chain/periphery";
import WithTooltip from "./WithTooltip";
import { AdapterAndMaturityInfo } from "./rates/Shared";
import { MintFaq } from "./Faqs";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import ExternalLink from "@/components/ExternalLink";
import { generatePermit } from "@/lib/permit2";
import { getSellQuote } from "@/lib/api/quotes";
import { isLeft } from "@/lib/either";
import { getAddress } from "ethers/lib/utils";
import { CurrencySelector } from "./CurrencySelector";

const log = globalLog.getLogger("MintDialog.tsx");

interface MintDialogProps {
  ticker: string;
  sx?: ThemeUIStyleObject;
}

export default function MintDialog({ ticker, ...props }: MintDialogProps): JSX.Element | null {
  const { series: allSeries } = useActiveSeries(tickerToTarget(ticker));
  return allSeries ? <MintDialogInner {...props} allSeries={allSeries} /> : null;
}

interface MintDialogInnerProps {
  allSeries: ActiveSeriesResponse;
  sx?: ThemeUIStyleObject;
}

function MintDialogInner({ allSeries, ...props }: MintDialogInnerProps): JSX.Element {
  const [seriesIdx, setSeriesIdx] = useState(0);
  // We can assume there is at least one series with this target because
  // we can only open this dialog from this target's row in the trade page.
  const selectedSeries = allSeries?.[seriesIdx];

  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const { tokens, mutate: mutateBalances } = useValidTokenTender(selectedSeries, userAddress);
  const [selectedToken, setSelectedToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(selectedSeries.underlying),
    name: selectedSeries.underlyingName,
    symbol: selectedSeries.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setSelectedToken(token);
  };

  const [tokenAmount, tokenAmountStr, handleTokenAmountChange, setTokenAmount] = useBigNumberInput();

  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(selectedSeries?.pt, userAddress);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(selectedSeries?.yt, userAddress);
  const {
    balance: selectedTokenBalance,
    mutate: mutateSelectedTokenBalance,
    decimals: selectedTokenDecimals,
  } = useBalance(selectedSeries ? selectedToken.address : undefined, userAddress);
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress);
  const [_isPending, toggleIsPending] = useReducer((prevPending) => !prevPending, false);
  const isPending = _isPending || isApprovalPending;

  const isMintingFromTarget = selectedToken?.name === selectedSeries?.targetName;
  const { scale } = useScale(selectedSeries);
  const issuanceAfterFee = selectedSeries && new BigNumber(1).minus(selectedSeries.issuanceFee);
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
  const preview = useMintPreview(
    selectedSeries,
    tokenAmount && selectedTokenDecimals && selectedTokenBalance
      ? { address: selectedToken.address, amount: tokenAmount, decimals: selectedTokenDecimals }
      : undefined
  );

  const handleMaxClick = () => setTokenAmount(selectedTokenBalance);
  const handleDateChange = (newId: string) =>
    setSeriesIdx(allSeries?.findIndex((s) => getSeriesId(s) === newId) ?? 0);

  const { mutate } = useSWRConfig();
  const track = useTransactionsStore((state) => state.track);
  const handleMint = async () => {
    if (preview.error) return log.error("Couldn't mint because the preview failed.");
    if (!selectedSeries) return log.error("Couldn't mint because the series couldn't be found.");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't mint because the user is not connected.");

    toggleIsPending();

    const amountIn = bnToEthers(tokenAmount, selectedTokenDecimals);
    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: selectedSeries.underlying, target: selectedSeries.target },
      sellToken: selectedToken.address,
      sellAmount: amountIn.toString(),
    });
    if (isLeft(quoteEither)) {
      toggleIsPending();
      return log.error(`Couldn't mint because fetching the quote failed. ${quoteEither.left}`);
    }

    const peripheryContract = await getContract("Periphery", true);
    const permit = await generatePermit({
      tokens: [selectedToken.address],
      amount: amountIn,
      spender: peripheryContract.address,
      signer,
    });

    log.debug(
      "Calling `periphery.issue` with:",
      JSON.stringify({
        adapter: selectedSeries.adapter,
        maturity: selectedSeries.maturity.unix(),
        tBal: tokenAmount,
        userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        peripheryContract.issue(
          selectedSeries.adapter,
          selectedSeries.maturity.unix(),
          amountIn,
          userAddress,
          permit,
          quoteEither.right
        ),
      `Mint PTs and YTs of adapter ${
        selectedSeries.adapterMeta.number
      } and maturity ${selectedSeries.maturity.format(MATURITY_FORMAT)}.`,
      `Sense was unable to mint PTs and YTs of adapter ${
        selectedSeries.adapterMeta.number
      } and maturity ${selectedSeries.maturity.format(MATURITY_FORMAT)}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${selectedSeries.targetName}`);
          mutateBalances();
          mutateSelectedTokenBalance();
          if (ptBalance && preview.issued && selectedSeries.decimals)
            mutatePTBalance([ptBalance.plus(preview.issued), new BigNumber(selectedSeries.decimals)]);
          if (ytBalance && preview.issued && selectedSeries.decimals)
            mutateYTBalance([ytBalance.plus(preview.issued), new BigNumber(selectedSeries.decimals)]);
        },
        error: (error) => log.error(`Error on issue tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const { balance: adapterTargetBalance } = useBalance(selectedSeries?.target, selectedSeries?.adapter);

  const isWalletConnected = !!userAddress;
  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const notEnoughBalance = !!selectedTokenBalance?.lt(tokenAmount);
  const exceedsIssuanceCap =
    selectedSeries?.guarded &&
    selectedSeries?.cap &&
    tokenAmount &&
    adapterTargetBalance &&
    scale &&
    (isMintingFromTarget
      ? tokenAmount.plus(adapterTargetBalance).gt(selectedSeries.cap)
      : tokenAmount.div(scale).plus(adapterTargetBalance).gt(selectedSeries.cap));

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
    !selectedTokenBalance ||
    notEnoughBalance ||
    isPending;

  const [buttonText, buttonHandler, buttonDisabled] = needsApproval
    ? [`Approve spending your ${selectedToken.name}`, handleApprove, isApprovalPending]
    : [buttonTextAfterApproval, handleMint, buttonDisabledAfterApproval];

  const buttonError = !needsApproval && !notEnoughBalance && (exceedsIssuanceCap || preview.error);

  const bpi = useBreakpointIndex();
  const issuanceFeeRate = selectedSeries?.issuanceFee.times(100).toFixed(2);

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
              targetName={selectedSeries?.targetName ?? ""}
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
        defaultValue={selectedSeries ? getSeriesId(selectedSeries) : undefined}
        value={selectedSeries ? getSeriesId(selectedSeries) : undefined}
        onValueChange={handleDateChange}
        trigger={
          <Select.Trigger
            disabled={selectedSeries === undefined}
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
            <AdapterAndMaturityInfo series={selectedSeries} />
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
            selectedSeries && tokens ? (
              <CurrencySelector
                onCurrencySelect={handleCurrencySelect}
                defaultSelectedCurrency={selectedToken}
                extraCurrencies={
                  {
                    [getAddress(tokens[0].address)]: tokens[0],
                    [getAddress(tokens[1].address)]: tokens[1],
                  } as Record<string, Token>
                }
              />
            ) : (
              <Skeleton width={30} />
            )
          }
          after={
            isWalletConnected ? (
              <div>
                Balance: {selectedTokenBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!selectedTokenBalance} onClick={handleMaxClick}>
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
          <IssuanceCap series={selectedSeries} />
          <PreviewTx.InfoRow title="Maturity" value={selectedSeries?.maturity.format(MATURITY_FORMAT)} />
          <PreviewTx.InfoRow
            title={
              <WithTooltip
                content={`The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship. The issuance fee rate for this series is ${
                  selectedSeries ? issuanceFeeRate : <Skeleton width={65} />
                }%.`}
              >
                Issuance Fee
              </WithTooltip>
            }
            value={
              tokenAmount && selectedSeries?.issuanceFee ? (
                tokenAmount.times(selectedSeries?.issuanceFee).toFixed(3)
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
                oldValue={selectedTokenBalance}
                newValue={selectedTokenBalance?.minus(tokenAmount) ?? new BigNumber(0)}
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
          {selectedSeries ? (
            <PreviewTx.InfoRow
              title="Adapter"
              value={
                <AdapterInfo
                  targetName={selectedSeries.targetName}
                  number={selectedSeries.adapterMeta.number}
                  verified={selectedSeries.adapterMeta.verified}
                  deployer={
                    <ExternalLink
                      href={getEtherscanLink(getNetwork(), selectedSeries.adapterMeta.deployer, "address")}
                    >
                      {formatAddress(selectedSeries.adapterMeta.deployer)}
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
                  selectedSeries
                    ? [
                        { address: selectedSeries.adapter, title: "Adapter" },
                        { address: selectedSeries.target, title: "Target Token" },
                        { address: selectedSeries.pt, title: "Principal Token" },
                        { address: selectedSeries.yt, title: "Yield Token" },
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
