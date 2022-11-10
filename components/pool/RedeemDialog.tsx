/** @jsxImportSource theme-ui */
import { useReducer, useState } from "react";
import { useBreakpointIndex } from "@theme-ui/match-media";
import { Box, Flex, Heading, Grid, Text } from "theme-ui";
import { useSWRConfig } from "swr";
import BigNumber from "bignumber.js";
import Skeleton from "react-loading-skeleton";
import { ethers } from "ethers";

import Input from "@/components/Input";
import Tooltip from "@/components/Tooltip";
import Button from "@/components/Button";
import WithTooltip from "@/components/WithTooltip";
import ExternalLink from "@/components/ExternalLink";
import * as Accordion from "@/components/Accordion";
import * as Dialog from "@/components/Dialog";
import * as PreviewTx from "@/components/PreviewTx";
import { SettingsMenu } from "@/components/SettingsMenu";
import { PoolStat, DialogProps, SpaceName, Addresses } from "@/components/pool/Shared";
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
} from "@/lib/hooks";
import useAccountsStore from "@/stores/accounts";
import { getContract, getContractByAddressAndAbi } from "@/lib/contracts";
import useTransactionsStore from "@/stores/transactions";
import { bnToEthers } from "@/lib/bignumber";
import { bigNumberKFormat } from "@/lib/utils";
import globalLog from "@/lib/logger";
import { DEFAULT_SLIPPAGE, MATURITY_FORMAT, UNSET_MATURITY_IN_SECONDS } from "@/lib/constants";
import { AutoRoller } from "@/types/models";
import Icon from "@/components/Icon";
import { isOnCooldown } from "@/lib/api/chain";
import { chainApi } from "@/lib/api";

const log = globalLog.getLogger("RedeemDialog.tsx");

interface RedeemDialogProps extends Omit<DialogProps, "pool"> {
  pool: DialogProps["pool"] & { autoRoller: AutoRoller };
}

