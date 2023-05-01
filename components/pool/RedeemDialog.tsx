/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Label, Switch, Text } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";

import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { PoolStat, DialogProps, TokenIconWithName, Addresses } from "@/components/pool/Shared";
import SlippageOptions from "@/components/SlippageOptions";
import { dayjs } from "@/lib/dayjs";
import {
  useAllowance,
  useBalance,
  useBigNumberInput,
  useSwapFee,
  useTotalSupply,
  useIsSeriesSettled,
  useRedeemLiquidityPreview,
  useEjectLiquidityPreview,
  useValidTokenTender,
  useScale,
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getContract } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers, bnWithDecimals } from "@/lib/bignumber";
import {
  bigNumberKFormat,
  formatAddress,
  formatTargetSymbol,
  getEtherscanLink,
  isTokenFromSeries,
} from "@/lib/utils";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, UNSET_MATURITY_IN_SECONDS } from "@/lib/constants";
import { RLV, Token } from "@/types/models";
import Icon from "@/components/Icon";
import { getRLVKind } from "@/lib/api/chain";
import IssuanceCap from "@/components/IssuanceCap";
import { UnverifiedWarning } from "@/components/UnverifiedWarning";
import AdapterInfo from "@/components/AdapterInfo";
import { getNetwork } from "@/lib/network";
import { useUnverifiedWarning } from "@/lib/hooks/useUnverifiedWarning";
import { getAddress } from "ethers/lib/utils";
import { CurrencySelector } from "../CurrencySelector";
import { ethers } from "ethers";
import { useQuote } from "../../lib/hooks/chain/quotes";
import { getBuyQuote } from "../../lib/api/quotes";
import { generatePermit } from "../../lib/permit2";

const log = globalLog.getLogger("RedeemDialog.tsx");

interface RedeemDialogProps extends Omit<DialogProps, "pool"> {
  pool: DialogProps["pool"] & { rlv: RLV };
}

