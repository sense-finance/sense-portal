/** @jsxImportSource theme-ui */
import { ThemeUIStyleObject } from "theme-ui";
import BigNumber from "bignumber.js";

import { SeriesInitialized } from "@/types/models";
import { bigNumberKFormat } from "@/lib/utils";
import * as PreviewTx from "@/components/PreviewTx";
import Skeleton from "react-loading-skeleton";
import { useBalance } from "@/lib/hooks";

// Right now, the issuance cap is an arbitrarily large number, so we don't need
// show it. This number is arbitrarily large as well, so we only show the cap if it
// makes sense.
const TEN_TRILLION = 10_000_000_000_000;

interface IssuanceCapProps {
  series?: SeriesInitialized;
  sx?: ThemeUIStyleObject;
}

export default function IssuanceCap({ series, ...props }: IssuanceCapProps): JSX.Element | null {
  const { balance: targetBalance } = useBalance(series?.target, series?.adapter);

  return series && series.cap?.isLessThan(new BigNumber(TEN_TRILLION)) ? (
    <PreviewTx.InfoRow
      title="Issuance Cap"
      value={
        <span>
          {targetBalance ? bigNumberKFormat(targetBalance) : <Skeleton width={40} />} of{" "}
          {bigNumberKFormat(series.cap)} {series.targetName}
        </span>
      }
      {...props}
    />
  ) : null;
}
