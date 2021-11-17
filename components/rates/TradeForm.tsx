/** @jsxImportSource theme-ui */
import * as React from "react";
import useSWR from "swr";
import { Box, Flex, Spinner, ThemeUIStyleObject } from "theme-ui";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";
import invariant from "tiny-invariant";
import Skeleton from "react-loading-skeleton";
import { mutate } from "swr";
import { ethers } from "ethers";

import Icon from "@/components/Icon";
import Button from "@/components/Button";
import Input from "@/components/Input";
import useAccountsStore from "@/stores/accounts";
import { getAllowance, getBalance, getImpreciseImpliedRate } from "@/lib/api/chain";
import { getContract } from "@/lib/network";
import { SENSE_FIXED_PRECISION } from "@/lib/constants";
import { useSwapRate, useRate, useActiveSeries } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { SeriesInitialized } from "@/types/series";
import useBigNumberInput from "@/lib/hooks/useBigNumberInput";
import { getAdapter } from "@/lib/chaindata/utils";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { useRouter } from "next/router";

type TradeType = "long" | "short" | "fix";

const minAccepted = 0;

const getFormCopy = (
  type: TradeType,
  target: string,
  impliedRate: React.ReactElement,
  date: React.ReactElement
): React.ReactElement => {
  switch (type) {
    case "long":
      return (
        <>
          Purchase {target} Claims to go long the future implied interest rate. You will profit if {target}{" "}
          delivers at least an avg of {impliedRate} until {date}.
        </>
      );
    case "short":
      return (
        <>
          Purchase {target} Zeros to go short the future implied interest rate. You will be able to profit
          when the implied interest rate drops below {impliedRate} before {date}.
        </>
      );
    case "fix":
      return (
        <>
          Purchase and hold {target} Zeros until {date} to earn a fixed rate of {impliedRate} in DAI.
        </>
      );
  }
};

type TradeRadioItemProps = {
  tradeType: TradeType;
  selected: boolean;
};

function TradeRadioItem({
  tradeType,
  selected,
  children,
}: React.PropsWithChildren<TradeRadioItemProps>): JSX.Element {
  return (
    <RadioGroup.Item
      value={tradeType}
      sx={{
        border: "none",
        cursor: "pointer",
        py: 2,
        px: 4,
        fontFamily: "body",
        fontSize: 1,
        "&:first-letter": {
          textTransform: "capitalize",
        },
        ...(selected
          ? {
              backgroundColor: "lighterRed",
              color: "red",
            }
          : {
              backgroundColor: "transparent",
              color: "text",
            }),
      }}
    >
      {children}
    </RadioGroup.Item>
  );
}

// Decode a utc number as a unix timestamp to a formatted date.
const formatDate = (date: number): string => dayjs.unix(date).format("MMM Do");

const getMaturity = (series: SeriesInitialized): ethers.BigNumber =>
  series?.maturity ?? ethers.BigNumber.from(dayjs().unix());

type TradeFormProps = {
  sx?: ThemeUIStyleObject;
};

