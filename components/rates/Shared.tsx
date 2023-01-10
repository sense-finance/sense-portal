/** @jsxImportSource theme-ui */
import Skeleton from "react-loading-skeleton";
import { Flex, Text } from "theme-ui";

import { MATURITY_FORMAT } from "@/lib/constants";
import AdapterInfo from "../AdapterInfo";
import { SeriesInitialized } from "@/types/models";

interface AdapterAndMaturityInfoProps {
  series: SeriesInitialized | undefined;
}

export function AdapterAndMaturityInfo({ series }: AdapterAndMaturityInfoProps): JSX.Element {
  return (
    <Flex sx={{ alignItems: "center" }}>
      {series ? (
        <AdapterInfo
          targetName={series.targetName}
          number={series.adapterMeta.number}
          verified={series.adapterMeta.verified}
        />
      ) : (
        <Skeleton />
      )}

      <Flex sx={{ flexDirection: "column", flexGrow: 1, textAlign: "right", mt: -1, lineHeight: 1 }}>
        <Text sx={{ variant: "text.caps" }}>Maturity</Text>
        <div sx={{ mt: 1 }}>
          {series === undefined ? <Skeleton width={80} /> : series?.maturity.format(MATURITY_FORMAT) ?? "---"}
        </div>
      </Flex>
    </Flex>
  );
}
