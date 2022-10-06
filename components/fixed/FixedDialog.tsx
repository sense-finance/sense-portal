/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import Image from "next/image";
import { useSWRConfig } from "swr";
import { Box, Flex, Text, Heading } from "theme-ui";
import BigNumber from "bignumber.js";
import { useBreakpointIndex } from "@theme-ui/match-media";
import Skeleton from "react-loading-skeleton";

import Button from "@/components/Button";
import Input from "@/components/Input";
import TokenSelector from "@/components/TokenSelector";
import WithTooltip from "@/components/WithTooltip";
import * as Dialog from "@/components/Dialog";
import useAccountsStore from "@/stores/accounts";
import useTransactionsStore from "@/stores/transactions";
import {
  usePTPrice,
  SwapDirection,
  useBigNumberInput,
  useAllowance,
  useScale,
  useSwapToPTorYTPreview,
  useValidTokenTender,
  useImpliedRateChange,
  usePositions,
  useBalance,
} from "@/lib/hooks";
import { bnToEthers, percentageDiff } from "@/lib/bignumber";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import { chainApi } from "@/lib/api";

import globalLog from "@/lib/logger";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { DEFAULT_SLIPPAGE, PRICE_IMPACT_LIMIT_PC, MATURITY_FORMAT } from "@/lib/constants";
import { formatExtremeNumber } from "@/lib/utils";
import { Alert } from "@/components/Alert";
import SlippageOptions from "@/components/SlippageOptions";
import * as Accordion from "@/components/Accordion";
import { SeriesWithPool, WithImpliedRate } from "@/types/models";
import { PTsFaq } from "@/components/Faqs";
import * as Checkbox from "@/components/Checkbox";
import Icon from "@/components/Icon";

const log = globalLog.getLogger("FixedDialog.tsx");

interface FixedDialogProps {
  series: SeriesWithPool & WithImpliedRate;
}

const MIN_ACCEPTED = 0;

