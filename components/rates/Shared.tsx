/** @jsxImportSource theme-ui */
import Skeleton from "react-loading-skeleton";
import { Flex, Text, ThemeUIStyleObject } from "theme-ui";

import { MATURITY_FORMAT } from "@/lib/constants";
import AdapterInfo from "../AdapterInfo";
import { SeriesInitialized } from "@/types/models";
import { formatTargetSymbol } from "@/lib/utils";

interface AdapterAndMaturityInfoProps {
  series: SeriesInitialized | undefined;
  sx?: ThemeUIStyleObject;
}

export function AdapterAndMaturityInfo({ series, ...props }: AdapterAndMaturityInfoProps): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center", justifyContent: "space-between" }} {...props}>
      {series ? (
        <AdapterInfo
          targetName={formatTargetSymbol(series.targetName)}
          number={series.adapterMeta.number}
          verified={series.adapterMeta.verified}
        />
      ) : (
        <Skeleton />
      )}

      <Flex sx={{ flexDirection: "column", textAlign: "right", lineHeight: 1 }}>
        <Text sx={{ variant: "text.caps" }}>Maturity</Text>
        <div sx={{ mt: 1 }}>
          {series === undefined ? <Skeleton width={80} /> : series?.maturity.format(MATURITY_FORMAT) ?? "---"}
        </div>
      </Flex>
    </Flex>
  );
}
