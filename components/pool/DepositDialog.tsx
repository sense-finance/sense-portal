/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Text } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import Icon from "@/components/Icon";
import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import IssuanceCap from "@/components/IssuanceCap";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { PoolStat, DialogProps, TokenIconWithName, Addresses } from "@/components/pool/Shared";
import SlippageOptions from "@/components/SlippageOptions";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useSwapFee,
  useScale,
  usePoolLiquidity,
  useDepositLiquidityPreview,
  useTotalSupply,
  useValidTokenTender,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { RLV, Token } from "@/types/models";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers } from "@/lib/bignumber";
import {
  bigNumberKFormat,
  formatAddress,
  formatTargetSymbol,
  getEtherscanLink,
  isMorphoToken,
} from "@/lib/utils";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, UNSET_MATURITY_IN_SECONDS } from "@/lib/constants";
import { Alert } from "@/components/Alert";
import { getRLVKind, getTargetForIssuance } from "@/lib/api/chain";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { getSellQuote } from "../../lib/api/quotes";
import { isLeft } from "../../lib/either";
import { generatePermit } from "../../lib/permit2";
import { getAddress } from "ethers/lib/utils";
import { CurrencySelector } from "../CurrencySelector";

const log = globalLog.getLogger("DepositDialog.tsx");

interface DepositDialogProps extends Omit<DialogProps, "pool"> {
  pool: DialogProps["pool"] & { rlv: RLV };
}