export default function FixedDialog({ series }: FixedDialogProps): JSX.Element {
  const bpi = useBreakpointIndex();
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);

  const targetName = series.targetName;
  const underlyingName = series.underlyingName;
  const { price: ptPerTarget } = usePTPrice({ series: series, direction: SwapDirection.FromTarget });
  const { price: targetPerPT } = usePTPrice({ series: series, direction: SwapDirection.ToTarget });
  const { balance: ptBalance, isValidating: ptBalanceIsValidating } = useBalance(series.pt, userAddress);

  const { scale } = useScale(series);
  const {
    positions,
    mutate: mutatePositions,
    isValidating: positionIsValidating,
  } = usePositions(userAddress, targetName, series.maturity);
  const hidePreview = positionIsValidating || ptBalanceIsValidating;
  const ptPosition = positions?.find((p) => p.kind === "pt");

  const [_isPending, toggleIsPending] = useReducer((prev) => !prev, false);
  const [allowUnverified, toggleAllowUnverified] = useReducer((prev) => !prev, false);
  const [amount, amountStr, onAmountChange, setAmount] = useBigNumberInput(new BigNumber(0));
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);

  const { tokens, mutate: mutateBalances } = useValidTokenTender(series, userAddress);
  function onTokenChange(val: string) {
    const idx = tokens.findIndex((t) => t.name === val);
    if (idx >= 0) setSelectedTokenIdx(idx);
  }
  const [selectedTokenIdx, setSelectedTokenIdx] = useState(1);
  const selectedToken = tokens[selectedTokenIdx];
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress);
  const isPending = _isPending || isApprovalPending;
  const { tokenOut: ptsToPurchase } = useSwapToPTorYTPreview(
    series.pool,
    series,
    amount,
    selectedToken,
    false
  );
  const enoughLiquidity = ptsToPurchase !== null;

  const isSwappingTarget = selectedToken.name === targetName;

  const ptPerToken =
    scale && ptPerTarget ? (isSwappingTarget ? ptPerTarget : ptPerTarget.div(scale)) : undefined;
  const tokenPerPT =
    scale && targetPerPT ? (isSwappingTarget ? targetPerPT : targetPerPT.times(scale)) : undefined;
  const effectivePtPerToken = amount.isZero() ? ptPerToken : ptsToPurchase && ptsToPurchase.div(amount);
  const effectiveTokenPerPT =
    ptsToPurchase && (ptsToPurchase.isZero() || amount.isZero() ? tokenPerPT : amount.div(ptsToPurchase));
  const effectiveImpreciseRate =
    effectiveTokenPerPT &&
    scale &&
    chainApi.getImpreciseImpliedRate(
      isSwappingTarget ? effectiveTokenPerPT.times(scale) : effectiveTokenPerPT,
      new BigNumber(1),
      series.maturity
    );
  const formattedEffectiveImpreciseRate =
    effectiveImpreciseRate === null
      ? "---"
      : effectiveImpreciseRate && formatExtremeNumber(effectiveImpreciseRate);
  const newPTBalance =
    ptBalance && ptsToPurchase && ptsToPurchase !== null ? ptBalance.plus(ptsToPurchase) : undefined;

  const spentAmount = scale && (isSwappingTarget ? amount.times(scale) : amount);
  const costBasis =
    positions && !ptPosition ? new BigNumber(0) : hidePreview ? undefined : ptPosition?.costBasis;
  const newCostBasis = costBasis?.plus(spentAmount ?? new BigNumber(0));
  const formattedPTAmount = ptsToPurchase && !ptsToPurchase.isZero() ? ptsToPurchase.toFormat(6) : "0.0";

  const targetDelta = isSwappingTarget ? amount : scale && amount.div(scale);
  const {
    impliedRateAfter,
    impliedRateBefore,
    mutate: mutateImpliedRate,
  } = useImpliedRateChange(series, series.pool, targetDelta, ptsToPurchase?.negated(), new BigNumber(0));
  const priceImpact =
    impliedRateBefore && impliedRateAfter && percentageDiff(impliedRateBefore, impliedRateAfter);
  const showImpactWarning = priceImpact?.gt(PRICE_IMPACT_LIMIT_PC);

  const oldProfit = costBasis?.isZero()
    ? new BigNumber(0)
    : costBasis && ptBalance?.div(costBasis).minus(1).times(100);
  const newProfit = newCostBasis?.isZero()
    ? new BigNumber(0)
    : newCostBasis && newPTBalance?.div(newCostBasis).minus(1).times(100);

  const oldYield = costBasis && ptBalance?.minus(costBasis);
  const newYield = costBasis && newCostBasis && newPTBalance?.minus(newCostBasis);

  const handleMaxClick = () => {
    setAmount(selectedToken.balance);
  };

  const track = useTransactionsStore((state) => state.track);
  const { mutate } = useSWRConfig();
  const handleBuy = async () => {
    toggleIsPending();

    const periphery = await getContract("Periphery", true);
    const adapter = await getContractByAddressAndAbi(series.adapter, "BaseAdapter");
    const swapForPTs = isSwappingTarget ? periphery.swapTargetForPTs : periphery.swapUnderlyingForPTs;

    log.debug(
      `Calling \`Periphery.${isSwappingTarget ? "swapTargetForPTs" : "swapUnderlyingForPTs"}\` with:`,
      JSON.stringify({
        adapter: adapter.address,
        maturity: series.maturity.unix(),
        amount: bnToEthers(amount, selectedToken.decimals).toString(),
        minAccepted: MIN_ACCEPTED,
      })
    );

    track(
      () =>
        swapForPTs(
          adapter.address,
          series.maturity.unix(),
          bnToEthers(amount, selectedToken.decimals),
          MIN_ACCEPTED
        ),
      `Swap ${amount.toFormat(6)} ${selectedToken.name} for PTs.`,
      `Sense was unable to swap ${amount.toFormat(6)} ${selectedToken.name} for PTs.`,
      {
        mined: () => {
          mutateBalances();
          mutatePositions();
          mutateImpliedRate();
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${targetName}`);
          mutate(`${userAddress}/history/swaps`);
        },
        error: (error) => log.error(`Error on buy Principal Token tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const isApproved = isWalletConnected && allowance && allowance.gt(0);
  const unverifiedAdapter = !series.adapterMeta.verified;
  const showUnverifiedWarning = isWalletConnected && isApproved && series.permissionless && unverifiedAdapter;
  const canBuy =
    !isPending &&
    isApproved &&
    amount.gt(0) &&
    selectedToken.balance &&
    amount.lte(selectedToken.balance) &&
    enoughLiquidity &&
    ptsToPurchase;
  const buttonDisabled = !canBuy || (unverifiedAdapter && !allowUnverified);

  return (
    <Dialog.Content
      aria-label="open fixed rate"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", maxWidth: "46rem" }),
        p: 2,
        borderRadius: "medium",
      }}
    >
      <Dialog.Header
        sx={{ p: 3 }}
        title="Buy PTs"
        description={
          <>
            <p>
              Buy <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs and hold them until
              maturity to earn a fixed APY in {series.underlyingName}.
            </p>
            <p>
              At or after maturity, redeem <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} />{" "}
              PTs to realize the fixed APY.
            </p>
            <p>
              Optional: You can sell <Image alt="" src="/images/tokens/pt.svg" width={12} height={12} /> PTs
              before maturity, but your real APY could be higher/lower than your original fixed APY.
            </p>
          </>
        }
        topLeftSlot={
          <SettingsMenu content={<SlippageOptions slippage={slippage} onSlippageChange={setSlippage} />} />
        }
      />

      <Flex sx={{ flexDirection: "column", px: 3, pb: 3 }}>
        <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral" }}>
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
              {series.maturity.format(MATURITY_FORMAT)}
            </Text>
            <Text sx={{ color: "highlightNeutral" }}>{series.maturity.fromNow(true)}</Text>
          </div>
          <Text sx={{ fontSize: 4 }}>
            {formattedEffectiveImpreciseRate !== undefined ? (
              formattedEffectiveImpreciseRate
            ) : (
              <Skeleton width={60} height={20} sx={{ mx: 1 }} />
            )}
            % APY
          </Text>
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
            labelRight={
              <TokenSelector
                value={selectedToken.value}
                tokens={tokens}
                disabled={isPending}
                onChange={onTokenChange}
                sx={{ zIndex: 3 }}
              />
            }
            value={amountStr}
            onChange={onAmountChange}
            after={
              isWalletConnected ? (
                <div>
                  Balance: {selectedToken.balance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                  <Button variant="link" disabled={!selectedToken.balance} onClick={handleMaxClick}>
                    MAX
                  </Button>
                </div>
              ) : (
                "Connect your wallet."
              )
            }
          />
        </Box>
        <Flex
          sx={{
            justifyContent: "center",
          }}
        >
          <span
            sx={{
              display: "inline-flex",
              alignItems: "center",
              color: "neutral",
              py: 2,
              fontFamily: "body",
              fontSize: 1,
            }}
          >
            {enoughLiquidity && (
              <>
                1 {selectedToken.name} ={" "}
                {effectivePtPerToken ? (
                  effectivePtPerToken.toFormat(6)
                ) : (
                  <Skeleton width={30} sx={{ mx: 1 }} />
                )}{" "}
                {targetName} PTs
              </>
            )}
          </span>
        </Flex>

        <Input
          id="token-input"
          variant="large"
          value={formattedPTAmount}
          readOnly
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          labelRight="PTs to purchase"
        />

        {enoughLiquidity && (
          <div
            sx={{
              mt: 4,
              py: 3,
              borderTop: "0.1rem solid",
              borderBottom: "0.1rem solid",
              borderColor: "border",
            }}
          >
            <Heading as="h3" variant="styles.h3" sx={{ color: "mutedNeutral" }}>
              Review Transaction
            </Heading>

            <PreviewTx.Root sx={{ mt: 3 }}>
              <PreviewTx.InfoRow title="Maturity" value={series.maturity.format(MATURITY_FORMAT)} />
              <PreviewTx.Row
                title={`${selectedToken.name} Balance`}
                oldValue={selectedToken.balance}
                newValue={selectedToken.balance?.minus(amount)}
                unit={selectedToken.name}
              />
              <PreviewTx.Row
                title="PT Balance"
                unit={`sP-${targetName}`}
                oldValue={ptBalance}
                newValue={newPTBalance}
              />
              <PreviewTx.InfoRow
                title={
                  <WithTooltip
                    content={`Earned on your principal investment in ${series.underlyingName} if your PTs are held until maturity`}
                  >
                    Fixed APY
                  </WithTooltip>
                }
                value={
                  effectiveImpreciseRate === null
                    ? "---"
                    : effectiveImpreciseRate
                    ? formatExtremeNumber(effectiveImpreciseRate)
                    : undefined
                }
                unit="%"
              />
              <PreviewTx.Row
                title={
                  <WithTooltip content="The impact your trade has on the market APY of this Space pool">
                    Market APY
                  </WithTooltip>
                }
                unit={"%"}
                oldValue={impliedRateBefore?.dp(3)}
                newValue={impliedRateAfter?.dp(3)}
                hideFullValue
                ignoreValueColor
              />
              <PreviewTx.Row
                title={
                  <WithTooltip
                    content={`The amount of ${series.underlyingName} returned from redeeming ${
                      series.targetName
                    } your PTs on or after its maturity. (${series.maturity.format(MATURITY_FORMAT)})`}
                  >
                    Position At Maturity
                  </WithTooltip>
                }
                unit={underlyingName}
                oldValue={ptBalance}
                newValue={newPTBalance}
              />
              <PreviewTx.Row
                title={
                  <WithTooltip
                    content={`The amount of yield to earn if all your PTs are held until maturity. (${series.maturity.format(
                      MATURITY_FORMAT
                    )})`}
                  >
                    Yield at Maturity
                  </WithTooltip>
                }
                unit={underlyingName}
                oldValue={oldYield}
                newValue={newYield}
                obfuscate={ptPosition?.hasTransfers}
                obfuscateReason="We do not currently support yield calculations for positions where PTs have been sourced externally or transferred out."
              />
              <PreviewTx.Row
                title={
                  <WithTooltip
                    content={`Your total PnL if all your PTs are held until maturity. (${series.maturity.format(
                      MATURITY_FORMAT
                    )})`}
                  >
                    Total PnL at Maturity
                  </WithTooltip>
                }
                unit="%"
                oldValue={oldProfit}
                newValue={newProfit}
                obfuscate={ptPosition?.hasTransfers}
                obfuscateReason="We do not currently support profit calculations for positions where PTs have been sourced externally or transferred out."
              />
            </PreviewTx.Root>
          </div>
        )}

        {showUnverifiedWarning && (
          <Alert title="Trade at your own risk!" variant="warning" sx={{ mt: 2 }}>
            This is an unverified adapter. Anyone can create an adapter, including fake versions of existing
            adapters that claim to represent projects.
            <Flex sx={{ mt: 1, alignItems: "center" }}>
              <Checkbox.Root
                id="unverified-checkbox"
                onCheckedChange={toggleAllowUnverified}
                checked={allowUnverified}
                sx={{
                  width: "2.0rem",
                  height: "2.0rem",
                  border: "solid 0.1rem transparent",
                  "&:hover": {
                    border: (theme) => `solid 0.1rem ${theme?.colors?.warning}`,
                    boxShadow: "none",
                  },
                }}
              >
                <Checkbox.Indicator asChild>
                  <Icon name="check" sx={{ color: "warning" }} />
                </Checkbox.Indicator>
              </Checkbox.Root>
              <label htmlFor="unverified-checkbox" sx={{ pl: 2, lineHeight: 2 }}>
                I understand the risks.
              </label>
            </Flex>
          </Alert>
        )}

        {showImpactWarning && (
          <Alert title="High price impact" variant="warning" sx={{ mt: 2 }}>
            Your transaction will impact the implied rate by {priceImpact?.toFormat(2)}%. Consider trading
            with a smaller amount.
          </Alert>
        )}

        <Button
          variant="primaryLarge"
          onClick={handleBuy}
          disabled={buttonDisabled}
          loading={isApproved && isPending}
          sx={{
            mt: 4,
            backgroundColor: unverifiedAdapter && !buttonDisabled ? "warning" : undefined,
            "&:hover": unverifiedAdapter && !buttonDisabled ? { backgroundColor: "mutedWarning" } : undefined,
          }}
        >
          {enoughLiquidity ? "Buy" : "Not enough liquidity"}
        </Button>
        {!isApproved ? (
          <Button
            variant="primaryLarge"
            onClick={handleApprove}
            disabled={isPending}
            loading={isPending}
            sx={{
              mt: 2,
            }}
          >
            Approve spending your {selectedToken.name}
          </Button>
        ) : null}

        <Box mt={4}>
          <Accordion.Root>
            <Accordion.Item title="Yield source, risks, and FAQs" value="faqs">
              <PTsFaq />
            </Accordion.Item>
          </Accordion.Root>
        </Box>
      </Flex>
    </Dialog.Content>
  );
}