export default function RedeemDialog({ pool, series, ...props }: RedeemDialogProps): JSX.Element {
  const userAddress = useAccountsStore((state) => state.currentAccount?.address);
  const [slippage, setSlippage] = useState(DEFAULT_SLIPPAGE);
  const [arShareAmount, arShareAmountStr, handleARShareAmountShare, setARShareAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const [isRemovingLiquidity, toggleIsRemovingLiquidity] = useReducer((prevPending) => !prevPending, false);

  const {
    allowance,
    approve,
    isPending: isApprovalPending,
  } = useAllowance(
    { address: pool.autoRoller.id, name: `${series.targetName}-sAR` },
    userAddress,
    undefined,
    { abi: "RollerPeriphery" }
  );

  const {
    balance: targetBalance,
    decimals: targetDecimals,
    mutate: mutateTargetBalance,
  } = useBalance(series.target, userAddress);

  const { balance: ptBalance, mutate: mutatePTBalance } = useBalance(series.pt, userAddress);
  const { balance: ytBalance, mutate: mutateYTBalance } = useBalance(series.yt, userAddress);
  const {
    balance: arShareBalance,
    decimals: arShareDecimals,
    mutate: mutateARShareBalance,
  } = useBalance(pool.autoRoller.id, userAddress);
  const { totalSupply: arShareTotalSupply, mutate: mutateTotalSupply } = useTotalSupply(pool.autoRoller.id);

  const redeemPreview = useRedeemLiquidityPreview(pool, series, arShareAmount);
  const ejectPreview = useEjectLiquidityPreview(pool, series, arShareAmount);
  const isCooldown = isOnCooldown(series);
  // If the redeem preview errors and:
  // * We are in the cooldown phase -> we can't recover.
  // * We are in the active phase and:
  //   - The eject preview errors -> we can't recover.
  //   - The eject preview doesn't error -> we use `eject`.
  // Else, we use `redeem`.
  const [previewError, preview, previewName] = redeemPreview.error
    ? isCooldown
      ? [redeemPreview.error, undefined, "none"]
      : ejectPreview.error
      ? [ejectPreview.error, undefined, "none"]
      : [undefined, ejectPreview, "eject"]
    : [undefined, redeemPreview, "redeem"];
  const previewPending = redeemPreview === undefined || (!isCooldown && ejectPreview === undefined);
  const isPending = isRemovingLiquidity || isApprovalPending;
  const buttonError = previewError;

  const handleApprove = async () => {
    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const [allowance] = await chainApi.getAllowance(series.target, rollerPeripheryContract.address, {
      address: pool.autoRoller.id,
      abi: "AutoRoller",
    });
    if (allowance.isZero()) {
      await rollerPeripheryContract.approve(series.target, pool.autoRoller.id, ethers.constants.MaxUint256);
    }
    await approve();
  };

  const track = useTransactionsStore((state) => state.track);
  const { mutate } = useSWRConfig();
  const handleRemovingLiquidity = async () => {
    if (previewError) return log.error("couldn't remove liquidity: previewRedeem and previewEject errored");
    if (!preview?.assets) return log.error("couldn't remove liquidity: unknown amount of rlv assets out");
    if (isCooldown && redeemPreview.error) log.error("couldn't remove liquidity: previewRedeem errored");

    toggleIsRemovingLiquidity();

    const minAssetsOut = bnToEthers(preview.assets.times(1 - slippage / 100), pool.decimals);
    const minExcessOut =
      preview?.isEjectPreview && preview.excessPTsOrYTs
        ? bnToEthers(preview.excessPTsOrYTs?.times(1 - slippage / 100), pool.decimals)
        : null;
    const rollingLiquidityVault = await getContractByAddressAndAbi(pool.autoRoller.id, "AutoRoller", true);
    const rollerPeripheryContract = await getContract("RollerPeriphery", true);
    const shares = bnToEthers(arShareAmount, arShareDecimals);
    const fnName = redeemPreview.error ? "eject" : "redeem";
    const redeem = () =>
      rollerPeripheryContract.redeem(rollingLiquidityVault.address, shares, userAddress, minAssetsOut);
    const eject = () =>
      rollerPeripheryContract.eject(
        rollingLiquidityVault.address,
        shares,
        userAddress,
        minAssetsOut,
        minExcessOut
      );

    log.debug(
      `Calling \`rollerPeriphery.${fnName}\` with:`,
      JSON.stringify({
        autoRoller: pool.autoRoller.id,
        shares: bnToEthers(arShareAmount, arShareDecimals).toString(),
        receiver: userAddress,
      })
    );

    track(
      redeemPreview.error ? eject : redeem,
      `Remove liquidity from the autoRoller ${series.targetName}-sAR.`,
      `Sense was unable to remove liquidity from the autoRoller ${series.targetName}-sAR.`,
      {
        mined: () => {
          mutate(`${userAddress}/positions/`);
          mutate(`${userAddress}/positions/${series.targetName}`);
          mutate(`${userAddress}/history/swaps`);
          mutateARShareBalance();
          mutateTargetBalance(newTargetBalance && targetDecimals && [newTargetBalance, targetDecimals]);
          mutateTotalSupply();
          if (redeemPreview.error) {
            mutatePTBalance();
            mutateYTBalance();
          }
        },
        error: (error) => log.error(`Error on remove liquidity tx: ${JSON.stringify(error)}`),
        finally: toggleIsRemovingLiquidity,
      }
    );
  };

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

  const [buttonText, buttonHandler, buttonDisabled] = showApprovalButton
    ? ["Approve", handleApprove, isPending]
    : [
        enoughBalance ? "Remove Liquidity" : "Not enough balance",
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

  return (
    <Dialog.Content
      aria-label="Remove Liquidity"
      sx={{
        ...(bpi === 0 ? { variant: "dialog.mobile" } : { variant: "dialog.desktop", width: "41.4rem" }),
      }}
      {...props}
    >
      <Dialog.Header
        title={
          <Flex sx={{ alignItems: "center" }}>
            <Icon data-testid="auto-roller-icon" name="auto-roller" size="2.4rem" />
            <span sx={{ pl: 2 }}>Remove Liquidity</span>
          </Flex>
        }
        description={
          <Text sx={{ display: "block", fontSize: 0, textAlign: "center" }}>
            Remove liquidity from the{" "}
            <SpaceName
              targetName={series.targetName}
              size={1.5}
              mr={1}
              fontSize={0}
              withoutPrefix
              sx={{ mt: 3, display: "inline-flex", alignItems: "baseline" }}
            />{" "}
            Rolling Liquidity Vault, maturing on {series.maturity.format(MATURITY_FORMAT)}.{" "}
            <ExternalLink
              href="https://docs.sense.finance/docs/use-cases/#providing-liquidity"
              sx={{ color: "primary" }}
            >
              Read how
            </ExternalLink>
          </Text>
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
          sx={{ pr: "9rem", pb: 5 }}
          variant="large"
          placeholder="0.0"
          labelRight="AR Shares"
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
        Transaction Review
      </Heading>
      {isWalletConnected && !showApprovalButton ? (
        <Flex sx={{ mt: 2, gap: 2, flexWrap: "wrap" }}>
          <PreviewTx.Root sx={{ mt: 3, gridTemplateColumns: "1fr 10rem auto auto" }}>
            <PreviewTx.Row
              title={"AR Share Balance"}
              unit={`${series.targetName}-sAR`}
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
              title={`${series.targetName} Balance`}
              unit={series.targetName}
              oldValue={targetBalance}
              newValue={newTargetBalance}
            />
            {previewName === "eject" ? (
              ejectPreview.isExcessPTs ? (
                <PreviewTx.Row
                  title={
                    <WithTooltip
                      content={`There wasn't enough liquidity to sell all your PTs in one transaction, so the auto-roller is returning them to you.`}
                    >
                      PT Balance
                    </WithTooltip>
                  }
                  unit={`sP-${series.targetName}`}
                  oldValue={ptBalance}
                  newValue={ptBalance?.plus(ejectPreview.excessPTsOrYTs ?? new BigNumber(0))}
                />
              ) : (
                <PreviewTx.Row
                  title={
                    <WithTooltip
                      content={`There wasn't enough liquidity to sell all your YTs in one transaction, so the auto-roller is returning them to you.`}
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
          </PreviewTx.Root>
        </Flex>
      ) : (
        <Flex sx={{ justifyContent: "center", alignItems: "center", height: "100%" }}>
          <Text sx={{ mt: 1, fontSize: 2, color: "neutral" }}>
            {showApprovalButton ? "Authorize Sense to use your AR Shares" : "Connect your wallet"}
          </Text>
        </Flex>
      )}

      <Box mt={4}>
        <Tooltip
          fullWidth
          open={seriesMatureButUnsettled ? undefined : false}
          content="Once the series is settled, you'll be able to remove your liquidity. Please check again in a few hours."
        >
          <Button
            variant="primaryLarge"
            onClick={buttonHandler}
            disabled={buttonDisabled}
            loading={isPending}
            error={buttonError}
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
                  <WithTooltip content="Cooldown is the period of time after which a settled auto-roller can be rolled. During cooldown, liquidity providers can redeem their liquidity into target without slippage.">
                    Cooldown
                  </WithTooltip>
                }
                value={dayjs.duration(pool.autoRoller.cooldown.valueOf()).humanize()}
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
                  { address: pool.autoRoller.id, title: "Auto Roller" },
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
