import { BigNumber } from "bignumber.js";
import useSWR from "swr";

import { Address } from "@/types/models";
import { dayjs } from "@/lib/dayjs";
import globalLog from "@/lib/logger";
import { getContract } from "@/lib/contracts";
import { bnToEthers, ethersToBn } from "@/lib/bignumber";

const log = globalLog.getLogger("hooks/chain/divider.ts");

export function useMintPreview(
  adapter: Address | undefined,
  maturity: dayjs.Dayjs | undefined,
  target: { amount: BigNumber; decimals: BigNumber } | undefined
) {
  const key =
    adapter && maturity && target ? `${adapter}-${maturity.unix()}/mint/${target.amount.toString()}` : null;
  const response = useSWR(key, async () => {
    if (!adapter || !maturity || !target || target.amount.isZero()) return new BigNumber(0);

    log.debug(
      "Calling `divider.callStatic.issue` with:",
      JSON.stringify({
        adapter,
        maturity: maturity.unix(),
        tBal: target.amount,
      })
    );

    const dividerContract = await getContract("Divider", true);

    const issued = await dividerContract.callStatic.issue(
      adapter,
      maturity.unix(),
      bnToEthers(target.amount, target.decimals)
    );

    log.debug(
      "`divider.callStatic.issue` returned:",
      JSON.stringify({
        issued: issued.toString(),
      })
    );

    return ethersToBn(issued, target.decimals.toNumber());
  });

  if (response.error) log.error(response.error);

  return {
    issued: response.data,
    ...response,
  };
}
