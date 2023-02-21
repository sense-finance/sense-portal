import { BigNumber } from "bignumber.js";
import useSWR from "swr";

import { Address } from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import globalLog from "@/lib/logger";
import { getContract } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";
import { ethers } from "ethers";

const log = globalLog.getLogger("hooks/chain/divider.ts");

export function useMintPreview(
  adapter: Address | undefined,
  maturity: dayjs.Dayjs | undefined,
  token: { address: Address; amount: BigNumber; decimals: number } | undefined
) {
  // FIXME: Change this back when we know the new signature and args.
  // const key =
  // adapter && maturity && token ? `${adapter}-${maturity.unix()}/mint/${token.amount.toString()}` : null;
  const key = null;
  const response = useSWR(key, async () => {
    if (!adapter || !maturity || !token || token.amount.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `divider.callStatic.issue` with:",
      JSON.stringify({
        adapter,
        maturity: maturity.unix(),
        tBal: token.amount,
      })
    );

    // For now, we only mint from target or underlying so the quote
    // is rather simple.
    const quote = {
      sellToken: token.address,
      buyToken: ethers.constants.AddressZero,
      allowanceTarget: ethers.constants.AddressZero,
      to: ethers.constants.AddressZero,
      data: "0x",
    };

    const peripheryContract = await getContract("Periphery", true);

    const issued = await peripheryContract.callStatic.issue(
      adapter,
      maturity.unix(),
      bnToEthers(token.amount, token.decimals),
      ethers.constants.AddressZero,
      {},
      quote
    );

    log.debug(
      "`divider.callStatic.issue` returned:",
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