export default function RedeemDialog({ pool, series, ...props }: RedeemDialogProps): JSX.Element {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const [arShareAmount, arShareAmountStr, handleARShareAmountShare, setARShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const { tokens } = useValidTokenTender(series, userAddress);
  const [outputToken, setOutputToken] = useState<Omit<Token, "decimals">>({
    address: getAddress(series.underlying),
    name: series.underlyingName,
    symbol: series.underlyingName,
  });
  const handleCurrencySelect = (token: Omit<Token, "decimals">) => {
    setOutputToken(token);
  };

  const [isRemovingLiquidity, toggleIsRemovingLiquidity] = useReducer((prevPending) => !prevPending, false);
  const { isAllowed, toggleIsAllowed, showWarning, disableActions } = useUnverifiedWarning(
    series.adapterMeta.verified
  );
  const {
    allowance,
    approve: handleApprove,
    isPending: isApprovalPending,
  } = useAllowance({ address: pool.rlv.address, name: `${series.targetName}-sRLV` }, userAddress);

  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series.target, userAddress);

  const {
    balance: pTBalance,
    decimals: ptDecimals,
    mutate: mutatePTBalance,
  } = useBalance(series.pt, userAddress);
  const {
    balance: ytBalance,
    decimals: ytDecimals,
    mutate: mutateYTBalance,
  } = useBalance(series.yt, userAddress);
  const {
    balance: arShareBalance,
    decimals: arShareDecimals,
    mutate: mutateARShareBalance,
  } = useBalance(pool.rlv.address, userAddress);
  const { decimals: underlyingDecimals } = useBalance(series.underlying, userAddress);

  const { totalSupply: arShareTotalSupply, mutate: mutateTotalSupply } = useTotalSupply(pool.rlv.address);

  const [isEjecting, setIsEjecting] = useState(false);
  const handleCheckboxChange = (e: React.ChangeEvent<HTMLInputElement>) => setIsEjecting(e.target.checked);

  const isCooldown = pool.rlv.isOnCooldown;
  const redeemPreview = useRedeemLiquidityPreview(pool, series, {
    amount: arShareAmount,
    decimals: arShareDecimals,
  });
  const ejectPreview = useEjectLiquidityPreview(isEjecting ? pool : null, series, {
    amount: arShareAmount,
    decimals: arShareDecimals,
  });

  const { scale } = useScale(series);
  const uExpected = scale && redeemPreview?.assets ? redeemPreview.assets.times(scale) : undefined;
  const isSeriesToken = isTokenFromSeries(outputToken.address, series);
  const sellToken = isSeriesToken ? ethers.constants.AddressZero : series.underlying;
  const { quote } = useQuote(
    sellToken,
    outputToken.address,
    uExpected ? bnWithDecimals(uExpected.toString(), underlyingDecimals) : undefined
  );

  // If we are in the cooldown phase, eject doesn't make sense, because there is no
  // work to be done: the assets are denominated in target. Therefore, hide the eject toggle.
  const showEjectToggle = !isCooldown;
  // If we are in the active phase, we choose a preview to display depending on
  // the eject toggle. If the toggle is active, we show clear cues that the user is ejecting.
  const [previewError, preview, previewName] =
    isCooldown || !isEjecting
      ? [redeemPreview.error, redeemPreview, "redeem"]
      : [ejectPreview.error, ejectPreview, "eject"];
  const previewPending = redeemPreview === undefined || (!isCooldown && ejectPreview === undefined);
  const isPending = isRemovingLiquidity || isApprovalPending;
  const buttonError = previewError;

  const currentRelativeShare =
    arShareBalance && arShareTotalSupply && !arShareTotalSupply.isZero()
      ? arShareBalance.div(arShareTotalSupply).times(100)
      : new BigNumber(0);
  const previewTotalSupply = preview?.assets && arShareTotalSupply?.plus(preview.assets);
  const newARShareBalance = arShareBalance?.minus(arShareAmount ?? new BigNumber(0));
  const newRelativeShare =
    newARShareBalance && previewTotalSupply
      ? newARShareBalance.div(previewTotalSupply).times(100)
      : currentRelativeShare;

  const newTargetBalance = targetBalance?.plus(preview?.assets ?? new BigNumber(0));

  const issuanceFeeRate = series.issuanceFee.times(100).toFixed(2);
  const { isSettled } = useIsSeriesSettled(series);
  const seriesMatured = series.maturity.isBefore(dayjs());
  const seriesMatureButUnsettled = seriesMatured && !isSettled;

  const isWalletConnected = !!userAddress;
  const enoughBalance = arShareBalance && arShareAmount.lte(arShareBalance);
  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;

  const track = useTransactionsStore((state) => state.track);
  const { mutate } = useSWRConfig();
  const handleRemovingLiquidity = async () => {
    if (previewError) return log.error("couldn't remove liquidity: previewRedeem and previewEject errored");
    if (!preview?.assets) return log.error("couldn't remove liquidity: unknown amount of rlv assets out");
    if (isCooldown && redeemPreview.error) log.error("couldn't remove liquidity: previewRedeem errored");
    if (isEjecting && ejectPreview.error) log.error("couldn't remove liquidity: callStatic.eject errored");
    const { signer } = useAccountsStore.getState();
    if (!userAddress || !signer)
      return log.error("Couldn't remove liquidity because the user is not connected.");

    toggleIsRemovingLiquidity();

    const minAssetsOut = bnToEthers(preview.assets.times(1 - slippage / 100), series.decimals);
    const minExcessOut =
      isEjecting && ejectPreview.excessPTsOrYTs
        ? bnToEthers(ejectPreview?.excessPTsOrYTs?.times(1 - slippage / 100), series.decimals)
        : null;
    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const shares = bnToEthers(arShareAmount, arShareDecimals);
    const fnName = isEjecting ? "eject" : "redeem";

    const quoteEither = await getBuyQuote({
      seriesTokens: { underlying: series.underlying, target: series.target },
      buyToken: outputToken.address,
      sellAmount: shares.toString(),
      excludeSellAmount: true,
    });

    const permit = await generatePermit({
      tokens: [pool.rlv.address],
      amount: shares,
      spender: rollerPeripheryContract.address,
      signer,
    });

    const redeem = () =>
      rollerPeripheryContract.redeem(
        pool.rlv.address,
        shares,
        userAddress,
        minAssetsOut,
        permit,
        quoteEither.right
      );
    const eject = () =>
      rollerPeripheryContract.eject(pool.rlv.address, shares, userAddress, minAssetsOut, minExcessOut);

    log.debug(
      `Calling \`rollerPeriphery.${fnName}\` with:`,
      JSON.stringify({
        rlv: pool.rlv.id,
        shares: bnToEthers(arShareAmount, arShareDecimals).toString(),
        receiver: userAddress,
        permit,
        quote: quoteEither.right,
      })
    );

    track(
      isEjecting ? eject : redeem,
      `Remove liquidity from ${series.targetName}-sRLV.`,
      `Sense was unable to remove liquidity from ${series.targetName}-sRLV.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutate(`${userAddress}/history/swaps`);
          if (newARShareBalance && arShareDecimals)
            mutateARShareBalance([newARShareBalance, arShareDecimals]);
          if (newTargetBalance && targetDecimals) mutateTargetBalance([newTargetBalance, targetDecimals]);
          if (arShareAmount && arShareTotalSupply) mutateTotalSupply(arShareTotalSupply.minus(arShareAmount));
          if (isEjecting && ejectPreview.excessPTsOrYTs) {
            if (ejectPreview.isExcessPTs && pTBalance && ptDecimals)
              mutatePTBalance([pTBalance?.plus(ejectPreview.excessPTsOrYTs), ptDecimals]);
            else if (ytBalance && ytDecimals)
              mutateYTBalance([ytBalance?.plus(ejectPreview.excessPTsOrYTs), ytDecimals]);
          }
        },
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsRemovingLiquidity,
      }
    );
  };

  const buttonTextWhenEjecting = isEjecting ? "Eject Liquidity" : "Remove Liquidity";
  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, isPending]
    : [
        enoughBalance ? buttonTextWhenEjecting : "Not enough balance",
        handleRemovingLiquidity,
        seriesMatureButUnsettled ||
          previewError ||
          previewPending ||
          arShareAmount.isZero() ||
          arShareBalance?.isZero() ||
          !enoughBalance ||
          isPending ||
          !preview?.assets,
      ];

  const bpi = useBreakpointIndex();
  const { targetInSwapFee, ptInSwapFee } = useSwapFee(pool);
  const handleMaxClick = () => setARShareAmount(arShareBalance);
  const rlvKind =
    pool.rlv?.targetDurationMonths !== undefined ? getRLVKind(pool.rlv.targetDurationMonths) : null;

  const tokenAmountOut =
    outputToken.address.toLowerCase() === series.targetName.toLowerCase() ? redeemPreview?.assets : uExpected;
  const formattedOutputAmount =
    quote && quote.guaranteedPrice && uExpected && !uExpected.isZero()
      ? uExpected.times(quote.guaranteedPrice).toFormat(6)
      : isSeriesToken && tokenAmountOut && !tokenAmountOut.isZero()
      ? tokenAmountOut.toFixed(6)
      : "---";

  return (
    <Dialog.Content
      aria-label="Remove Liquidity"
      sx={{ variant: bpi === 0 ? "dialog.mobile" : "dialog.desktop" }}
      {...props}
    >
      <Dialog.Header
        title={
          <Flex sx={{ alignItems: "center" }}>
            <Tooltip flex content="Rolling Liquidity Vault (RLV)" side="top" sx={{ px: 3, py: 2 }}>
              <Icon data-testid="rlv-icon" name="rlv" size="2.4rem" />
            </Tooltip>
            <span sx={{ pl: 2 }}>Remove Liquidity</span>
          </Flex>
        }
        description={
          <>
            <p>
              Remove liquidity from the {rlvKind}{" "}
              <TokenIconWithName
                targetName={series.targetName}
                size={1.5}
                mr={1}
                fontSize={0}
                sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
              />{" "}
              RLV to unlock {series.underlyingName} and any yield that accrued.
            </p>
            <ExternalLink
              href="https://docs.sense.finance/docs/use-cases/#providing-liquidity"
              sx={{ color: "primary", fontFamily: "body" }}
            >
              Read how
            </ExternalLink>
          </>
        }
        topLeftSlot={
          <SettingsMenu
            content={
              <>
                <SlippageOptions
                  slippage={slippage}
                  onSlippageChange={setSlippage}
                  sx={{ justifyContent: "space-between" }}
                />
                {showEjectToggle && (
                  <Flex sx={{ alignItems: "center", justifyContent: "space-between", mt: 3 }}>
                    <Label htmlFor="eject-toggle" sx={{ fontSize: 1, padding: 0 }}>
                      <WithTooltip
                        side="right"
                        content={
                          <>
                            If redeeming fails, you can try to eject by toggling this switch.
                            <br />
                            WARNING: You always receive the entire value of your RLV share (no slippage), but
                            some part of that value may be denominated in PTs or YTs.
                            <br />
                            <ExternalLink
                              href="https://docs.sense.finance/docs/rolling-liquidity-vaults/#ejecting"
                              sx={{ color: "primary" }}
                            >
                              Learn more
                            </ExternalLink>
                          </>
                        }
                      >
                        <Text sx={{ lineHeight: "default" }}>Eject Liquidity</Text>
                      </WithTooltip>
                    </Label>
                    <div>
                      <Switch
                        id="eject-toggle"
                        data-testid="eject-toggle-checkbox"
                        onChange={handleCheckboxChange}
                        defaultChecked={isEjecting}
                      />
                    </div>
                  </Flex>
                )}
              </>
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
          sx={{ pr: "9rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          labelRight="RLV Shares"
          disabled={isPending && showApprovalButton}
          after={
            isWalletConnected ? (
              <div>
                Balance: {arShareBalance?.toFormat(6) ?? <Skeleton width={65} />}{" "}
                <Button variant="link" disabled={!arShareBalance} onClick={handleMaxClick}>
                  MAX
                </Button>
              </div>
            ) : (
              "Connect your wallet."
            )
          }
          value={arShareAmountStr}
          onChange={handleARShareAmountShare}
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
        <label htmlFor="amount-out">Output Amount</label>
      </Heading>
      <Box mt={2}>
        <Input
          sx={{
            pr: "16rem",
            backgroundColor: "transparent",
          }}
          id="amount-in"
          variant="large"
          placeholder="0.0"
          readOnly
          labelRight={
            series && tokens ? (
              <CurrencySelector
                onCurrencySelect={handleCurrencySelect}
                defaultSelectedCurrency={outputToken}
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
          value={formattedOutputAmount}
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
      {isWalletConnected && !showApprovalButton ? (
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
              title={`${formatTargetSymbol(series.targetName)} Balance`}
              oldValue={targetBalance}
              newValue={newTargetBalance}
            />
            {previewName === "eject" ? (
              ejectPreview.isExcessPTs ? (
                <PreviewTx.Row
                  title={
                    <WithTooltip
                      content={`There wasn't enough liquidity to sell all your PTs in one transaction, so the RLV is returning them to you.`}
                    >
                      PT Balance
                    </WithTooltip>
                  }
                  unit={`sP-${series.targetName}`}
                  oldValue={pTBalance}
                  newValue={pTBalance?.plus(ejectPreview.excessPTsOrYTs ?? new BigNumber(0))}
                />
              ) : (
                <PreviewTx.Row
                  title={
                    <WithTooltip
                      content={`There wasn't enough liquidity to sell all your YTs in one transaction, so the RLV is returning them to you.`}
                    >
                      YT Balance
                    </WithTooltip>
                  }
                  unit={`sY-${series.targetName}`}
                  oldValue={ytBalance}
                  newValue={ytBalance?.plus(ejectPreview.excessPTsOrYTs ?? new BigNumber(0))}
                />
              )
            ) : undefined}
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
          </PreviewTx.Root>
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {showApprovalButton ? "Authorize Sense to use your RLV Shares" : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      {showWarning && <UnverifiedWarning checked={isAllowed} onCheckedChange={toggleIsAllowed} />}

      <Box mt={4}>
        <Tooltip
          fullWidth
          open={seriesMatureButUnsettled ? undefined : false}
          content="Once the series is settled, you'll be able to remove your liquidity. Please check again in a few hours."
        >
          <Button
            variant="primaryLarge"
            onClick={buttonHandler}
            disabled={buttonDisabled || disableActions}
            loading={isPending}
            error={buttonError}
            sx={{
              backgroundColor: isEjecting && ejectPreview.error === undefined ? "warning" : undefined,
              "&:hover": {
                backgroundColor: isEjecting && ejectPreview.error === undefined ? "warning" : undefined,
              },
            }}
          >
            {buttonText}
          </Button>
        </Tooltip>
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
                    <Tooltip content={`Fee levied on yield when ${series.targetName} is sold`}>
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
                  { address: series.yt, title: "Yield Token" },
                ]}
              />
            </Grid>
          </Accordion.Item>
        </Accordion.Root>
      </Box>
    </Dialog.Content>
  );
}