export default function TradeForm(props: TradeFormProps): JSX.Element {
  const [isPurchasePending, toggleIsPurchasePending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedSeries, setSelectedSeries] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");

  const [targetAmount, targetAmountStr, onTargetAmountChange, setTargetAmount] = useBigNumberInput(
    new BigNumber(0)
  );

  const router = useRouter();
  const ticker = router.query.ticker;
  const target = typeof ticker === "string" ? ticker : "";
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  // const tolerance = "2.00%";

  const userAccount = useAccountsStore((state) => state.currentAccount);
  // const { balance: targetBalance, decimals: targetDecimals } = useBalance(target, userAccount?.address);

  const { data: targetBalanceData } = useSWR<{
    balance: BigNumber | undefined;
    decimals: BigNumber | undefined;
  }>(userAccount ? `${target}/balance/${userAccount?.address}` : null, async () => {
    // TODO: generalize this to work for all tokens, such as f6-DAI
    if (!userAccount) return { balance: undefined, decimals: undefined };
    const token = await getContract(target);
    const [balance, decimals] = await getBalance(token.address, userAccount.address);
    return { balance, decimals };
  });

  const { balance: targetBalance, decimals: targetDecimals } = targetBalanceData || {};
  const { data: allowance } = useSWR<BigNumber | undefined>(
    userAccount ? `${target}/allowance/${userAccount?.address}` : null,
    async () => {
      // TODO: generalize this to work for all tokens
      if (!userAccount) return;
      const token = await getContract(target);
      const [allowance] = await getAllowance(userAccount.address, token.address);
      return allowance;
    }
  );
  const { activeSeries, isPending: isFetchingSeries } = useActiveSeries(target);
  const series = activeSeries[selectedSeries];
  const maturity = ethersToBn(getMaturity(series));
  const formattedDate = isFetchingSeries ? null : formatDate(maturity.toNumber());

  const wantsClaims = tradeType === "long";
  const { swapRate } = useSwapRate({
    asset: wantsClaims ? "claim" : "zero",
    target,
    series,
    utcDate: maturity ?? new BigNumber(0),
    enabled: !isFetchingSeries,
  });
  const { data: zeroPrice } = useSWR<BigNumber>(`${target}/price/zero`, async () => {
    const periphery = await getContract("Periphery");
    const adapter = await getAdapter(target);
    invariant(adapter !== null, `No adapter found for ${target}.`);
    const underlying = await adapter.underlying();
    const price = await periphery.price(underlying, series.zero);

    return ethersToBn(price, SENSE_FIXED_PRECISION);
  });

  const yieldTokenAmount = swapRate?.times(targetAmount);
  const formattedYTAmount =
    yieldTokenAmount && !yieldTokenAmount.isZero() ? yieldTokenAmount.toString() : "0.0";

  const handleDateChange = (idx: number) => setSelectedSeries(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleMaxClick = () => setTargetAmount(targetBalance);

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    toggleIsApprovalPending();
    const targetContract = await getContract(target, true);
    const peripheryContract = await getContract("Periphery", true);
    track(
      () => targetContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${target}.`,
      {
        mined: () => mutate(`${target}/allowance/${userAccount?.address}`),
        error: (error) => console.log(error),
        finally: toggleIsApprovalPending,
      }
    );
  };

  const handleBuyingZeros = async () => {
    toggleIsPurchasePending();
    const peripheryContract = await getContract("Periphery", true);

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          maturity,
          bnToEthers(targetAmount, targetDecimals),
          minAccepted
        ),
      `Swap ${targetAmount} ${target} for Zeros.`,
      {
        mined: () => mutate(`${target}/series/positions`),
        error: (error) => console.log(error),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const handleBuyingClaims = async () => {
    toggleIsPurchasePending();
    const peripheryContract = await getContract("Periphery", true);

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          adapter.address,
          maturity,
          bnToEthers(targetAmount, targetDecimals)
        ),
      `Swap ${targetAmount} ${target} for Claims.`,
      {
        mined: () => mutate(`${target}/series/positions`),
        error: (error) => console.log(error),
        finally: toggleIsPurchasePending,
      }
    );
  };

  const date = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {formattedDate === null ? <Skeleton width={30} /> : formattedDate}
    </span>
  );

  const impliedRate = zeroPrice && getImpreciseImpliedRate(zeroPrice, maturity);
  const impliedRateElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {impliedRate === undefined ? <Skeleton width={30} /> : impliedRate.toFormat(2)}%
    </span>
  );

  const formCopy = getFormCopy(tradeType, target, impliedRateElement, date);

  const isWalletConnected = !!userAccount;

  const showApprovalButton = allowance?.isEqualTo(0) && isWalletConnected;
  const enoughBalance =
    targetBalance && !targetAmount.isZero() && targetBalance.isGreaterThanOrEqualTo(targetAmount);
  const canBuy = isWalletConnected && !showApprovalButton && enoughBalance && !isPurchasePending;

  const approveButtonText = isApprovalPending ? "Pending..." : `Approve Sense to spend your ${target}`;

  const buyButtonDisabled = !canBuy;
  const buyButtonHandler = wantsClaims ? handleBuyingClaims : handleBuyingZeros;

  const defaultBuyButtonText = `Buy ${wantsClaims ? "Claims" : "Zeros"} with ${target}`;
  const balanceAwareBuyButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultBuyButtonText;

  const zeroAmountButtonText = targetAmount.isZero()
    ? `Select a ${target} amount`
    : balanceAwareBuyButtonText;

  const buyButtonText = !isWalletConnected
    ? `Connect your wallet to buy ${wantsClaims ? "Claims" : "Zeros"}`
    : zeroAmountButtonText;

  return (
    <Box sx={{ width: "100%" }} {...props}>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="Trade Type"
        sx={{
          width: "fit-content",
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          mt: 3,
          display: "flex",
          backgroundColor: "transparent",
          overflow: "hidden",
        }}
      >
        <TradeRadioItem tradeType="long" selected={tradeType === "long"}>
          Long
        </TradeRadioItem>
        <TradeRadioItem tradeType="short" selected={tradeType === "short"}>
          Short
        </TradeRadioItem>
        <TradeRadioItem tradeType="fix" selected={tradeType === "fix"}>
          Fix Rate
        </TradeRadioItem>
      </RadioGroup.Root>
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          mt: 5,
          justifyContent: "space-between",
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            flex: "none",
            fontSize: 1,
            py: 2,
            px: 3,
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2 }}>Maturity</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const series = activeSeries[i];

          const disabled = isFetchingSeries || series === undefined;
          const date = disabled ? "-" : formatDate(getMaturity(series).toNumber());

          return (
            <Button
              onClick={() => handleDateChange(i)}
              disabled={disabled}
              key={i}
              sx={{
                color: "text",
                flex: "1",
                py: 2,
                px: 3,
                border: "0",
                borderRadius: 0,
                fontSize: 1,
                ...(i === selectedSeries
                  ? {
                      backgroundColor: "#D6EBFF",
                      "&:hover": {
                        backgroundColor: "#D6EBFF",
                      },
                    }
                  : {
                      backgroundColor: "transparent",
                      "&:disabled": {
                        border: 0,
                      },
                      "&:hover":
                        series !== undefined
                          ? {
                              bg: "unset",
                              color: "primary",
                            }
                          : {
                              cursor: "default",
                            },
                    }),
              }}
            >
              {isFetchingSeries ? <Skeleton width={60} /> : date}
            </Button>
          );
        })}
      </Flex>
      <Flex
        sx={{
          border: "0.1rem solid",
          borderColor: "border",
          borderRadius: "small",
          mt: 5,
          fontSize: 1,
          justifyContent: "space-between",
        }}
      >
        <p
          sx={{
            m: 0,
            py: 2,
            px: 4,
          }}
        >
          {formCopy}
        </p>
      </Flex>
      <Input
        sx={{ mt: 5, pr: "9rem", pb: 5 }}
        variant="large"
        placeholder="0.0"
        labelRight={target || <Skeleton width={30} />}
        after={
          targetBalance ? (
            <div>
              Balance: {targetBalance.toFixed()}{" "}
              <Button variant="link" onClick={handleMaxClick}>
                MAX
              </Button>
            </div>
          ) : (
            "Connect your wallet."
          )
        }
        value={targetAmountStr}
        onChange={onTargetAmountChange}
      />
      <Flex
        sx={{
          justifyContent: "center",
        }}
      >
        <span
          sx={{
            display: "inline-flex",
            alignItems: "center",
            color: "gray",
            py: 2,
            fontFamily: "body",
            fontSize: 1,
          }}
        >
          {swapRate ? (
            `1 ${target} = ${swapRate.toFixed()} ${target} ${wantsClaims ? "claims" : "zeros"}`
          ) : (
            <Skeleton width={60} />
          )}
        </span>
      </Flex>
      <Input
        id="token-input"
        variant="large"
        value={formattedYTAmount}
        readOnly
        sx={{
          pr: "24rem",
          backgroundColor: "transparent",
        }}
        labelRight={
          <>
            {target ? `${wantsClaims ? "c" : "z"}${target}` : <Skeleton width={30} />}:
            {formattedDate === null ? <Skeleton width={60} /> : formattedDate}
          </>
        }
      />
      {/* <Flex
            sx={{
            py: 2,
            px: 4,
            border: "0.1rem solid",
            borderColor: "border",
            borderRadius: "small",
            mt: 5,
            backgroundColor: "transparent",
            justifyContent: "space-between",
            }}
            >
            <span>Slipagge Tolerance</span>
            <span>{tolerance}</span>
            </Flex> */}
      <Box>
        <Button
          variant="primaryLarge"
          onClick={buyButtonHandler}
          disabled={buyButtonDisabled}
          sx={{
            mt: 5,
          }}
        >
          {isPurchasePending ? (
            <div>
              Pending... <Spinner size={16} />
            </div>
          ) : (
            buyButtonText
          )}
        </Button>
        {showApprovalButton && (
          <Button
            variant="primaryLarge"
            loading={isApprovalPending}
            onClick={handleApprove}
            sx={{
              mt: 3,
            }}
          >
            {approveButtonText}
          </Button>
        )}
      </Box>
    </Box>
  );
}
