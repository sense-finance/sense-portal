/** @jsxImportSource theme-ui */
import { ReactNode } from "react";
import BigNumber from "bignumber.js";
import { Text, Flex, Grid, ThemeUICSSObject } from "theme-ui";
import Skeleton from "react-loading-skeleton";

import { bigNumberKFormat } from "@/lib/utils";
import { FullValueTooltip } from "@/components/portfolio/Shared";
import Icon from "@/components/Icon";

export interface Preview {
  title: ReactNode;
  oldValue?: BigNumber;
  newValue?: BigNumber;
  unit?: string;
}

interface PreviewTxProps {
  previews: Preview[];
  sx?: ThemeUICSSObject;
}

export default function PreviewTx({ previews, ...rest }: PreviewTxProps) {
  return (
    <Grid
      {...rest}
      sx={{
        gridTemplateColumns: "1fr 6rem auto auto",
        alignItems: "center",
        fontSize: 1,
        gridColumnGap: 0,
        gridRowGap: 3,
      }}
    >
      {previews.map(({ oldValue, newValue, title, unit }, i) => (
        <>
          <Text variant="caps" sx={{ color: "highlightNeutral" }} key={`${title}-${i}`}>
            {title}
          </Text>
          <div sx={{ justifySelf: "end" }} key={`old-value-${i}`}>
            {oldValue ? (
              <FullValueTooltip value={oldValue}>
                <Text sx={{ lineHeight: "1" }}>{bigNumberKFormat(oldValue)}</Text>
              </FullValueTooltip>
            ) : (
              <Skeleton width={40} />
            )}
          </div>
          <Icon name="arrowRight" sx={{ mx: 2 }} key={`arrow-${i}`} />
          {newValue && oldValue ? (
            <FullValueTooltip value={newValue} key={`new-value-${i}`}>
              <Text
                sx={{
                  display: "inline-block",
                  lineHeight: "1",
                  color: newValue.gt(oldValue) ? "success" : undefined,
                }}
              >
                {bigNumberKFormat(newValue)}
              </Text>{" "}
              {unit}
            </FullValueTooltip>
          ) : (
            <div key={`unit-${i}`}>
              <Skeleton width={40} /> {unit}
            </div>
          )}
        </>
      ))}
    </Grid>
  );
}