export default function DepositDialog({ pool, series, ...props }: DepositDialogProps): JSX.Element {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const { tokens, mutate: mutateBalances } = useValidTokenTender(series, userAddress);
  const [selectedToken, setSelectedToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(series.underlying),
    name: series.underlyingName,
    symbol: series.underlyingName,
  });
  const [
    selectedTokenAmount,
    selectedTokenAmountStr,
    handleSelectedTokenAmountChange,
    setSelectedTokenAmount,
  ] = useBigNumberInput(new BigNumber(0));
  const { scale } = useScale(series);
  const isSwappingTarget = selectedToken.address.toLowerCase() === series.target.toLowerCase();
  const targetAmountIn = scale && (isSwappingTarget ? selectedTokenAmount : selectedTokenAmount.div(scale));
  const {
    balance: selectedTokenBalance,
    decimals: selectedTokenDecimals,
    mutate: mutateSelectedTokenBalance,
  } = useBalance(selectedToken.address, userAddress);
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setSelectedToken(token);
  };

  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    series.adapterMeta.verified
  );
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance(selectedToken, userAddress);
  const [_isPending, toggleIsPending] = useReducer((prev) => !prev, false);
  const isPending = _isPending || isApprovalPending;

  const { totalSupply: arShareTotalSupply, mutate: mutateTotalSupply } = useTotalSupply(pool.rlv.address);
  const preview = useDepositLiquidityPreview(pool, series, targetAmountIn);
  const {
    balance: arShareBalance,
    decimals: arShareDecimals,
    mutate: mutateARShareBalance,
  } = useBalance(pool.rlv.address, userAddress);
  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);

  const handleMaxClick = () => setSelectedTokenAmount(selectedTokenBalance);

  const { mutate } = useSWRConfig();
  const track = useTransactionsStore((state) => state.track);
  const handleAddingLiquidity = async () => {
    if (!preview.shares) return log.error("Couldn't deposit liquidity: unknown amount of rlv shares out");

    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer) return log.error("Couldn't deposit liquidity: the user is not connected.");
    toggleIsPending();

    const amountIn = bnToEthers(selectedTokenAmount, selectedTokenDecimals);
    const quoteEither = await getSellQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      sellToken: selectedToken.address,
      sellAmount: amountIn.toString(),
      slippagePercentage: slippage / 100,
    });
    if (isLeft(quoteEither)) {
      toggleIsPending();
      return log.error(`Cannot deposit liquidity: Couldn't generate a quote. ${quoteEither.left}`);
    }

    const rollingLiquidityVault = await getContractByAddressAndAbi(pool.rlv.address, "AutoRoller", true);
    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const balance = await rollingLiquidityVault.balanceOf(userAddress);
    console.log("0xeb9e7e1f892bb2931e8c319d6f10fdf147090818", balance.toString(), series);

    const permit = await generatePermit({
      tokens: [selectedToken.address],
      amount: amountIn,
      spender: rollerPeripheryContract.address,
      signer,
    });

    const minSharesOut = bnToEthers(preview.shares.times(1 - slippage / 100), arShareDecimals);

    log.error(
      "Calling `rollerPeriphery.deposit` with:",
      JSON.stringify({
        rlv: rollingLiquidityVault.address,
        amountIn: amountIn.toString(),
        receiver: userAddress,
        minSharesOut: minSharesOut.toString(),
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      () =>
        rollerPeripheryContract.deposit(
          rollingLiquidityVault.address,
          amountIn,
          userAddress,
          minSharesOut,
          permit,
          quoteEither.right
        ),
      `Add liquidity to the Rolling Liquidity Vault ${formatTargetSymbol(
        selectedToken.name
      )}-sRLV with ${selectedTokenAmount} of ${formatTargetSymbol(selectedToken.name)}.`,
      `Sense was unable to add liquidity to the Rolling Liquidity Vault ${formatTargetSymbol(
        selectedToken.name
      )}-sRLV with ${selectedTokenAmount} of ${formatTargetSymbol(selectedToken.name)}.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutate(`${userAddress}/history/swaps`);
          mutatePoolLiquidity();
          mutateBalances();
          mutateARShareBalance();
          mutateTotalSupply();
          mutateSelectedTokenBalance();
        },
        error: (error) => log.error(`Error on deposit liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsPending,
      }
    );
  };

  const isWalletConnected = !!userAddress;
  const needsApproval = allowance?.isEqualTo(0) && isWalletConnected;
  const notEnoughBalance = !!selectedTokenBalance?.lt(selectedTokenAmount);
  const [defaultButtonText, buttonHandler, defaultButtonDisabled] = needsApproval
    ? [`Approve spending your ${formatTargetSymbol(selectedToken.name)}`, handleApprove, false]
    : [
        "Add Liquidity",
        handleAddingLiquidity,
        selectedTokenAmount.isZero() ||
          !selectedTokenBalance ||
          notEnoughBalance ||
          isPending ||
          !preview.shares,
      ];

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);

  const {
    targetBalance: poolTargetBalance,
    pTBalance: poolPTBalance,
    mutate: mutatePoolLiquidity,
  } = usePoolLiquidity(series, pool);

  const targetForIssuance =
    scale &&
    poolPTBalance &&
    poolTargetBalance &&
    targetAmountIn &&
    getTargetForIssuance({
      issuanceFee: series.issuanceFee,
      targetAmount: targetAmountIn,
      scale,
      targetBalance: poolTargetBalance,
      pTBalance: poolPTBalance,
    });

  const { balance: adapterTargetBalance } = useBalance(series.target, series.adapter);
  const exceedsIssuanceCap =
    series.guarded &&
    series.cap &&
    targetForIssuance &&
    targetForIssuance.plus(adapterTargetBalance ?? new BigNumber(0)).gt(series.cap);

  const buttonText = exceedsIssuanceCap
    ? "Exceeds Issuance Cap"
    : notEnoughBalance
    ? "Not enough balance"
    : defaultButtonText;

  const newARShareBalance = preview.shares && arShareBalance?.plus(preview.shares);
  const currentRelativeShare =
    arShareBalance && arShareTotalSupply && !arShareTotalSupply.isZero()
      ? arShareBalance.div(arShareTotalSupply).times(100)
      : new BigNumber(0);
  const previewTotalSupply = preview.shares && arShareTotalSupply?.plus(preview.shares);
  const newRelativeShare =
    newARShareBalance && previewTotalSupply
      ? newARShareBalance.div(previewTotalSupply).times(100)
      : currentRelativeShare;

  const bpi = useBreakpointIndex();
  const rlvKind = pool.rlv.targetDurationMonths ? getRLVKind(pool.rlv.targetDurationMonths) : null;
  const buttonDisabled =
    defaultButtonDisabled || isPending || notEnoughBalance || exceedsIssuanceCap || disableActions;

  return (
    <Dialog.Content
      aria-label="Add Liquidity"
      sx={{
        variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop",
        p: 4,
      }}
      {...props}
    >
      <Dialog.Header
        title={
          <Flex sx={{ alignItems: "center" }}>
            <Tooltip flex content="Rolling Liquidity Vault (RLV)" side="top" sx={{ px: 3, py: 2 }}>
              <Icon data-testid="rlv-icon" name="rlv" size="2.4rem" />
            </Tooltip>
            <span sx={{ pl: 2 }}>Add liquidity</span>
          </Flex>
        }
        description={
          <>
            <p>
              Supply liquidity to the {rlvKind}{" "}
              <TokenIconWithName
                targetName={series.targetName}
                size={1.5}
                mr={1}
                fontSize={0}
                sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
              />{" "}
              RLV and earn variable APY in {series.underlyingName}.
            </p>
            <p>Withdraw during the cooldown phase to minimize impermanent loss and slippage.</p>
            <p>You can remove liquidity at any time.</p>
            <ExternalLink
              href="https://docs.sense.finance/docs/use-cases/#providing-liquidity"
              sx={{ color: "primary", fontFamily: "body" }}
            >
              Read how
            </ExternalLink>
            {isMorphoToken(series.targetName) ? (
              <>
                <p>
                  For the moment, you must source the Morpho Target assets yourself before depositing. Click
                  the following link for more on how to do that.
                </p>
                <ExternalLink
                  href="https://developers.morpho.xyz/interact-with-morpho/erc-4626-vaults/how-to-get-ma-mctoken"
                  sx={{ color: "primary", fontFamily: "body" }}
                >
                  How to get ma/mcTokens
                </ExternalLink>
              </>
            ) : null}
          </>
        }
        topLeftSlot={
          <SettingsMenu
            content={
              <SlippageOptions
                slippage={slippage}
                onSlippageChange={setSlippage}
                sx={{ justifyContent: "space-between" }}
              />
            }
          />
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
        Enter Amount
      </Heading>
      <Box mt={2}>
        <Input
          sx={{ pr: "14rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          disabled={isPending && needsApproval}
          labelRight={
            series && tokens ? (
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
          value={selectedTokenAmountStr}
          onChange={handleSelectedTokenAmountChange}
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
      {isWalletConnected && !needsApproval ? (
        <Flex sx={{ pt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ gridTemplateColumns: "1fr 20rem auto auto" }}>
            <IssuanceCap series={series} />
            <PreviewTx.Row
              title={"RLV Share Balance"}
              oldValue={arShareBalance}
              newValue={newARShareBalance}
            />
            <PreviewTx.Row
              title={"Relative Share"}
              unit={"%"}
              oldValue={currentRelativeShare}
              newValue={newRelativeShare}
            />
            <PreviewTx.Row
              title={`${formatTargetSymbol(selectedToken.name)} Balance`}
              oldValue={selectedTokenBalance}
              newValue={selectedTokenBalance?.minus(selectedTokenAmount) ?? new BigNumber(0)}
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
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {needsApproval
              ? `Authorize Sense to use your ${formatTargetSymbol(selectedToken.name)}`
              : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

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
          <Accordion.Item title="Stats" value="stats">
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <PoolStat
                title="TVL"
                value={
                  pool.tvl === null ? (
                    `N/A`
                  ) : pool.tvl ? (
                    `$${bigNumberKFormat(pool.tvl)}`
                  ) : (
                    <Skeleton width={50} />
                  )
                }
              />
              {!series.maturity.isSame(UNSET_MATURITY_IN_SECONDS) && (
                <PoolStat
                  title={
                    <WithTooltip content="Maturity is the date (00:00 UTC) that Spaces' Principal Tokens mature, after which Space LPs can exit their liquidity position with principal protection.">
                      Maturity
                    </WithTooltip>
                  }
                  value={series.maturity.format(MATURITY_FORMAT)}
                />
              )}
              <PoolStat
                title={
                  <WithTooltip content="Cooldown is the period of time after which a settled RLV can be rolled. During cooldown, liquidity providers can redeem their liquidity into target without slippage.">
                    Cooldown
                  </WithTooltip>
                }
                value={`${pool.rlv.cooldown.humanize()} after maturity`}
              />
              <PoolStat
                title={
                  <WithTooltip
                    content={
                      <>
                        The swap fee of Space.
                        <br />
                        <br />
                        This fee is deduced from the amount of future yield implied by a Principal Token,{" "}
                        <strong>NOT</strong> the volume of a trade.
                        <br />
                        <br />
                        For example, let&apos;s assume a fee of ~5%. Before a trade, the Principal Token price
                        implies a 10% fixed APY, then when a trade occurs, the effective price of the
                        Principal Token will imply 9.47% APY, or approximately 95% of 10% (0.95 * 10 = 9.5).
                        <br />
                        <br />
                        (example used from pg 11 in yieldspace white paper)
                      </>
                    }
                  >
                    Swap Fee on Yield
                  </WithTooltip>
                }
                value={
                  <>
                    <Tooltip
                      content={`Fee levied on yield when ${formatTargetSymbol(series.targetName)} is sold`}
                    >
                      {targetInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>{" "}
                    /{" "}
                    <Tooltip content="Fee levied on yield when Principal Tokens are sold">
                      {ptInSwapFee?.times(100).toFormat(2)}%
                    </Tooltip>
                  </>
                }
              />
              <PoolStat
                title={
                  <WithTooltip content="The issuance fee is the fee charged when users issue new PTs and YTs for a series, and they are awarded to whomever settles that series. The purpose of the issuance fee is to incentivize proactive series sponsorship.">
                    Issuance Fee
                  </WithTooltip>
                }
                value={`${issuanceFeeRate}%`}
              />
            </Grid>
          </Accordion.Item>
          <Accordion.Item title="Addresses" value="addresses" sx={{ pt: 3 }}>
            <Grid sx={{ pt: 2, rowGap: 3 }}>
              <Addresses
                addresses={[
                  { address: pool.rlv.address, title: "Rolling Liquidity Vault" },
                  { address: pool.address, title: "Space Pool" },
                  { address: series.target, title: "Target Token" },
                  { address: series.pt, title: "Principal Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
