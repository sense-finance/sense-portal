import { BigNumber } from "bignumber.js";
import useSWR from "swr";
import { ethers } from "ethers";

import { Address } from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import globalLog from "@/lib/logger";
import { getContract } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";

const log = globalLog.getLogger("hooks/chain/periphery.ts");

const EMPTY_PERMIT = {
  sig: "0x",
  msg: {
    permitted: {
      token: ethers.constants.AddressZero,
      amount: ethers.BigNumber.from(0),
    },
    nonce: 0,
    deadline: 0,
  },
};

export function useMintPreview(
  adapter: Address | undefined,
  maturity: dayjs.Dayjs | undefined,
  token: { address: Address; amount: BigNumber; decimals: number } | undefined
) {
  const key =
    adapter && maturity && token
      ? `${adapter}-${maturity.unix()}/mint/${token.amount.toString()}/${token.address}`
      : null;
  const response = useSWR(key, async () => {
    if (!adapter || !maturity || !token || token.amount.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `periphery.callStatic.issue` with:",
      JSON.stringify({
        adapter,
        maturity: maturity.unix(),
        tBal: token.amount,
      })
    );

    // For now, we only mint from target or underlying so the quote
    // is rather simple.
    const quote = [
      token.address,
      ethers.constants.AddressZero,
      ethers.constants.AddressZero,
      ethers.constants.AddressZero,
      "0x",
    ];

    const peripheryContract = await getContract("Periphery", true);

    const issued = await peripheryContract.callStatic.issue(
      adapter,
      maturity.unix(),
      bnToEthers(token.amount, token.decimals),
      ethers.constants.AddressZero,
      EMPTY_PERMIT,
      quote
    );

    log.debug(
      "`periphery.callStatic.issue` returned:",
      JSON.stringify({
        issued: issued.toString(),
      })
    );

    return ethersToBn(issued, token.decimals);
  });

  if (response.error) log.error(response.error);

  return {
    issued: response.data,
    ...response,
  };
}
