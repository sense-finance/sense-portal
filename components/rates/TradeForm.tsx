/** @jsxImportSource theme-ui */
import * as React from "react";
import { Box, Button, Flex, Spinner, Input } from "theme-ui";
import { dayjs } from "@/lib/dayjs";
import BigNumber from "bignumber.js";
import * as RadioGroup from "@radix-ui/react-radio-group";
import invariant from "tiny-invariant";
import Skeleton from "react-loading-skeleton";
import round from "lodash/round";
import useSWR, { mutate } from "swr";
import { ethers } from "ethers";

import Icon from "../Icon";
import TokenInput from "../TokenInput";
import useAccountsStore from "@/stores/accounts";
import { chainApi } from "@/lib/api";
import { getContract } from "@/lib/network";
import { useSwapRate, useBalance, useRate, useActiveSeries } from "@/lib/hooks";
import useTransactionsStore from "@/stores/transactions";
import { SeriesInitialized } from "@/types/series";
import { getAdapter } from "@/lib/chaindata/utils";
import { SupportedNetworks } from "@/lib/constants";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { useRouter } from "next/router";

type TradeType = "long" | "short" | "fix";

const minAccepted = 0;

const getFormCopy = (
  type: TradeType,
  target: string,
  apyElement: React.ReactElement,
  date: React.ReactElement
): React.ReactElement => {
  switch (type) {
    case "long":
      return (
        <>
          Purchase {target} Claims to go long the future implied interest rate. You will profit if {target}{" "}
          delivers at least an avg of {apyElement} APY until {date}.
        </>
      );
    case "short":
      return (
        <>
          Purchase {target} Zeros to go short the future implied interest rate. You will be able to profit
          when the implied interest rate drops below {apyElement} APY before {date}.
        </>
      );
    case "fix":
      return (
        <>
          Purchase and hold {target} Zeros until {date} to earn a fixed rate of {apyElement} APY in DAI.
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
        fontSize: 2,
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

export default function TradeForm(): JSX.Element {
  const [isPurchasePending, toggleIsPurchasePending] = React.useReducer((prevPending) => !prevPending, false);
  const [isApprovalPending, toggleIsApprovalPending] = React.useReducer((prevPending) => !prevPending, false);
  const [selectedSeries, setSelectedSeries] = React.useState(0);
  const [tradeType, setTradeType] = React.useState<TradeType>("long");
  const [targetAmount, setTargetAmount] = React.useState(new BigNumber(0));

  const router = useRouter();
  const ticker = router.query.ticker;
  const network = router.query?.network ?? SupportedNetworks.ETH_MAINNET;
  const { rate } = useRate(ticker, `${network}`);

  const target = rate?.ticker ?? "";
  const apy = round(rate?.earn ?? 0, 2);
  // FIXME: https://linear.app/sense-finance/issue/ENG-84#comment-6536d384
  // const tolerance = "2.00%";

  const userAccount = useAccountsStore((state) => state.currentAccount);
  const { balance: rawTargetBalance, precisionMultiplier } = useBalance(target, userAccount?.address);
  const targetBalance = rawTargetBalance ? rawTargetBalance.dividedBy(precisionMultiplier).toFixed() : "0.0";
  const rawTargetAmount = targetAmount.times(precisionMultiplier);

  const { activeSeries, isPending: isFetchingSeries } = useActiveSeries(target);
  const series = activeSeries[selectedSeries];
  const maturity = getMaturity(series);
  const formattedDate = isFetchingSeries ? null : formatDate(maturity.toNumber());

  const wantsClaims = tradeType === "long";
  const { swapRate } = useSwapRate({
    target,
    asset: wantsClaims ? "claims" : "zeros",
    series,
    utcDate: ethersToBn(maturity) ?? new BigNumber(0),
    enabled: !isFetchingSeries,
  });

  const yieldTokenAmount = swapRate?.times(targetAmount).div(precisionMultiplier);
  const formattedYTAmount =
    yieldTokenAmount && !yieldTokenAmount.isZero() ? yieldTokenAmount.toString() : "0.0";

  const handleDateChange = (idx: number) => setSelectedSeries(idx);
  const handleTradeTypeChange = (newType: TradeType) => setTradeType(newType);
  const handleTargetAmountChange = (newAmount: BigNumber) => setTargetAmount(newAmount);

  const { data: allowance } = useSWR(
    target !== "" && userAccount?.address ? `${target}/allowance/${userAccount?.address}` : null,
    async () => {
      const peripheryContract = await getContract("Periphery", true);
      const allowance = await chainApi.getAllowance(
        target,
        userAccount?.address ?? "",
        peripheryContract.address
      );

      return allowance;
    }
  );

  const track = useTransactionsStore((state) => state.track);
  const handleApprove = async () => {
    const targetContract = await getContract(target, true);
    const peripheryContract = await getContract("Periphery", true);
    track(
      () => targetContract.approve(peripheryContract.address, ethers.constants.MaxUint256),
      `Authorize Sense to spend ${target}.`,
      {
        pending: toggleIsApprovalPending,
        mined: () => {
          mutate(`${target}/allowance/${userAccount?.address}`);
          toggleIsApprovalPending();
        },
        error: (error) => console.log(error),
      }
    );
  };

  const handleBuyingZeros = async () => {
    const peripheryContract = await getContract("Periphery", true);

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForZeros(
          adapter.address,
          maturity,
          bnToEthers(rawTargetAmount),
          minAccepted
        ),
      `Swap ${targetAmount} ${target} for Zeros.`,
      {
        pending: toggleIsPurchasePending,
        mined: toggleIsPurchasePending,
        error: (error) => console.log(error),
      }
    );
  };

  const handleBuyingClaims = async () => {
    const peripheryContract = await getContract("Periphery", true);

    const adapter = await getAdapter(target);

    // FIXME: Handle not finding an Adapter for `target` properly.
    invariant(adapter !== null, `No adapter found for ${target}.`);

    track(
      () =>
        peripheryContract.swapTargetForClaims(
          adapter.address,
          maturity,
          bnToEthers(rawTargetAmount),
          minAccepted
        ),
      `Swap ${targetAmount} ${target} for Claims.`,
      {
        pending: toggleIsPurchasePending,
        mined: toggleIsPurchasePending,
        error: (error) => console.log(error),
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

  const apyElement = (
    <span
      sx={{
        color: "primary",
      }}
    >
      {apy === undefined ? <Skeleton width={30} /> : apy}%
    </span>
  );

  const formCopy = getFormCopy(tradeType, target, apyElement, date);

  const connectedWallet = userAccount?.address !== undefined;
  const approvedTxs = allowance?.gt(0) || !connectedWallet;
  const enoughBalance =
    rawTargetBalance && !rawTargetAmount.isZero() && rawTargetBalance.isGreaterThanOrEqualTo(rawTargetAmount);
  const canBuy = connectedWallet && approvedTxs && enoughBalance && !isPurchasePending;

  const approveButtonDisabled = approvedTxs;
  const approveButtonText = isApprovalPending ? "Pending..." : `Approve Sense to spend your ${target}`;

  const buyButtonDisabled = !canBuy;
  const buyButtonHandler = wantsClaims ? handleBuyingClaims : handleBuyingZeros;

  const defaultBuyButtonText = `Buy ${wantsClaims ? "Claims" : "Zeros"} with ${target}`;
  const balanceAwareBuyButtonText = !enoughBalance ? `Not enough ${target} balance` : defaultBuyButtonText;

  const zeroAmountButtonText = rawTargetAmount.isZero()
    ? `Select a ${target} amount`
    : balanceAwareBuyButtonText;

  const buyButtonText = !connectedWallet
    ? `Connect your wallet to buy ${wantsClaims ? "Claims" : "Zeros"}`
    : zeroAmountButtonText;

  return (
    <>
      <RadioGroup.Root
        value={tradeType}
        onValueChange={handleTradeTypeChange}
        defaultValue="long"
        aria-label="Trade Type"
        sx={{
          width: "fit-content",
          border: "0.1rem solid",
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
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
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
          backgroundColor: "transparent",
          justifyContent: "space-between",
        }}
      >
        <Flex
          sx={{
            alignItems: "center",
            fontFamily: "body",
            fontSize: 2,
            py: 2,
            px: 4,
          }}
        >
          <Icon name="calendar" sx={{ width: "coinSmall", height: "coinSmall" }} />
          <span sx={{ pl: 2 }}>Maturity</span>
        </Flex>
        {[...Array(3).keys()].map((i) => {
          const series = activeSeries[i];
          const placeholderMaturity = dayjs
            .utc()
            .month(dayjs().month() + i + 2)
            .startOf("month")
            .format("MMM Do");

          const disabled = isFetchingSeries || series === undefined;
          const date = disabled ? placeholderMaturity : formatDate(getMaturity(series).toNumber());

          return (
            <Button
              onClick={() => handleDateChange(i)}
              disabled={disabled}
              key={date}
              sx={{
                color: "text",
                py: 2,
                px: 5,
                fontFamily: "body",
                fontWeight: "body",
                fontSize: 2,
                "&:disabled": {
                  color: "#B2B4BF",
                  backgroundColor: "transparent",
                  "&:hover": {},
                },
                ...(i === selectedSeries
                  ? {
                      backgroundColor: "#D6EBFF",
                    }
                  : {
                      backgroundColor: "transparent",
                      "&:hover":
                        series !== undefined
                          ? {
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
          borderColor: "borderGray",
          borderRadius: "small",
          mt: 5,
          backgroundColor: "transparent",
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
      <Box sx={{ mt: 5, position: "relative", width: "100%" }}>
        <TokenInput
          id="target-input"
          value={targetAmount.isZero() ? undefined : targetAmount}
          onChange={handleTargetAmountChange}
          sx={{
            backgroundColor: "white",
            pl: 4,
            pr: "9rem",
            pt: 3,
            pb: 5,
            fontFamily: "body",
            color: "#B2B4BF",
            fontSize: 3,
            border: "0.1rem solid",
            borderColor: "borderGray",
            borderRadius: "medium",
          }}
        />
        <span
          sx={{
            backgroundColor: "transparent",
            position: "absolute",
            display: "inline-flex",
            alignItems: "center",
            right: 0,
            top: 0,
            bottom: 0,
            pr: 4,
            pt: 3,
            pb: 5,
            fontFamily: "body",
            fontSize: 3,
          }}
        >
          {target || <Skeleton width={30} />}
        </span>
        <span
          sx={{
            backgroundColor: "transparent",
            position: "absolute",
            display: "inline-flex",
            alignItems: "center",
            color: "borderGray",
            left: 0,
            bottom: 0,
            pr: 4,
            pb: 2,
            pl: 4,
            fontFamily: "body",
            fontSize: 1,
          }}
        >
          {rawTargetBalance ? `Balance: ${targetBalance}` : "Connect your wallet."}
        </span>
      </Box>
      <Flex
        sx={{
          justifyContent: "center",
        }}
      >
        <span
          sx={{
            backgroundColor: "transparent",
            display: "inline-flex",
            alignItems: "center",
            color: "borderGray",
            py: 2,
            fontFamily: "body",
            fontSize: 1,
          }}
        >
          {swapRate ? (
            `1 ${target} = ${swapRate?.div(precisionMultiplier).toFixed()} ${target} ${
              wantsClaims ? "claims" : "zeros"
            }`
          ) : (
            <Skeleton width={60} />
          )}
        </span>
      </Flex>
      <Box sx={{ position: "relative", width: "100%" }}>
        <Input
          id="token-input"
          value={formattedYTAmount}
          readOnly
          sx={{
            backgroundColor: "transparent",
            pl: 4,
            pr: "9rem",
            py: 3,
            fontFamily: "body",
            color: "#B2B4BF",
            fontSize: 3,
            border: "0.1rem solid",
            borderColor: "borderGray",
            borderRadius: "medium",
          }}
        />
        <span
          sx={{
            backgroundColor: "transparent",
            position: "absolute",
            display: "inline-flex",
            alignItems: "center",
            right: 0,
            top: 0,
            bottom: 0,
            pr: 4,
            fontFamily: "body",
            fontSize: 3,
          }}
        >
          {`${target || <Skeleton width={30} />} ${wantsClaims ? "Claims" : "Zeros"}`}:
          {formattedDate === null ? <Skeleton width={60} /> : formattedDate}
        </span>
      </Box>
      {/* <Flex
            sx={{
            py: 2,
            px: 4,
            border: "0.1rem solid",
            borderColor: "borderGray",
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
          onClick={buyButtonHandler}
          disabled={buyButtonDisabled}
          sx={{
            display: "inline-flex",
            alignItems: "center",
            justifyContent: isPurchasePending ? "space-between" : "center",
            width: "100%",
            mt: 5,
            backgroundColor: "primary",
            py: 3,
            px: 3,
            fontFamily: "body",
            fontWeight: "body",
            fontSize: 2,
            lineHeight: "2rem",
            borderRadius: "small",
            color: "white",
            "&:hover": { backgroundColor: "darkerPrimary" },
            "&:disabled": {
              backgroundColor: "transparent",
              border: (theme) => `2px solid ${theme?.colors?.gray}`,
              color: "borderGray",
              cursor: "default",
            },
          }}
        >
          {isPurchasePending ? "Pending..." : buyButtonText}
          {isPurchasePending && <Spinner size={16} />}
        </Button>
        {!approvedTxs && (
          <Button
            onClick={handleApprove}
            disabled={approveButtonDisabled}
            sx={{
              display: "inline-flex",
              alignItems: "center",
              justifyContent: isApprovalPending ? "space-between" : "center",
              width: "100%",
              mt: 2,
              backgroundColor: "primary",
              py: 3,
              px: 3,
              fontFamily: "body",
              fontWeight: "body",
              fontSize: 2,
              lineHeight: "2rem",
              borderRadius: "small",
              color: "white",
              "&:hover": { backgroundColor: "darkerPrimary" },
              "&:disabled": {
                backgroundColor: "transparent",
                border: (theme) => `2px solid ${theme?.colors?.gray}`,
                color: "borderGray",
                cursor: "default",
              },
            }}
          >
            {approveButtonText}
            {isApprovalPending && <Spinner size={16} />}
          </Button>
        )}
      </Box>
    </>
  );
}
